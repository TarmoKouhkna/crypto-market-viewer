import test from 'node:test';
import assert from 'node:assert/strict';
import { packages, checkConsistency, MIN_GAIN } from '../lib/consistency.js';
import { parseEvent } from '../lib/polymarket.js';
import { quote } from '../lib/quotes.js';
import { fixture, near, NOW } from './helpers.js';

const END = '2026-12-25T17:00:00.000Z';
const free = { feesEnabled: false };
const close = (strike, bid, ask) => ({ type: 'close', strike, resolvesAt: END, quote: quote(bid, ask), ...free });
const range = (low, high, bid, ask) => ({ type: 'range', low, high, resolvesAt: END, quote: quote(bid, ask), ...free });
const touch = (strike, direction, bid, ask, resolvesAt = '2026-12-28T05:00:00.000Z', windowStart = '2026-12-21T05:00:00.000Z') =>
  ({ type: 'touch', strike, direction, resolvesAt, windowStart, quote: quote(bid, ask), ...free });

/** Kas pool maksab välja, kui hinna tee on antud: lõpphind, kõrgeim ja madalaim aknas. */
const pays = ([m, side], { end, high, low }) => {
  const yes = m.type === 'close' ? end > m.strike
    : m.type === 'range' ? (m.low === null || end >= m.low) && (m.high === null || end < m.high)
      : m.direction === 'up' ? high >= m.strike : low <= m.strike;
  return Number(yes === (side === 'yes'));
};

test('iga kombinatsioon maksab igal hinnateel vähemalt lubatu', () => {
  const markets = [close(100, 0.6, 0.62), close(110, 0.4, 0.42), close(120, 0.2, 0.22), range(null, 100, 0.3, 0.4), range(100, 110, 0.1, 0.2),
    range(110, 120, 0.1, 0.2), range(120, null, 0.1, 0.2), touch(110, 'up', 0.5, 0.52), touch(120, 'up', 0.3, 0.32), touch(100, 'down', 0.4, 0.42)];
  const all = packages(markets);
  assert.ok(all.length > 12);
  for (let end = 85; end <= 135; end += 3.7) {
    for (const up of [0, 6, 20]) {
      for (const down of [0, 6, 20]) {
        for (const p of all) {
          const paid = p.legs.reduce((s, leg) => s + pays(leg, { end, high: end + up, low: end - down }), 0);
          assert.ok(paid >= p.pays, `${JSON.stringify(p.legs.map(([m, s]) => [m.type, m.strike ?? [m.low, m.high], s]))} ${end}`);
        }
      }
    }
  }
});

test('vastuolu leitakse, tasu ja piir loevad', () => {
  const crossed = [close(100, 0.4, 0.42), close(110, 0.5, 0.52)]; // kõrgem tase on kallim kui madalam
  const [p] = packages(crossed);
  near(assert, p.gain, 1 / 0.92 - 1, 1e-9);
  assert.equal(checkConsistency(crossed, NOW).found, 1);
  const fee = { feesEnabled: true, feeSchedule: { rate: 0.4, exponent: 1 } };
  assert.equal(checkConsistency(crossed.map((m) => ({ ...m, ...fee })), NOW).found, 0);
  assert.equal(checkConsistency(crossed.map((m) => ({ ...m, feesEnabled: null })), NOW).total, 0); // tundmatu tasu
  const tiny = checkConsistency([close(100, 0.4, 0.5), close(110, 0.502, 0.52)], NOW);
  assert.ok(tiny.best > 0 && tiny.best < MIN_GAIN && tiny.found === 0);
  assert.deepEqual(checkConsistency(crossed, new Date('2026-12-26T00:00:00Z')), { total: 0, best: null, found: 0 });
});

test('puudutuse aken peab lõpphinna hetke katma', () => {
  const c = close(110, 0.4, 0.42);
  assert.equal(packages([c, touch(110, 'up', 0.2, 0.22)]).length, 1);
  assert.equal(packages([c, touch(110, 'up', 0.2, 0.22, '2026-12-24T05:00:00.000Z')]).length, 0);
  assert.equal(packages([c, touch(110, 'up', 0.2, 0.22, '2026-12-28T05:00:00.000Z', '2026-12-26T05:00:00.000Z')]).length, 0);
});

test('päris hinnad 22.12.2026: suurt vastuolu ei ole', () => {
  const markets = ['above-2026-12-25', 'range-2026-12-25', 'touch-week-2026-12-21', 'touch-month-2026-12'].flatMap((n) => parseEvent(fixture(`polymarket-${n}`)[0], NOW).markets);
  const c = checkConsistency(markets, NOW);
  assert.ok(c.total > 100 && c.found === 0 && c.best < MIN_GAIN, JSON.stringify(c));
});
