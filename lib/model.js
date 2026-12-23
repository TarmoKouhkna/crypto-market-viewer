// Katseline mudel: lognormaalne hind ilma suunaeelduseta. "Suunaeelduseta" tähendab, et oodatav
// hind on tänane hind (E[S_T] = S_0), seega on logaritmilise hinna triiv -sigma^2 / 2.
const YEAR_MS = 365 * 86400000;
const DAY_MS = 86400000;

/** Normaaljaotuse jaotusfunktsioon; viga alla 1e-7 (Abramowitz ja Stegun 26.2.17). */
export function normalCdf(x) {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.2316419 * z);
  const poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const tail = (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * poly;
  return x >= 0 ? 1 - tail : tail;
}

/** Normaaljaotuse kvantiil poolitamisega; p peab olema vahemikus (0, 1). */
export function normalInverse(p) {
  let [lo, hi] = [-8, 8];
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (normalCdf(mid) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// Logitud prognooside versioon. Suurenda, kui muutub mudel või logitavate turgude valik: versioone ei liideta.
// 1: 30 päeva kõikumine. 2: segu 7, 30 ja 180 päevast.
export const MODEL_VERSION = 2;
const BLEND_DAYS = [7, 30, 180];

// 30 päeva kõikumisest ei saa järeldada, kui rahutu on hind poole aasta või aasta pärast.
export const MODEL_DAYS = 45;

/**
 * Aastane volatiilsus viimase `days` päevatootluse valimi standardhälbest.
 * closes: { time: ms, close }, ainult lõppenud päevad. Lünga või vähese andmestiku korral null.
 */
export function annualVolatility(closes, days = 30) {
  const last = [...closes].sort((a, b) => a.time - b.time).slice(-(days + 1));
  if (last.length < days + 1) return null;
  const returns = [];
  for (let i = 1; i < last.length; i++) {
    if (last[i].time - last[i - 1].time !== DAY_MS || !(last[i].close > 0) || !(last[i - 1].close > 0)) return null;
    returns.push(Math.log(last[i].close / last[i - 1].close));
  }
  const mean = returns.reduce((s, r) => s + r, 0) / returns.length;
  const variance = returns.reduce((s, r) => s + (r - mean) ** 2, 0) / (returns.length - 1);
  return Math.sqrt(variance * 365);
}

/**
 * Mudeli volatiilsus: 7, 30 ja 180 päeva keskmiste ruuttootluste keskmine. Ainult 30 päeva jätab ühe suure
 * hüppe täies kaalus kuuks sisse ja kaotab siis järsku. Päevahindadel 2018–2026 oli segu mõlemal varal täpsem.
 */
export function blendedVolatility(closes) {
  const last = [...closes].sort((a, b) => a.time - b.time).slice(-(Math.max(...BLEND_DAYS) + 1));
  if (last.length <= Math.max(...BLEND_DAYS)) return null;
  const squares = [];
  for (let i = 1; i < last.length; i++) {
    if (last[i].time - last[i - 1].time !== DAY_MS || !(last[i].close > 0) || !(last[i - 1].close > 0)) return null;
    squares.push(Math.log(last[i].close / last[i - 1].close) ** 2);
  }
  const variances = BLEND_DAYS.map((n) => squares.slice(-n).reduce((s, x) => s + x, 0) / n);
  return Math.sqrt((variances.reduce((s, v) => s + v, 0) / variances.length) * 365);
}

/** P(S_T > strike). */
export function closeAbove(spot, strike, sigma, years) {
  const s = sigma * Math.sqrt(years);
  return normalCdf((Math.log(spot / strike) - (s * s) / 2) / s);
}

/** P(hind käib enne tähtaega korrakski tasemel): barjääri valem pideva jälgimisega. */
export function touch(spot, barrier, direction, sigma, years) {
  if (direction === 'up' ? spot >= barrier : spot <= barrier) return 1;
  const s = sigma * Math.sqrt(years);
  const b = Math.log(barrier / spot);
  const drift = -(s * s) / 2;
  const sign = direction === 'up' ? 1 : -1;
  // Peegeldusliige exp(2 * triiv * b / s^2) taandub siin kujule spot / barrier.
  const p = normalCdf((sign * (drift - b)) / s) + (spot / barrier) * normalCdf((sign * (-b - drift)) / s);
  return Math.min(1, Math.max(0, p));
}

/** Mudeli "jah" tõenäosus vastavalt turu tüübile; null, kui seda ei saa arvutada. */
export function modelProbability(market, { spot, sigma, now }) {
  const years = (Date.parse(market.resolvesAt) - now.getTime()) / YEAR_MS;
  if (years * YEAR_MS > MODEL_DAYS * DAY_MS) return null;
  if (!(years > 0) || !(sigma > 0) || !(spot > 0)) return null;
  switch (market.type) {
    case 'close':
      return closeAbove(spot, market.strike, sigma, years);
    case 'range': {
      const aboveLow = market.low === null ? 1 : closeAbove(spot, market.low, sigma, years);
      const aboveHigh = market.high === null ? 0 : closeAbove(spot, market.high, sigma, years);
      return aboveLow - aboveHigh;
    }
    case 'touch':
      // Valem eeldab, et vaatlusaken juba käib.
      return Date.parse(market.windowStart) > now.getTime()
        ? null : touch(spot, market.strike, market.direction, sigma, years);
    default:
      throw new TypeError(`Tundmatu turutüüp: ${market.type}`);
  }
}
