import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as c from '../lib/collect.js';
import { collect, getJson } from '../scripts/collect.mjs';
import { fixture, near } from './helpers.js';

const HOUR = 3600000;
const NOW = new Date('2026-12-22T07:10:00Z'); // kell 9.10 Eestis
const later = (h) => new Date(NOW.getTime() + h * HOUR);
const EVENTS = ['above-2026-12-25', 'range-2026-12-25', 'touch-week-2026-12-21', 'touch-month-2026-12']
  .map((n) => fixture(`polymarket-${n}`)[0]);

/** Võltsvõrk salvestatud vastustega. Tunniküünlad on sünteetilised, hind 44 000–46 000. */
function network({ now = NOW, down = [], resolved = [] } = {}) {
  const calls = [];
  const get = async (url) => {
    calls.push(url);
    if (down.some((d) => url.includes(d))) throw new Error('HTTP 503');
    if (url.includes('binance') && url.includes('1h')) {
      const top = Math.floor(now / HOUR) * HOUR;
      return Array.from({ length: 48 }, (_, i) => [top - (47 - i) * HOUR, '45000', '45900', '44100', '44800']);
    }
    if (url.includes('binance') && url.includes('1M')) return fixture('binance-vision-monthly');
    if (url.includes('binance')) return fixture('binance-vision-daily-200');
    if (url.includes('kraken') && url.includes('interval=60')) {
      const top = Math.floor(now / HOUR) * 3600;
      return { error: [], result: { XXBTZUSD: Array.from({ length: 48 }, (_, i) => [top - (47 - i) * 3600, '45000', '45900', '44100', '44700']) } };
    }
    if (url.includes('kraken')) return fixture('kraken-daily-200');
    if (url.includes('puell')) return fixture('bgeometrics-puell-multiple-last');
    if (url.includes('fng')) return fixture('alternative-fng');
    if (url.includes('coingecko')) return fixture('coingecko-price');
    if (url.includes('mvrv-zscore')) return fixture('bgeometrics-mvrv-zscore-history-5rows');
    if (url.includes('/mvrv/')) return fixture('bgeometrics-mvrv-last');
    if (url.includes('realized-cap')) return fixture('bgeometrics-realized-cap-last');
    if (url.includes('/events')) return EVENTS;
    if (url.includes('/markets')) return resolved;
    throw new Error(`ootamatu päring ${url}`);
  };
  return { get, calls };
}
const tmp = () => mkdtemp(join(tmpdir(), 'collect-'));
const lines = async (dir, name) => (await readFile(join(dir, name), 'utf8')).trim().split('\n').map((l) => JSON.parse(l));

test('kõik allikad töötavad', async () => {
  const out = await tmp();
  const s = await collect({ out, now: NOW, get: network().get });
  assert.ok(Object.values(s.sources).every((x) => x.ok && x.fetchedAt === NOW.toISOString()));
  assert.equal(s.sources.price.data.value, 44800);
  near(assert, s.sources.price.data.change24h, 44800 / 45000 - 1, 1e-12);
  assert.equal(s.sources.zScore.data.observedAt, '2026-12-15T00:00:00.000Z');
  assert.equal(s.expectations.today.exact, false);
  assert.equal(s.expectations.today.date, '2026-12-25');
  near(assert, s.expectations.today.median, 44902.71, 0.01);
  assert.deepEqual(JSON.parse(await readFile(join(out, 'latest.json'), 'utf8')), JSON.parse(JSON.stringify(s)));
  const [row] = await lines(out, 'history/2026-12.jsonl');
  assert.equal(row.price, 44800);
  assert.equal(row.exp.today.med, 44903);
});

test('iga allika tõrge eraldi: töö jätkub ja vana väärtus jääb oma ajaga alles', async () => {
  const hosts = { fearGreed: 'fng', marketCap: 'coingecko', markets: '/events', zScore: 'mvrv-zscore' };
  for (const [name, host] of Object.entries(hosts)) {
    const out = await tmp();
    const first = await collect({ out, now: NOW, get: network().get });
    const next = later(24);
    const s = await collect({ out, now: next, get: network({ now: next, down: [host] }).get });
    assert.equal(s.sources[name].ok, false, name);
    assert.equal(s.sources[name].fetchedAt, NOW.toISOString());
    assert.deepEqual(s.sources[name].data, JSON.parse(JSON.stringify(first.sources[name].data)));
    assert.ok(Object.entries(s.sources).every(([k, x]) => k === name || x.ok), name);
  }
});

test('esimesel korral puuduv allikas on null, mitte oletus', async () => {
  const s = await collect({ out: await tmp(), now: NOW, get: network({ down: ['http'] }).get });
  assert.ok(Object.values(s.sources).every((x) => !x.ok && x.data === null && x.fetchedAt === null));
  assert.equal(s.expectations, null);
});

test('Binance maas: hind Krakenist; mõlemad maas: mudel puudub ja prognoose ei kirjutata', async () => {
  const kraken = await collect({ out: await tmp(), now: NOW, get: network({ down: ['binance'] }).get });
  assert.equal(kraken.sources.price.data.source, 'Kraken BTC/USD');
  const out = await tmp();
  await collect({ out, now: later(-3), get: network({ now: later(-3) }).get }); // kell 6.10, logi ei teki
  const none = await collect({ out, now: NOW, get: network({ down: ['binance', 'kraken'] }).get });
  assert.equal(none.sources.price.data.value, 44800); // vana väärtus
  assert.ok(none.sources.markets.data.markets.every((m) => m.model === null));
  assert.equal(none.expectations.today.up, null);
  await assert.rejects(readFile(join(out, 'log/forecasts-2026-12.jsonl')), { code: 'ENOENT' });
});

test('BGeometricsit päritakse kord päevas, tõrke järel kahe tunni pärast', async () => {
  const out = await tmp();
  const count = async (h, down) => {
    const net = network({ now: later(h), down });
    await collect({ out, now: later(h), get: net.get });
    return net.calls.filter((u) => u.includes('bitcoin-data')).length;
  };
  assert.equal(await count(0, ['bitcoin-data']), 4);
  assert.equal(await count(0.5), 0);
  assert.equal(await count(2), 4);
  assert.equal(await count(5), 0);
  assert.equal(await count(24), 4);
});

test('prognoosid: kord päevas aknas 8–12, varasemaid ridu ei muudeta', async () => {
  const out = await tmp();
  const run = (h, opt) => collect({ out, now: later(h), get: network({ now: later(h), ...opt }).get });
  const file = join(out, 'log/forecasts-2026-12.jsonl');
  await run(0);
  const first = await readFile(file, 'utf8');
  const rows = await lines(out, 'log/forecasts-2026-12.jsonl');
  assert.ok(rows.length > 40 && rows.every((r) => r.type !== 'range' && r.day === '2026-12-22' && r.p > 0 && r.m >= 0 && r.r > r.t));
  await run(0.5);
  await run(12);
  assert.equal(await readFile(file, 'utf8'), first);
  await run(24);
  const second = await readFile(file, 'utf8');
  assert.ok(second.startsWith(first) && second.length > first.length);
});

test('tulemus lisatakse eraldi kirjena ja ainult üks kord', async () => {
  const out = await tmp();
  await collect({ out, now: NOW, get: network().get });
  const before = await readFile(join(out, 'log/forecasts-2026-12.jsonl'), 'utf8');
  const market = EVENTS[0].markets.find((m) => m.groupItemTitle === '44,000');
  const open = EVENTS[0].markets.find((m) => m.groupItemTitle === '46,000');
  const resolved = [{ ...market, closed: true, outcomePrices: '["1", "0"]', closedTime: '2026-12-25 17:15:00+00' }, open];
  const at = later(24 * 4 - 7); // 26.12 kell 2.10, logiaknast väljas
  await collect({ out, now: at, get: network({ now: at, resolved }).get });
  const outcomes = await lines(out, 'log/outcomes-2026-12.jsonl');
  assert.deepEqual(outcomes.map((o) => [o.id, o.y]), [[market.id, 1]]);
  assert.equal(await readFile(join(out, 'log/forecasts-2026-12.jsonl'), 'utf8'), before);
  const net = network({ now: at, resolved: [] });
  await collect({ out, now: at, get: net.get });
  const asked = net.calls.filter((u) => u.includes('/markets?')).join();
  assert.ok(asked.includes(`id=${open.id}`) && !asked.includes(`id=${market.id}`));
});

test('tulemuse tõlgendamine', () => {
  const y = (patch) => c.outcomeRow({ id: '1', closed: true, outcomes: '["Yes", "No"]', ...patch }, NOW)?.y;
  assert.equal(y({ outcomePrices: '["0", "1"]' }), 0);
  assert.equal(y({ outcomePrices: '["0.5", "0.5"]' }), null);
  assert.equal(y({ outcomePrices: '["0.999", "0.001"]' }), undefined);
  assert.equal(y({ outcomePrices: '["1", "0"]', closed: false }), undefined);
});

test('juba puudutatud tase jääb välja, akna eelne puudutus ei loe', () => {
  const m = { direction: 'up', strike: 47500, windowStart: '2026-12-14T17:17:00Z' };
  const candle = (time, high) => ({ time: Date.parse(time), high, low: 44000 });
  assert.equal(c.alreadyTouched(m, [candle('2026-12-14T17:00:00Z', 48000)]), false);
  assert.equal(c.alreadyTouched(m, [candle('2026-12-14T18:00:00Z', 47500)]), true);
  assert.equal(c.alreadyTouched({ ...m, direction: 'down', strike: 43900 }, [candle('2026-12-15T18:00:00Z', 48000)]), false);
  const hourly = [{ time: Date.parse('2026-12-21T12:00:00Z'), high: 46100, low: 44500 }];
  const price = { value: 44800, volatility: 0.85 };
  const week = (h) => c.buildMarkets([EVENTS[2]], { price, hourly: h, now: NOW });
  assert.equal(week(null).markets.length, 15);
  // Küünal katab ka 46 000, aga see turg avati alles 21.12 kell 17.57 UTC ja loeb hinda sealt alates.
  const after = week([{ ...hourly[0], high: 48000 }]);
  assert.equal(after.skipped['juba puudutatud'], 1);
  assert.ok(after.markets.some((x) => x.strike === 46000) && !after.markets.some((x) => x.strike === 48000));
});

test('vigased vastused ei muutu andmeteks', async () => {
  assert.throws(() => c.parseFearGreed({ data: [] }));
  assert.throws(() => c.parseFearGreed({ data: [{ value: 'x', timestamp: '1' }] }));
  assert.throws(() => c.parseMarketCap({ status: { error_code: 429 } }));
  assert.throws(() => c.parseMetric({ d: '2026-12-15' }, 'mvrv'));
  assert.throws(() => c.parseKraken({ error: ['EGeneral'] }));
  assert.throws(() => c.buildMarkets([], { price: null, hourly: null, now: NOW }));
  const out = await tmp();
  await writeFile(join(out, 'latest.json'), '{katki');
  await assert.rejects(collect({ out, now: NOW, get: network().get }), SyntaxError);
});

test('getJson kordab ainult ajutisi vigu', async () => {
  const run = async (statuses) => {
    let n = 0;
    const fetchFn = async () => new Response('{"a":1}', { status: statuses[n++] });
    return [await getJson('https://x.test/', { fetchFn, delay: 1 }).catch((e) => e.message), n];
  };
  assert.deepEqual(await run([429, 503, 200]), [{ a: 1 }, 3]);
  assert.deepEqual(await run([404, 200]), ['x.test: HTTP 404', 1]);
  assert.deepEqual(await run([500, 500, 500, 200]), ['x.test: HTTP 500', 3]);
});

test('30 päeva hinnad: ainult lõppenud päevad ja ilma auguta', () => {
  const day = 86400000;
  const start = Date.UTC(2026, 10, 1);
  const candles = Array.from({ length: 40 }, (_, i) => ({ time: start + i * day, close: 100.4 + i }));
  const h = c.priceHistory(candles);
  assert.equal(h.closes.length, 31);
  assert.deepEqual([h.closes[0], h.closes.at(-1), h.from], [109, 139, new Date(start + 10 * day).toISOString()]);
  assert.equal(c.priceHistory(candles.slice(0, 30)), null);
  assert.equal(c.priceHistory(candles.filter((_, i) => i !== 20)), null);
});
