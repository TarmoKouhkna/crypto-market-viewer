// Sulgemisredel: punktid { strike, p }, kus p = P(hind > strike). Puudutusturge siia anda ei tohi.
const EPS = 1e-9;

/** Mittekasvav isotooniline regressioon (pool adjacent violators), võrdsete kaaludega. */
export function monotoneLadder(points) {
  const sorted = [...points].sort((a, b) => a.strike - b.strike);
  const blocks = [];
  for (const { p } of sorted) {
    blocks.push({ sum: p, n: 1 });
    while (blocks.length > 1) {
      const last = blocks.at(-1);
      const prev = blocks.at(-2);
      if (prev.sum / prev.n >= last.sum / last.n) break;
      prev.sum += last.sum;
      prev.n += last.n;
      blocks.pop();
    }
  }
  const fitted = blocks.flatMap((b) => Array(b.n).fill(b.sum / b.n));
  return sorted.map(({ strike }, i) => ({ strike, p: fitted[i] }));
}

/**
 * Hinna protsentiil (q = 0,5 on mediaan) lineaarse interpoleerimisega.
 * Redelist välja jääv protsentiil on null, mitte ekstrapoleeritud.
 */
export function quantile(ladder, q) {
  const target = 1 - q;
  const equal = ladder.filter(({ p }) => Math.abs(p - target) < EPS);
  // Tasasel lõigul sobib iga hind; võtame lõigu keskpunkti.
  if (equal.length) return (equal[0].strike + equal.at(-1).strike) / 2;
  for (let i = 1; i < ladder.length; i++) {
    const a = ladder[i - 1];
    const b = ladder[i];
    if (a.p > target && b.p < target) {
      return a.strike + ((a.p - target) / (a.p - b.p)) * (b.strike - a.strike);
    }
  }
  return null;
}

/** P(hind > tase) redelilt; väljaspool redelit null. */
export function probabilityAbove(ladder, price) {
  for (let i = 0; i < ladder.length; i++) {
    if (ladder[i].strike === price) return ladder[i].p;
    if (i && ladder[i - 1].strike < price && price < ladder[i].strike) {
      const a = ladder[i - 1];
      const b = ladder[i];
      return a.p + ((price - a.strike) / (b.strike - a.strike)) * (b.p - a.p);
    }
  }
  return null;
}

/** Sulgemisturgude koond: ainult likviidsed read, mediaan, 80% vahemik ja tõusu/languse tasakaal. */
export function summarizeCloses(markets, spot) {
  if (markets.some((m) => m.type !== 'close')) {
    throw new TypeError('Jaotuse saab tuletada ainult sulgemisturgudest');
  }
  if (new Set(markets.map((m) => m.resolvesAt)).size > 1) {
    throw new TypeError('Redelis ei tohi olla eri tähtaegu');
  }
  const usable = markets.filter((m) => m.quote.liquid);
  const ladder = monotoneLadder(usable.map((m) => ({ strike: m.strike, p: m.quote.probability })));
  const up = probabilityAbove(ladder, spot);
  return {
    ladder,
    median: quantile(ladder, 0.5),
    p10: quantile(ladder, 0.1),
    p90: quantile(ladder, 0.9),
    up,
    down: up === null ? null : 1 - up,
    used: usable.length,
    excluded: markets.length - usable.length,
  };
}

/**
 * Üksteist välistavad vahemikud summaks 1. Kui mõni vahemik puudub, on vähe likviidne
 * või vahemike vahele jääb auk, ei normaliseerita: tulemus oleks moonutatud.
 */
export function normalizeRanges(markets) {
  if (markets.some((m) => m.type !== 'range')) {
    throw new TypeError('Normaliseerida saab ainult vahemikuturge');
  }
  const sorted = [...markets].sort((a, b) => (a.low ?? -Infinity) - (b.low ?? -Infinity));
  const covers = sorted.length > 0 && sorted[0].low === null && sorted.at(-1).high === null
    && sorted.every((m, i) => i === 0 || m.low === sorted[i - 1].high);
  if (!covers || sorted.some((m) => !m.quote.liquid)) return { complete: false, rawSum: null, ranges: [] };
  const rawSum = sorted.reduce((s, m) => s + m.quote.probability, 0);
  return {
    complete: true,
    rawSum,
    ranges: sorted.map((m) => ({ low: m.low, high: m.high, p: m.quote.probability / rawSum })),
  };
}
