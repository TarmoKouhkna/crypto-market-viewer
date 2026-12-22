import test from 'node:test';
import assert from 'node:assert/strict';
import { rangeBars } from '../lib/ranges.js';

const e = (p10, median, p90) => ({ p10, median, p90 });

test('vahemike ribad on ühel mõõtkaval', () => {
  const [a, b] = rangeBars([e(90, 100, 110), e(80, 100, 120)], 95);
  assert.deepEqual(a, { left: 25, width: 50, median: 50, spot: 37.5 });
  assert.deepEqual(b, { left: 0, width: 100, median: 50, spot: 37.5 });
});

test('puuduliku vahemikuga reale riba ei tehta, hind vahemikust väljas mahub ära', () => {
  const bars = rangeBars([e(null, 100, 110), null, e(90, 100, 110)], 130);
  assert.deepEqual(bars.slice(0, 2), [null, null]);
  assert.deepEqual(bars[2], { left: 0, width: 50, median: 25, spot: 100 });
  assert.equal(rangeBars([e(90, 100, 110)], null)[0].spot, null);
  assert.deepEqual(rangeBars([null], 100), [null]);
  assert.deepEqual(rangeBars([], null), []);
});
