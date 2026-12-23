// Sulgemisredel: punktid { strike, p }, kus p = P(hind > strike). Puudutusturge siia anda ei tohi.
import { normalInverse, normalCdf } from './model.js';
import { narrow } from './quotes.js';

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
 * Hinna protsentiil (q = 0,5 on mediaan). Tasemete vahel on sirge log-hinna ja normaaljaotuse skaalal:
 * tavaline sirge teeks lähima tähtaja vahemiku liiga laiaks, sest tasemed on hõredad.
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
      const [za, zb, z] = [a.p, b.p, target].map(normalInverse);
      return a.strike * (b.strike / a.strike) ** ((za - z) / (za - zb));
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
      const [za, zb] = [a.p, b.p].map(normalInverse);
      return normalCdf(za + (Math.log(price / a.strike) / Math.log(b.strike / a.strike)) * (zb - za));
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
  const usable = markets.filter((m) => narrow(m.quote));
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
 * Üksteist välistavate vahemike tõenäosused summaga 1: { id: p } või null.
 * Iga tõenäosus jääb oma ostu- ja müügipakkumise vahele, kõigil samas suhtes: p = bid + k * (ask - bid).
 * Lihtne jagamine summaga viiks tõenäosuse pakkumiste vahelt välja ja näitaks tulu, mida ei ole.
 * Puuduv ostupakkumine tähendab alumist piiri 0; puuduv müügipakkumine või auk vahemikes annab null.
 */
export function fairRanges(markets) {
  if (markets.some((m) => m.type !== 'range')) {
    throw new TypeError('Normaliseerida saab ainult vahemikuturge');
  }
  const sorted = [...markets].sort((a, b) => (a.low ?? -Infinity) - (b.low ?? -Infinity));
  const covers = sorted.length > 0 && sorted[0].low === null && sorted.at(-1).high === null
    && sorted.every((m, i) => i === 0 || m.low === sorted[i - 1].high);
  if (!covers || sorted.some((m) => m.quote.ask === null)) return null;
  const bids = sorted.reduce((s, m) => s + (m.quote.bid ?? 0), 0);
  const asks = sorted.reduce((s, m) => s + m.quote.ask, 0);
  const k = (1 - bids) / (asks - bids);
  if (!(k >= 0 && k <= 1)) return null; // pakkumised ise on vastuolus
  return Object.fromEntries(sorted.map((m) => [m.id, (m.quote.bid ?? 0) + k * (m.quote.ask - (m.quote.bid ?? 0))]));
}
