import test from 'node:test';
import assert from 'node:assert/strict';
import { monotoneLadder, quantile, probabilityAbove, summarizeCloses, fairRanges } from '../lib/ladder.js';
import { quote, oppositeQuote } from '../lib/quotes.js';
import { closeAbove } from '../lib/model.js';
import { near } from './helpers.js';

const close = (strike, bid, ask) => ({ type: 'close', strike, resolvesAt: 'x', quote: quote(bid, ask) });
const range = (low, high, bid, ask) => ({ type: 'range', low, high, quote: quote(bid, ask) });

test('kontrollnäide 25.12.2026', () => {
  const p = [88, 88, 83, 79, 77, 69, 65, 57, 51, 43, 34, 29, 24, 16, 12, 9];
  const ladder = monotoneLadder(p.map((x, i) => ({ strike: 41000 + i * 500, p: x / 100 })));
  near(assert, quantile(ladder, 0.5), 45061.92, 0.01);
  near(assert, quantile(ladder, 0.9), 48320.83, 0.01);
  assert.equal(quantile(ladder, 0.1), null);
});

test('vastuoluline redel muutub mittekasvavaks', () => {
  const out = monotoneLadder([[3, 0.5], [1, 0.8], [2, 0.4], [4, 0.6], [5, 0.1]].map(([strike, p]) => ({ strike, p })));
  assert.deepEqual(out.map((x) => x.strike), [1, 2, 3, 4, 5]);
  [0.8, 0.5, 0.5, 0.5, 0.1].forEach((v, i) => near(assert, out[i].p, v, 1e-12));
  assert.equal(quantile(out, 0.5), 3); // tasase lõigu 2..4 keskpunkt
});

test('tõenäosus taseme kohal ei ekstrapoleeri', () => {
  const l = [{ strike: 100, p: 0.8 }, { strike: 200, p: 0.4 }];
  near(assert, probabilityAbove(l, Math.sqrt(100 * 200)), 0.615673, 1e-5); // Φ((z(0,8) + z(0,4)) / 2)
  assert.equal(probabilityAbove(l, 200), 0.4);
  assert.equal(probabilityAbove(l, 99), null);
  assert.equal(probabilityAbove([], 99), null);
});

test('puuduv pool ja suur vahe', () => {
  for (const [b, a] of [[undefined, 0.4], [0.4, undefined], [0, 0.4], [0.4, 1], [null, null], [0.5, 0.4]]) {
    const q = quote(b, a);
    assert.equal(q.probability, null);
    assert.equal(q.liquid, false);
  }
  assert.equal(quote(0.1, 0.15).liquid, true);
  assert.equal(quote(0.1, 0.16).liquid, false);
  // Väikese tõenäosuse juures loeb vahe tõenäosuse enda suhtes, mõlemal poolel ühtemoodi.
  assert.deepEqual([quote(0.02, 0.06), quote(0.94, 0.98), quote(0.03, 0.04), quote(0.001, 0.005)].map((q) => q.liquid), [false, false, true, true]);
  assert.deepEqual(oppositeQuote(quote(0.64, 0.65)), quote(0.35, 0.36));
  assert.equal(oppositeQuote(quote(undefined, 0.002)).ask, null);
});

test('vähe likviidne rida ei mõjuta koondit', () => {
  const good = [close(100, 0.79, 0.81), close(200, 0.19, 0.21)];
  const s = summarizeCloses([...good, close(150, 0.01, 0.9), close(160, undefined, 0.3)], 150);
  near(assert, s.median, Math.sqrt(100 * 200), 1e-3); // sümmeetriline log-skaalal
  near(assert, s.up + s.down, 1, 1e-12);
  assert.deepEqual([s.used, s.excluded], [2, 2]);
  assert.equal(summarizeCloses([], 150).median, null);
});

test('puudutusest ega eri tähtaegadest ei saa jaotust', () => {
  assert.throws(() => summarizeCloses([{ ...close(100, 0.4, 0.42), type: 'touch' }], 100), TypeError);
  assert.throws(() => summarizeCloses([close(100, 0.4, 0.42), { ...close(200, 0.2, 0.22), resolvesAt: 'y' }], 100), TypeError);
  assert.throws(() => fairRanges([close(100, 0.4, 0.42)]), TypeError);
});

test('hõredast redelist tuleb lognormaalse jaotuse õige vahemik', () => {
  // Tähtajani pool päeva: tasemete vahe on suurem kui kogu jaotuse laius.
  const [spot, sigma, years] = [47000, 0.6, 0.5 / 365];
  const ladder = monotoneLadder([44000, 46000, 48000, 50000].map((strike) => ({ strike, p: closeAbove(spot, strike, sigma, years) })));
  const sd = sigma * Math.sqrt(years);
  for (const [q, z] of [[0.1, -1.281552], [0.5, 0], [0.9, 1.281552]]) near(assert, quantile(ladder, q), spot * Math.exp(z * sd - (sd * sd) / 2), 1);
  near(assert, probabilityAbove(ladder, 47000), closeAbove(spot, 47000, sigma, years), 1e-4);
});

test('vahemike tõenäosused annavad kokku 1 ja jäävad pakkumiste vahele', () => {
  const full = [range(200, null, 0.2, 0.24), range(null, 100, 0.25, 0.34), range(100, 200, 0.5, 0.54)].map((m, i) => ({ ...m, id: `r${i}` }));
  const p = fairRanges(full);
  near(assert, Object.values(p).reduce((a, b) => a + b, 0), 1, 1e-12);
  assert.ok(full.every((m) => p[m.id] >= m.quote.bid && p[m.id] <= m.quote.ask));
  assert.equal(fairRanges(full.slice(0, 2)), null);
  assert.equal(fairRanges([...full.slice(0, 2), { ...full[2], quote: quote(0.5, undefined) }]), null);
  assert.ok(fairRanges([...full.slice(0, 2), { ...full[2], quote: quote(undefined, 0.6) }])); // alumine piir 0
  assert.equal(fairRanges([...full.slice(0, 2), { ...full[2], quote: quote(0.7, 0.72) }]), null); // pakkumised üle 100%
});
