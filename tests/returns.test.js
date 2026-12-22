import test from 'node:test';
import assert from 'node:assert/strict';
import { polymarketFeePerShare, expectedReturn, payoff } from '../lib/returns.js';
import { near } from './helpers.js';

const market = (rate) => ({ feesEnabled: true, feeSchedule: { rate, exponent: 1, takerOnly: true } });

test('tasu vastab dokumentatsiooni tabelile (100 osakut)', () => {
  for (const [price, rate, usd] of [[0.5, 0.01, 0.25], [0.1, 0.01, 0.09], [0.3, 0.01, 0.21], [0.5, 0.05, 1.25], [0.9, 0.05, 0.45]]) {
    near(assert, 100 * polymarketFeePerShare(price, market(rate)), usd, 0.00501);
  }
});

test('tundmatu tasu ei muutu nulliks', () => {
  assert.equal(polymarketFeePerShare(0.5, { feesEnabled: false }), 0);
  assert.equal(polymarketFeePerShare(0.5, { feesEnabled: null, feeSchedule: null }), null);
  assert.equal(polymarketFeePerShare(0.5, { feesEnabled: true, feeSchedule: null }), null);
  assert.equal(polymarketFeePerShare(0.5, { feesEnabled: true, feeSchedule: { rate: 0.01, exponent: 2 } }), null);
});

test('oodatav tulu kasutab müügihinda ja tasu', () => {
  near(assert, expectedReturn(0.6, 0.5, 0), 0.2, 1e-12);
  near(assert, expectedReturn(0.6, 0.5, 0.0025), 0.195, 1e-12);
  assert.ok(expectedReturn(0.5, 0.51, 0.0025) < 0);
  assert.equal(expectedReturn(null, 0.5, 0), null);
  assert.equal(expectedReturn(0.5, null, 0), null);
  assert.equal(expectedReturn(0.5, 0.5, null), null);
});

test('võit, kaotus ja oodatav tulu on kooskõlas', () => {
  const [p, ask, fee] = [0.7, 0.65, 0.01 * 0.65 * 0.35];
  const r = payoff(ask, fee);
  near(assert, (p * r.win - (1 - p) * r.loss) / 100, expectedReturn(p, ask, fee), 1e-12);
  near(assert, r.loss, 100 + r.fee, 1e-12);
  assert.equal(payoff(0.5, null), null);
});
