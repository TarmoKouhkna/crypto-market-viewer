import test from 'node:test';
import assert from 'node:assert/strict';
import { longAverage, volatilityRank, peakPrice } from '../lib/indicators.js';
import { parseBinance, parseMetric } from '../lib/collect.js';
import { fixture, near } from './helpers.js';

const DAY = 86400000;
const START = Date.parse('2024-01-01T00:00:00Z');
const series = (n, price) => Array.from({ length: n }, (_, i) => ({ time: START + i * DAY, close: price(i), high: price(i) }));

test('200 päeva keskmine võtab ainult viimased 200 päeva', () => {
  assert.equal(longAverage(series(250, (i) => (i < 50 ? 9999 : 100))), 100);
  assert.equal(longAverage(series(199, () => 100)), null);
  const holed = series(230, () => 100);
  holed.splice(100, 1);
  assert.equal(longAverage(holed), null);
});

test('kõikumise võrdlus: osa päevadest, mil kõikumine oli väiksem', () => {
  const wave = (big) => (i) => 100 * (i % 2 ? 1 + big(i) : 1);
  const loud = volatilityRank(series(500, wave((i) => (i > 460 ? 0.1 : 0.01))));
  near(assert, loud.lower, 0.95, 0.06);
  assert.equal(loud.from, '2024-01-31T00:00:00.000Z');
  const quiet = volatilityRank(series(500, wave((i) => (i > 460 ? 0.001 : 0.01))));
  assert.equal(quiet.lower, 0);
  assert.equal(volatilityRank(series(300, () => 100)), null);
});

test('hinnatipp päris kuuküünaldest: päev ainult siis, kui see on teada', () => {
  const months = parseBinance(fixture('binance-vision-monthly'));
  assert.deepEqual(peakPrice(months, []), { value: 126199.63, year: 2025, day: null, since: 2017 });
  const day = { time: Date.parse('2025-10-06T00:00:00Z'), high: 126199.63 };
  assert.equal(peakPrice(months, [day]).day, '2025-10-06T00:00:00.000Z');
  // Uus tipp, mida kuuküünlas veel ei ole.
  assert.equal(peakPrice(months, [{ ...day, high: 130000 }]).value, 130000);
  assert.equal(peakPrice([], []), null);
});

test('Puelli kordaja päris vastusest', () => {
  assert.deepEqual(parseMetric(fixture('bgeometrics-puell-multiple-last'), 'puellMultiple'), { value: 0.5977, observedAt: '2026-12-16T00:00:00.000Z' });
});
