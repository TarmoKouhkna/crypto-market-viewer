// Päise maastik: viimase 30 päeva hind mäeharjana, praegune hind ja turu 80% vahemik lehvikuna.
// Kõik kohad on protsentides. Puuduv osa on null, seda ei joonistata.
const DAY_MS = 24 * 3600000;
export const SPLIT = 60; // praeguse hetke koht laiuses
const TOP = 32; // kõrgem osa jääb tekstile
const BOTTOM = 82; // madalam osa jääb siltidele
const MIN_SPAN = 0.12; // väike kõikumine ei tohi paista mäestikuna

export function landscape({ price, time, rows, now }) {
  const start = Date.parse(time);
  const closes = price.history?.closes ?? [];
  const first = Date.parse(price.history?.from);
  const past = closes.map((value, i) => ({ time: first + i * DAY_MS, value })).filter((p) => p.time < start);
  const known = (e) => [e?.p10, e?.median, e?.p90].every((v) => typeof v === 'number');
  const ahead = rows.map((r) => r.e).filter((e) => known(e) && Date.parse(e.resolvesAt) > Math.max(start, now))
    .sort((a, b) => a.resolvesAt.localeCompare(b.resolvesAt));

  const values = [price.value, ...past.map((p) => p.value), ...ahead.flatMap((e) => [e.p10, e.p90])];
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  const extra = Math.max(0, price.value * MIN_SPAN - (hi - lo)) / 2;
  const y = (v) => TOP + ((hi + extra - v) / (hi - lo + 2 * extra)) * (BOTTOM - TOP);
  const point = (x, v) => `${x.toFixed(2)},${y(v).toFixed(2)}`;
  const now0 = point(SPLIT, price.value);

  let ridge = null;
  if (past.length > 1) {
    const span = start - past[0].time;
    const line = past.map((p) => point(((p.time - past[0].time) / span) * SPLIT, p.value));
    const all = [...past.map((p) => p.value), price.value];
    ridge = {
      points: ['0,100', ...line, now0, `${SPLIT},100`].join(' '),
      from: new Date(past[0].time).toISOString(), first: past[0].value, low: Math.min(...all), high: Math.max(...all), days: Math.round(span / DAY_MS),
    };
  }
  let fan = null;
  if (ahead.length) {
    const last = ahead.at(-1);
    const end = Date.parse(last.resolvesAt);
    // Paremasse serva jääb õhku, et lehvik ei paistaks lõigatuna.
    const x = (e) => SPLIT + ((Date.parse(e.resolvesAt) - start) / (end - start)) * (100 - SPLIT) * 0.93;
    fan = {
      points: [now0, ...ahead.map((e) => point(x(e), e.p90)), ...ahead.toReversed().map((e) => point(x(e), e.p10))].join(' '),
      median: [now0, ...ahead.map((e) => point(x(e), e.median))].join(' '),
      last, high: y(last.p90), low: y(last.p10), days: Math.max(1, Math.round((end - start) / DAY_MS)),
    };
  }
  return { spot: y(price.value), ridge, fan };
}
