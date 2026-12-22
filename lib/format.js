// Eesti vorming Intl-i abil. Puuduv väärtus on alati "puudub".
import { zonedParts, TZ_EESTI } from './time.js';

const MISSING = 'puudub';
const missing = (x) => x === null || x === undefined || Number.isNaN(x);
const nf = (options) => new Intl.NumberFormat('et-EE', options);
const dollars = nf({ style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 });
const cents = nf({ style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2 });
const cent = nf({ maximumFractionDigits: 1 });
const compact = nf({ maximumFractionDigits: 0 });
const percents = [0, 1].map((d) => nf({ style: 'percent', minimumFractionDigits: d, maximumFractionDigits: d }));
const signed = nf({ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const decimals = nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 });
const scores = nf({ minimumFractionDigits: 3, maximumFractionDigits: 3 });
const relative = new Intl.RelativeTimeFormat('et-EE', { numeric: 'always' });

export const usd = (x) => (missing(x) ? MISSING : dollars.format(x));
export const usdCents = (x) => (missing(x) ? MISSING : cents.format(x));
export const usdBillions = (x) => (missing(x) ? MISSING : `${compact.format(x / 1e9)}\u00a0mld\u00a0$`);
export const percent = (x, digits = 1) => (missing(x) ? MISSING : percents[digits].format(x));
export const change = (x) => (missing(x) ? MISSING : signed.format(x));
/** Värvi suund kuvatud teksti järgi: nulliks ümarduv arv jääb neutraalseks. */
export const tone = (text) => ({ '+': 'up', '\u2212': 'down', '-': 'down' }[text[0]] ?? '');
export const decimal = (x) => (missing(x) ? MISSING : decimals.format(x));

export const score = (x) => (missing(x) ? MISSING : scores.format(x));

/** Osaku hind sentides, nt 0,65 -> 65 ¢; ühe osaku väljamakse on 1 $. */
export const price = (x) => (missing(x) ? MISSING : `${cent.format(x * 100)}\u00a0¢`);

const two = (n) => String(n).padStart(2, '0');
export function date(value) {
  const p = zonedParts(new Date(value), TZ_EESTI);
  return `${two(p.day)}.${two(p.month)}.${p.year}`;
}
export function dateTime(value) {
  const p = zonedParts(new Date(value), TZ_EESTI);
  return `${date(value)} kell ${two(p.hour)}.${two(p.minute)}`;
}
/** Kalendrikuupäev YYYY-MM-DD ilma ajavööndita. */
export const plainDate = (iso) => iso.slice(0, 10).split('-').reverse().join('.');

export function ago(value, now) {
  const minutes = Math.max(0, Math.round((now - new Date(value)) / 60000));
  if (minutes < 1) return 'äsja';
  if (minutes < 60) return relative.format(-minutes, 'minute');
  if (minutes < 48 * 60) return relative.format(-Math.round(minutes / 60), 'hour');
  return relative.format(-Math.round(minutes / 1440), 'day');
}
