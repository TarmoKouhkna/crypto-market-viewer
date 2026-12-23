import test from 'node:test';
import assert from 'node:assert/strict';
import { normalCdf, annualVolatility, closeAbove, touch, modelProbability, blendedVolatility } from '../lib/model.js';
import { fixture, near, NOW } from './helpers.js';

const DAY = 86400000;

test('normaaljaotus', () => {
  near(assert, normalCdf(0), 0.5, 1e-7);
  near(assert, normalCdf(1.959964), 0.975, 1e-7);
  near(assert, normalCdf(-3), 0.001349898, 1e-7);
});

test('volatiilsus: teadaolev jada, lünk ja vähe andmeid', () => {
  // Vahelduvad tootlused +x ja -x: valimi hälve x * sqrt(30/29).
  let c = 100;
  const closes = [{ time: 0, close: c }];
  for (let i = 1; i <= 30; i++) closes.push({ time: i * DAY, close: (c *= Math.exp(i % 2 ? 0.02 : -0.02)) });
  near(assert, annualVolatility(closes), 0.02 * Math.sqrt((30 / 29) * 365), 1e-10);
  assert.equal(annualVolatility(closes.slice(1)), null);
  assert.equal(annualVolatility([{ time: -DAY, close: 100 }, ...closes.filter((_, i) => i !== 10)]), null);
});

test('volatiilsus Binance ja Coinbase andmetest klapib', () => {
  const binance = fixture('binance-vision-daily-60').filter((k) => k[6] < NOW).map((k) => ({ time: k[0], close: +k[4] }));
  const coinbase = fixture('coinbase-daily-60').filter((k) => k[0] * 1000 + DAY <= NOW).map((k) => ({ time: k[0] * 1000, close: k[4] }));
  near(assert, annualVolatility(coinbase), 0.849, 0.001);
  near(assert, annualVolatility(binance), annualVolatility(coinbase), 0.02);
});

test('barjäärivalem klapib sõltumatu simulatsiooniga', () => {
  // Fikseeritud seemnega Brouni silla simulatsioon: puudutus on sammu sees täpne, mitte ainult sammude otstes.
  let seed = 12345;
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed + 0.5) / 2 ** 32; };
  const [spot, sigma, years, n] = [100, 0.85, 10 / 365, 200000];
  const s = sigma * Math.sqrt(years);
  let up = 0; let down = 0; let above = 0;
  for (let i = 0; i < n; i++) {
    const x = -(s * s) / 2 + s * Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
    const root = (u) => Math.sqrt(x * x - 2 * s * s * Math.log(u));
    if ((x + root(rnd())) / 2 >= Math.log(1.1)) up++;
    if ((x - root(rnd())) / 2 <= Math.log(0.9)) down++;
    if (x > Math.log(1.1)) above++;
  }
  near(assert, touch(spot, 110, 'up', sigma, years), up / n, 0.005);
  near(assert, touch(spot, 90, 'down', sigma, years), down / n, 0.005);
  near(assert, closeAbove(spot, 110, sigma, years), above / n, 0.005);
});

test('puudutus on tõenäolisem kui sulgemine samal tasemel', () => {
  const base = { strike: 48000, resolvesAt: '2026-12-28T05:00:00.000Z', windowStart: '2026-12-21T05:00:00.000Z' };
  const ctx = { spot: 44760, sigma: 0.85, now: NOW };
  const c = modelProbability({ ...base, type: 'close' }, ctx);
  const t = modelProbability({ ...base, type: 'touch', direction: 'up' }, ctx);
  assert.ok(t > 1.8 * c && t < 1, `${t} vs ${c}`);
  assert.equal(touch(100, 100, 'up', 0.8, 0.1), 1);
  assert.equal(touch(100, 101, 'down', 0.8, 0.1), 1);
});

test('mudel: vahemikud summeeruvad üheks, puuduvad sisendid annavad null', () => {
  const ctx = { spot: 44760, sigma: 0.85, now: NOW };
  const r = (low, high) => modelProbability({ type: 'range', low, high, resolvesAt: '2026-12-25T17:00:00Z' }, ctx);
  near(assert, r(null, 42000) + r(42000, 46000) + r(46000, null), 1, 1e-12);
  const m = { type: 'touch', direction: 'up', strike: 48000, resolvesAt: '2027-01-04T05:00:00Z', windowStart: '2026-12-28T05:00:00Z' };
  assert.equal(modelProbability(m, ctx), null); // aken pole veel alanud
  assert.equal(modelProbability({ ...m, windowStart: '2026-12-21T05:00:00Z' }, { ...ctx, sigma: null }), null);
  assert.equal(modelProbability({ ...m, type: 'close', resolvesAt: '2026-12-22T07:00:00Z' }, ctx), null);
  assert.throws(() => modelProbability({ ...m, type: 'muu' }, ctx), TypeError);
});

test('mudeli kõikumine: segu 7, 30 ja 180 päevast', () => {
  const series = (n, step) => { let close = 100; return Array.from({ length: n }, (_, i) => ({ time: i * 86400000, close: (close *= Math.exp(step(i) * (i % 2 ? 1 : -1))) })); };
  near(assert, blendedVolatility(series(200, () => 0.02)), 0.02 * Math.sqrt(365), 1e-9);
  assert.equal(blendedVolatility(series(180, () => 0.02)), null);
  // Ainult viimased 7 päeva on rahutud: ruutude keskmised 0,04², (7·0,04² + 23·0,02²)/30, (7·0,04² + 173·0,02²)/180.
  const mix = [7, 30, 180].map((n) => (7 * 0.0016 + (n - 7) * 0.0004) / n).reduce((a, b) => a + b) / 3;
  near(assert, blendedVolatility(series(200, (i) => (i >= 193 ? 0.04 : 0.02))), Math.sqrt(mix * 365), 1e-9);
  const holed = series(200, () => 0.02);
  holed.splice(100, 1);
  assert.equal(blendedVolatility(holed), null);
});
