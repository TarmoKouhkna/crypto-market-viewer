// Turu seisu näitajad hinnast endast. Vähese või lünkliku andmestiku korral null, mitte oletus.
import { annualVolatility } from './model.js';

const DAY_MS = 86400000;
export const AVERAGE_DAYS = 200;
const VOLATILITY_DAYS = 30;
const MIN_WINDOWS = 365; // alla aasta võrdlus ei ütle, mis on tavaline

/** Viimase 200 lõppenud päeva sulgemishindade keskmine. */
export function longAverage(closes) {
  const last = closes.slice(-AVERAGE_DAYS);
  if (last.length < AVERAGE_DAYS || last.some((c, i) => i > 0 && c.time - last[i - 1].time !== DAY_MS)) return null;
  return last.reduce((s, c) => s + c.close, 0) / last.length;
}

/** Kui suurel osal varasematest päevadest oli 30 päeva kõikumine praegusest väiksem. from on esimese võrreldava päeva algus. */
export function volatilityRank(closes) {
  const all = [];
  for (let end = VOLATILITY_DAYS + 1; end <= closes.length; end++) {
    const value = annualVolatility(closes.slice(end - VOLATILITY_DAYS - 1, end));
    if (value === null) return null;
    all.push(value);
  }
  const now = all.pop();
  if (all.length < MIN_WINDOWS) return null;
  return { lower: all.filter((v) => v < now).length / all.length, from: new Date(closes[VOLATILITY_DAYS].time).toISOString() };
}

/** Kõrgeim hind pikkadest küünaldest. Päev on teada ainult siis, kui see on ka päevaküünalde seas. */
export function peakPrice(long, daily) {
  if (!long.length) return null;
  const top = [...long, ...daily].reduce((a, b) => (b.high > a.high ? b : a));
  const day = daily.find((c) => c.high === top.high);
  return { value: top.high, year: new Date(top.time).getUTCFullYear(), day: day ? new Date(day.time).toISOString() : null, since: new Date(long[0].time).getUTCFullYear() };
}
