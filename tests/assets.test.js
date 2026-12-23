import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ASSETS } from '../lib/assets.js';
import { parseEvent } from '../lib/polymarket.js';
import { sourceState, sourceName } from '../lib/freshness.js';
import { collect, collectAll } from '../scripts/collect.mjs';
import { fixture, NOW } from './helpers.js';

const { btc, eth } = ASSETS;
const NAMES = ['above-2026-12-25', 'range-2026-12-25', 'touch-week-2026-12-21', 'touch-month-2026-12'];
const events = (prefix) => NAMES.map((n) => fixture(`polymarket-${prefix}${n}`)[0]);
const HOUR = 3600000;

let puellCalls = 0;
/** Mõlema vara päris vastused; tunniküünlad on sünteetilised. */
function network({ down = [] } = {}) {
  const top = Math.floor(NOW / HOUR) * HOUR;
  const hours = (scale, prices) => Array.from({ length: 48 }, (_, i) => [(top - (47 - i) * HOUR) / scale, ...prices]);
  return async (url) => {
    if (down.some((d) => url.includes(d))) throw new Error('HTTP 503');
    const isEth = /ETHUSD|ethereum|eth-/.test(url);
    const pre = isEth ? 'eth-' : '';
    if (url.includes('binance')) return url.includes('1M') ? fixture(`binance-vision-${pre}monthly`) : url.includes('1h') ? hours(1, isEth ? ['1480', '1500', '1470', '1475'] : ['45000', '45900', '44100', '44800']) : fixture(`binance-vision-${pre}daily-200`);
    if (url.includes('puell')) { puellCalls++; return fixture('bgeometrics-puell-multiple-last'); }
    if (url.includes('kraken')) return url.includes('interval=60') ? { error: [], result: { [isEth ? 'XETHZUSD' : 'XXBTZUSD']: hours(1000, isEth ? ['1480', '1500', '1470', '1474'] : ['45000', '45900', '44100', '44700']) } } : fixture(`kraken-${pre}daily-200`);
    if (url.includes('fng')) return fixture('alternative-fng');
    if (url.includes('coingecko')) return fixture(`coingecko-${pre}price`);
    if (url.includes('mvrv-zscore')) return fixture(`bgeometrics-${pre}mvrv-zscore-history-5rows`);
    if (url.includes('realized-cap')) return fixture(`bgeometrics-${pre}realized-cap-last`);
    if (url.includes('mvrv')) return fixture(`bgeometrics-${pre}mvrv-last`);
    if (url.includes('/events')) return events(pre);
    if (url.includes('/markets')) return [];
    throw new Error(`ootamatu päring ${url}`);
  };
}
const tmp = () => mkdtemp(join(tmpdir(), 'varad-'));

test('Ethereumi turud päris vastustest: kõik tüübid, õige allikas ja tasu', () => {
  const parsed = events('eth-').map((e) => parseEvent(e, NOW, eth));
  assert.deepEqual(parsed.slice(0, 3).map((p) => p.markets.length), [11, 11, 14]); // nädala turgudest üks on lahendatud
  assert.ok(parsed[3].markets.length > 10 && parsed[3].skipped.every((s) => s.reason === 'lahendatud'));
  const all = parsed.flatMap((p) => p.markets);
  assert.ok(all.every((m) => m.priceSource === 'Binance ETH/USDT' && m.feeSchedule.rate === 0.01));
});

test('ühe vara turud ei satu teise vara alla', () => {
  assert.ok(events('eth-').every((e) => parseEvent(e, NOW, btc).markets.length === 0));
  assert.ok(events('').every((e) => parseEvent(e, NOW, eth).markets.length === 0));
  // Ka õige nimega sündmus jääb välja, kui reeglites on vale hinnaallikas.
  const [e] = events('eth-');
  const wrong = { ...e, markets: e.markets.map((m) => ({ ...m, description: m.description.replaceAll('ETH/USDT', 'BTC/USDT') })) };
  assert.equal(parseEvent(wrong, NOW, eth).markets.length, 0);
});

test('mõlemad varad kogutakse eraldi kausta ja logisse', async () => {
  const out = await tmp();
  puellCalls = 0;
  const { snapshots, failed } = await collectAll({ out, now: NOW, get: network() });
  assert.equal(puellCalls, 1); // üks päring kahe vara peale
  assert.deepEqual(snapshots.eth.sources.puell, snapshots.btc.sources.puell);
  assert.equal(snapshots.eth.sources.price.data.peak.value, 4956.78);
  assert.equal(failed, false);
  assert.ok(Object.values(snapshots).every((s) => Object.values(s.sources).every((x) => x.ok)));
  assert.equal(snapshots.eth.sources.price.data.value, 1475);
  assert.equal(snapshots.eth.sources.price.data.source, 'Binance ETH/USDT');
  assert.ok(snapshots.eth.expectations.today.median > 1000 && snapshots.eth.expectations.today.median < 2000);
  assert.ok(snapshots.eth.sources.realizedCap.data.value > 2e11);
  const read = async (p) => (await readFile(join(out, p), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));
  const [a, b] = [await read('log/forecasts-2026-12.jsonl'), await read('eth/log/forecasts-2026-12.jsonl')];
  assert.ok(a.every((r) => r.k > 20000) && b.length > 20 && b.every((r) => r.k < 10000));
  assert.ok((await readFile(join(out, 'eth/charts/zscore-340.svg'), 'utf8')).startsWith('<svg'));
});

test('Ethereumi tõrge ei peata Bitcoini, Krakeni varu töötab mõlemal', async () => {
  const out = await tmp();
  const base = network();
  const get = async (url) => { if (/ethereum|ETHUSD|eth-/.test(url)) throw new Error('HTTP 503'); return base(url); };
  const { snapshots, failed } = await collectAll({ out, now: NOW, get });
  assert.equal(failed, false);
  assert.ok(Object.values(snapshots.btc.sources).every((x) => x.ok));
  assert.equal(snapshots.eth.sources.markets.data, null);
  const kraken = await collect({ out: await tmp(), now: NOW, get: network({ down: ['binance'] }), asset: eth });
  assert.deepEqual([kraken.sources.price.data.source, kraken.sources.price.data.value], ['Kraken ETH/USD', 1474]);
});

test('Ethereumi realiseeritud väärtus on nädala hilinenud ja see ei ole viga', () => {
  const source = { ok: true, fetchedAt: NOW.toISOString(), data: { observedAt: '2026-12-15T00:00:00.000Z' } };
  assert.equal(sourceState('realizedCap', source, NOW, eth).state, 'ok');
  assert.equal(sourceState('realizedCap', source, NOW, btc).state, 'stale');
  assert.deepEqual([sourceName('price', eth), sourceName('price', btc)], ['ETH hind', 'BTC hind']);
});
