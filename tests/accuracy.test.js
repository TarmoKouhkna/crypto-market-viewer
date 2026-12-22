import test from 'node:test';
import assert from 'node:assert/strict';
import { accuracy } from '../lib/accuracy.js';
import { near } from './helpers.js';

const NOW = new Date('2026-12-24T18:00:00Z');
const row = (id, r, p, m, type = 'close', day = '2026-12-22') => ({ id, r: `2026-12-${r}T17:00:00.000Z`, p, m, type, day });
const out = (id, y) => ({ id, y });

test('Brieri skoor turule ja mudelile eraldi, tähtajad loetakse üks kord', () => {
  const a = accuracy([row('1', 22, 0.8, 0.6), row('2', 22, 0.3, 0.5), row('3', 23, 0.9, 1), row('3', 23, 0.7, 1, 'close', '2026-12-23')],
    [out('1', 1), out('2', 0), out('3', 1)], NOW);
  near(assert, a.types.close.brier.market, (0.04 + 0.09 + 0.01 + 0.09) / 4, 1e-12);
  near(assert, a.types.close.brier.model, (0.16 + 0.25 + 0 + 0) / 4, 1e-12);
  assert.deepEqual([a.types.close.resolved, a.types.close.deadlines, a.days, a.since], [4, 2, 2, '2026-12-22']);
});

test('enne tähtaega lahenenud puudutus ei lähe arvesse', () => {
  const rows = [row('1', 28, 0.4, 0.5, 'touch'), row('2', 28, 0.4, 0.5, 'touch')];
  const early = accuracy(rows, [out('1', 1)], NOW);
  assert.deepEqual([early.resolved, early.waiting, early.types.touch.brier.market], [0, 2, null]);
  assert.equal(early.nextDeadline, '2026-12-28T17:00:00.000Z');
  const later = accuracy(rows, [out('1', 1), out('2', 0)], new Date('2026-12-29T00:00:00Z'));
  assert.equal(later.types.touch.resolved, 2);
  assert.equal(later.types.close.resolved, 0);
  assert.equal(later.nextDeadline, null);
});

test('tühistatud ja lahendamata turg ei ole kumbki "ei"', () => {
  const a = accuracy([row('1', 22, 0.8, 0.6), row('2', 22, 0.8, 0.6), row('3', 22, 0.8, 0.6)], [out('1', null), out('2', 0)], NOW);
  assert.deepEqual([a.resolved, a.voided, a.waiting], [1, 1, 1]);
});

test('kalibreerimise vahemikud', () => {
  const ps = [0, 0.1, 0.3, 0.8, 0.85, 0.89999, 0.9, 1];
  const c = accuracy(ps.map((p, i) => row(String(i), 22, p, 0.5)), ps.map((p, i) => out(String(i), i === 3 ? 0 : 1)), NOW).types.close.calibration;
  assert.deepEqual(c.market.map((b) => b.n), [1, 1, 0, 1, 0, 0, 0, 0, 3, 2]);
  near(assert, c.market[8].actual, 2 / 3, 1e-12);
  near(assert, c.market[8].forecast, 0.8499966, 1e-6);
  assert.equal(c.market[2].actual, null);
  assert.equal(c.model[5].n, 8);
});

test('tühi logi', () => {
  const a = accuracy([], [], NOW);
  assert.deepEqual([a.since, a.forecasts, a.resolved, a.nextDeadline], [null, 0, 0, null]);
});
