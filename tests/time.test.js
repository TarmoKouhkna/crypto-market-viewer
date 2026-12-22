import test from 'node:test';
import assert from 'node:assert/strict';
import { zonedToUtc, targetDates, nearestDeadline, localDate, TZ_NEW_YORK, TZ_EESTI } from '../lib/time.js';

const iso = (p, tz) => zonedToUtc(p, tz).toISOString();

test('New Yorgi keskpäev talve- ja suveajal', () => {
  assert.equal(iso({ year: 2026, month: 12, day: 25, hour: 12 }, TZ_NEW_YORK), '2026-12-25T17:00:00.000Z');
  assert.equal(iso({ year: 2026, month: 7, day: 1, hour: 12 }, TZ_NEW_YORK), '2026-07-01T16:00:00.000Z');
});

test('kellakeeramise päev: USA 8.03.2026, Eesti 29.03 ja 25.10.2026', () => {
  assert.equal(iso({ year: 2026, month: 3, day: 7, hour: 12 }, TZ_NEW_YORK), '2026-03-07T17:00:00.000Z');
  assert.equal(iso({ year: 2026, month: 3, day: 8, hour: 0 }, TZ_NEW_YORK), '2026-03-08T05:00:00.000Z');
  assert.equal(iso({ year: 2026, month: 3, day: 8, hour: 12 }, TZ_NEW_YORK), '2026-03-08T16:00:00.000Z');
  // Kell 3.30 seda päeva Eestis ei ole: nihkub edasi 4.30-ks.
  assert.equal(iso({ year: 2026, month: 3, day: 29, hour: 3, minute: 30 }, TZ_EESTI), '2026-03-29T01:30:00.000Z');
  // Kell 3.30 on kaks korda: varasem.
  assert.equal(iso({ year: 2026, month: 10, day: 25, hour: 3, minute: 30 }, TZ_EESTI), '2026-10-25T00:30:00.000Z');
});

test('sihtkuupäevad Eesti kalendri järgi', () => {
  assert.deepEqual(targetDates(new Date('2026-12-22T07:00:00Z')),
    { today: '2026-12-22', weekEnd: '2026-12-27', monthEnd: '2026-12-31' });
  // UTC järgi veel laupäev, Eestis juba pühapäev.
  assert.deepEqual(targetDates(new Date('2026-12-26T22:30:00Z')),
    { today: '2026-12-27', weekEnd: '2026-12-27', monthEnd: '2026-12-31' });
});

test('lähim tähtaeg: täpne, asendus ja möödunud', () => {
  const items = ['2026-12-22T17:00:00Z', '2026-12-23T17:00:00Z', '2026-12-28T17:00:00Z'].map((resolvesAt) => ({ resolvesAt }));
  const now = new Date('2026-12-22T07:00:00Z');
  assert.deepEqual(nearestDeadline(items, '2026-12-22', now), { item: items[0], date: '2026-12-22', exact: true });
  assert.deepEqual(nearestDeadline(items, '2026-12-31', now), { item: items[2], date: '2026-12-28', exact: false });
  assert.equal(nearestDeadline(items, '2026-12-22', new Date('2026-12-22T17:00:00Z')).date, '2026-12-23');
  assert.equal(nearestDeadline([], '2026-12-22', now), null);
  assert.equal(localDate(new Date('2026-12-25T22:00:00Z')), '2026-12-26');
});
