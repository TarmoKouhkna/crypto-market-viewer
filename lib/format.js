// Eesti ja inglise vorming Intl-i abil. Puuduv väärtus on alati "puudub" ("not available").
import { zonedParts, TZ_EESTI } from './time.js';
import { getLang, t } from './lang.js';

const MISSING = () => t('puudub', 'not available');
const missing = (x) => x === null || x === undefined || Number.isNaN(x);
function formats(locale) {
  const nf = (options) => { const n = new Intl.NumberFormat(locale, options); return { format: (x) => n.format(x).replace('-', '\u2212') }; };
  const usd = { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' };
  return {
    dollars: nf({ ...usd, maximumFractionDigits: 0 }),
    cents: nf({ ...usd, minimumFractionDigits: 2 }),
    cent: nf({ maximumFractionDigits: 1 }),
    compact: nf({ maximumFractionDigits: 0 }),
    percents: [0, 1].map((d) => nf({ style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d })),
    signed: nf({ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' }),
    decimals: nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    scores: nf({ minimumFractionDigits: 3, maximumFractionDigits: 3 }),
    relative: new Intl.RelativeTimeFormat(locale, { numeric: 'always' }),
  };
}
const sets = { et: formats('et-EE'), en: formats('en-GB') };
const use = () => sets[getLang()];

export const usd = (x) => (missing(x) ? MISSING() : use().dollars.format(x));
export const usdCents = (x) => (missing(x) ? MISSING() : use().cents.format(x));
export const usdBillions = (x) => (missing(x) ? MISSING() : t(`${use().compact.format(x / 1e9)}\u00a0mld\u00a0$`, `${use().dollars.format(x / 1e9)}\u00a0bn`));
export const percent = (x, digits = 1) => (missing(x) ? MISSING() : use().percents[digits].format(x));
export const change = (x) => (missing(x) ? MISSING() : use().signed.format(x));
/** Värvi suund kuvatud teksti järgi: nulliks ümarduv arv jääb neutraalseks. */
export const tone = (text) => ({ '+': 'up', '\u2212': 'down', '-': 'down' }[text[0]] ?? '');
export const decimal = (x) => (missing(x) ? MISSING() : use().decimals.format(x));

export const score = (x) => (missing(x) ? MISSING() : use().scores.format(x));

/** Osaku hind sentides, nt 0,65 -> 65 ¢; ühe osaku väljamakse on 1 $. */
export const price = (x) => (missing(x) ? MISSING() : `${use().cent.format(x * 100)}${t('\u00a0', '')}¢`);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Inglise keeles on kuu sõnaga: 01.02 loeks osa lugejaid teistpidi.
const day = (y, m, d) => t(`${two(d)}.${two(m)}.${y}`, `${d} ${MONTHS[m - 1]} ${y}`);
const two = (n) => String(n).padStart(2, '0');
export function date(value) {
  const p = zonedParts(new Date(value), TZ_EESTI);
  return day(p.year, p.month, p.day);
}
export function dateTime(value) {
  const p = zonedParts(new Date(value), TZ_EESTI);
  return t(`${date(value)} kell ${two(p.hour)}.${two(p.minute)}`, `${date(value)}, ${two(p.hour)}:${two(p.minute)}`);
}
/** Kalendrikuupäev YYYY-MM-DD ilma ajavööndita. */
export const plainDate = (iso) => day(...iso.slice(0, 10).split('-').map(Number));

export function ago(value, now) {
  const minutes = Math.max(0, Math.round((now - new Date(value)) / 60000));
  if (minutes < 1) return t('äsja', 'just now');
  if (minutes < 60) return use().relative.format(-minutes, 'minute');
  if (minutes < 48 * 60) return use().relative.format(-Math.round(minutes / 60), 'hour');
  return use().relative.format(-Math.round(minutes / 1440), 'day');
}
