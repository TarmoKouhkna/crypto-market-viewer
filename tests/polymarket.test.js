import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEvent } from '../lib/polymarket.js';
import { summarizeCloses } from '../lib/ladder.js';
import { oppositeQuote } from '../lib/quotes.js';
import { fixture, near, NOW } from './helpers.js';
import { ASSETS } from '../lib/assets.js';
import { modelProbability } from '../lib/model.js';

const load = (name) => fixture(name)[0];

test('sulgemisredel päris vastusest', () => {
  const { markets, skipped } = parseEvent(load('polymarket-above-2026-12-25'), NOW);
  assert.equal(markets.length, 11);
  assert.equal(skipped.length, 0);
  assert.ok(markets.every((m) => m.type === 'close' && m.resolvesAt === '2026-12-25T17:00:00.000Z' && m.windowStart === null));
  assert.equal(markets[0].feeSchedule.rate, 0.01);
  const s = summarizeCloses(markets, 44760);
  near(assert, s.median, 44902.71, 0.01); // 44000: 0,64 ja 46000: 0,335
  assert.ok(s.p10 > 40000 && s.p10 < 42000 && s.p90 > 48000 && s.p90 < 50000);
});

test('vahemikud katavad kogu hinnatelje', () => {
  const { markets } = parseEvent(load('polymarket-range-2026-12-25'), NOW);
  assert.equal(markets.length, 11);
  assert.deepEqual([markets[0].low, markets[0].high], [null, 36000]);
  assert.deepEqual([markets.at(-1).low, markets.at(-1).high], [54000, null]);
});

test('nädala puudutus: suund ja aken', () => {
  const { markets } = parseEvent(load('polymarket-touch-week-2026-12-21'), NOW);
  assert.equal(markets.length, 15);
  assert.equal(markets.filter((m) => m.direction === 'up').length, 8);
  assert.ok(markets.every((m) => m.type === 'touch' && m.resolvesAt === '2026-12-28T05:00:00.000Z'));
});

test('kuu puudutus: lahendatud turud väljas, uuesti avatud tase alles', () => {
  const event = load('polymarket-touch-month-2026-12');
  const { markets, skipped } = parseEvent(event, NOW);
  const closed = event.markets.filter((m) => m.closed).length;
  assert.equal(skipped.length, closed);
  assert.ok(skipped.every((s) => s.reason === 'lahendatud'));
  assert.equal(markets.length, event.markets.length - closed);
  const again = markets.filter((m) => m.strike === 47500 && m.direction === 'up');
  assert.equal(again.length, 1);
  assert.equal(again[0].windowStart, '2026-12-14T17:17:00.923Z'); // turu loomine, mitte kuu algus
  const original = markets.find((m) => m.strike === 40000 && m.direction === 'down');
  assert.equal(original.windowStart, '2026-12-01T05:00:00.000Z');
  assert.ok(!markets.some((m) => m.strike === 60000 && m.direction === 'down')); // puudutatud, uuesti avamata
});

test('lahendatud sündmus ja möödunud tähtaeg', () => {
  assert.equal(parseEvent(load('polymarket-resolved-2026-12-20'), NOW).markets.length, 0);
  const late = parseEvent(load('polymarket-above-2026-12-25'), new Date('2026-12-25T17:00:00Z'));
  assert.equal(late.markets.length, 0);
});

test('muutunud reeglid, tähtaeg või sündmus jäetakse välja', () => {
  const change = (patch) => {
    const event = load('polymarket-above-2026-12-25');
    Object.assign(event.markets[0], patch);
    return parseEvent(event, NOW).skipped.map((s) => s.reason);
  };
  assert.deepEqual(change({ description: 'Coinbase BTC/USD' }), ['tundmatu reeglitekst']);
  assert.deepEqual(change({ endDate: '2026-12-25T16:00:00Z' }), ['tähtaeg ei klapi reeglitega']);
  assert.deepEqual(change({ question: 'Something else?' }), ['tase puudub küsimusest']);
  assert.equal(parseEvent({ id: '1', slug: 'bitcoin-dominance-on-december-25-2026', markets: [] }, NOW).markets.length, 0);
});

test('nädal üle aastavahetuse ja suveaeg', () => {
  const base = load('polymarket-touch-week-2026-12-21');
  const shift = (slug, endDate) => parseEvent(
    { ...base, slug, markets: [{ ...base.markets[0], endDate }] }, new Date('2026-01-01T00:00:00Z')).markets[0];
  const ny = shift('what-price-will-bitcoin-hit-december-28-january-3-2027', '2027-01-04T05:00:00Z');
  assert.equal(ny.windowStart, '2026-12-28T05:00:00.000Z');
  assert.equal(shift('what-price-will-bitcoin-hit-july-6-12-2026', '2026-07-13T04:00:00Z').windowStart, '2026-07-06T04:00:00.000Z');
});

test('"ei" hind vastab päris raamatule', () => {
  const best = (side, pick) => pick(...side.map((x) => +x.price));
  const yes = fixture('polymarket-book-yes');
  const no = fixture('polymarket-book-no');
  const q = oppositeQuote({ bid: best(yes.bids, Math.max), ask: best(yes.asks, Math.min) });
  assert.equal(q.ask, best(no.asks, Math.min));
  assert.equal(q.bid, best(no.bids, Math.max));
});

test('kauged tähtajad: üks tase, iga turu tähtaeg on küsimuses', () => {
  const { markets, skipped } = parseEvent(fixture('polymarket-touch-by-100k')[0], NOW);
  assert.deepEqual(markets.map((m) => m.resolvesAt).sort(), ['2027-01-01T05:00:00.000Z', '2027-04-01T04:00:00.000Z', '2027-07-01T04:00:00.000Z', '2027-10-01T04:00:00.000Z', '2028-01-01T05:00:00.000Z']);
  assert.ok(markets.every((m) => m.strike === 100000 && m.direction === 'up' && m.period === 'far' && !m.reissued && m.windowStart.startsWith('2026-08-20')));
  assert.deepEqual(skipped.map((s) => s.reason), ['lahendatud']);
  const other = parseEvent(fixture('polymarket-touch-by-150k')[0], NOW).markets; // teine reeglite sõnastus
  assert.ok(other.length === 5 && other.every((m) => m.strike === 150000));
  const eth = parseEvent(fixture('polymarket-eth-touch-by-3k')[0], NOW, ASSETS.eth).markets;
  assert.ok(eth.length === 5 && eth.every((m) => m.strike === 3000));
  // Mudelit nii kaugele ei kasutata ja prognoosi ei logita.
  const far = markets.find((m) => m.resolvesAt.startsWith('2027-04'));
  assert.equal(modelProbability(far, { spot: 47000, sigma: 0.9, now: NOW }), null);
  assert.ok(modelProbability(markets.find((m) => m.resolvesAt.startsWith('2027-01')), { spot: 47000, sigma: 0.9, now: NOW }) !== null);
});
