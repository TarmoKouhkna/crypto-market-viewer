// Gamma API /events vastuse tõlgendamine. Turutüüp ja tähtaeg peavad reeglitekstist välja tulema;
// tundmatu sõnastusega turg jäetakse välja ja põhjus tagastatakse, mitte ei arvata.
import { zonedToUtc, TZ_NEW_YORK } from './time.js';
import { quote } from './quotes.js';
import { ASSETS } from './assets.js';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december'];
const M = MONTHS.join('|');
const amount = (s) => Number(s.replaceAll(',', ''));

/** Kuupäevad ja liik sündmuse slug'ist (New Yorgi kalender). */
function parseSlug(slug, name) {
  let m = slug.match(new RegExp(`^${name}-(above|price)-on-(${M})-(\\d{1,2})-(\\d{4})$`));
  if (m) {
    const date = { year: +m[4], month: MONTHS.indexOf(m[2]) + 1, day: +m[3] };
    return { type: m[1] === 'above' ? 'close' : 'range', end: zonedToUtc({ ...date, hour: 12 }, TZ_NEW_YORK) };
  }
  m = slug.match(new RegExp(`^what-price-will-${name}-hit-in-(${M})-(\\d{4})$`));
  if (m) {
    const date = { year: +m[2], month: MONTHS.indexOf(m[1]) + 1 };
    return {
      type: 'touch',
      start: zonedToUtc({ ...date, day: 1 }, TZ_NEW_YORK),
      end: zonedToUtc({ ...date, month: date.month + 1, day: 1 }, TZ_NEW_YORK),
    };
  }
  m = slug.match(new RegExp(`^what-price-will-${name}-hit-(${M})-(\\d{1,2})-(?:(${M})-)?(\\d{1,2})-(\\d{4})$`));
  if (m) {
    const startMonth = MONTHS.indexOf(m[1]) + 1;
    const endMonth = m[3] ? MONTHS.indexOf(m[3]) + 1 : startMonth;
    const year = +m[5];
    return {
      type: 'touch',
      start: zonedToUtc({ year: startMonth > endMonth ? year - 1 : year, month: startMonth, day: +m[2] }, TZ_NEW_YORK),
      end: zonedToUtc({ year, month: endMonth, day: +m[4] + 1 }, TZ_NEW_YORK),
    };
  }
  return null;
}

function parseLevel(type, question, name) {
  let m;
  if (type === 'close') {
    m = question.match(/be above \$([\d,]+) on /);
    return m && { strike: amount(m[1]) };
  }
  if (type === 'range') {
    m = question.match(/be between \$([\d,]+) and \$([\d,]+) on /);
    if (m) return { low: amount(m[1]), high: amount(m[2]) };
    m = question.match(/be less than \$([\d,]+) on /);
    if (m) return { low: null, high: amount(m[1]) };
    m = question.match(/be greater than \$([\d,]+) on /);
    return m && { low: amount(m[1]), high: null };
  }
  m = question.match(new RegExp(`^Will ${name} (reach|dip to) \\$([\\d,]+) `));
  return m && { strike: amount(m[2]), direction: m[1] === 'reach' ? 'up' : 'down' };
}

/** Reeglitekst peab kinnitama hinnaallika ja mõõtmisviisi; tagastab puudutuse akna alguse liigi. */
function checkRules(type, level, text, pair) {
  if (!text.includes(pair) || !/Binance 1[ -]minute candle/.test(text)) return null;
  if (type !== 'touch') {
    return /closing at 12:00 in the ET timezone \(noon\)/.test(text) && text.includes('"Close" price') ? 'instant' : null;
  }
  const measure = level.direction === 'up'
    ? /final "?High"? price equal to or greater than/ : /final "?Low"? price equal to or lower than/;
  if (!measure.test(text) || !text.includes('11:59 PM ET on the last')) return null;
  if (text.includes('from the creation of this market')) return 'creation';
  return /\(from (?:12:00|00:00) AM ET on the first/.test(text) ? 'calendar' : null;
}

/**
 * @returns {{markets: object[], skipped: {id: string, reason: string}[]}}
 * Lahendatud turud jäävad välja. Sama taseme uuesti avatud turg on eraldi turg ja jääb alles.
 */
export function parseEvent(event, now, asset = ASSETS.btc) {
  const parsed = parseSlug(event.slug, asset.slug);
  if (!parsed) return { markets: [], skipped: [{ id: event.id, reason: 'tundmatu sündmus' }] };
  const markets = [];
  const skipped = [];
  for (const raw of event.markets) {
    const skip = (reason) => skipped.push({ id: raw.id, reason });
    if (raw.closed || raw.umaResolutionStatus === 'resolved') { skip('lahendatud'); continue; }
    if (parsed.end <= now) { skip('tähtaeg möödas'); continue; }
    if (raw.acceptingOrders !== true) { skip('ei võta pakkumisi'); continue; }
    if (Date.parse(raw.endDate) !== parsed.end.getTime()) { skip('tähtaeg ei klapi reeglitega'); continue; }
    if (raw.outcomes !== '["Yes", "No"]') { skip('ootamatud tulemused'); continue; }
    const level = parseLevel(parsed.type, raw.question, asset.name);
    if (!level) { skip('tase puudub küsimusest'); continue; }
    const window = checkRules(parsed.type, level, raw.description, asset.pair);
    if (!window) { skip('tundmatu reeglitekst'); continue; }
    let windowStart = null;
    if (parsed.type === 'touch') {
      windowStart = window === 'creation' ? new Date(raw.createdAt) : parsed.start;
      if (Number.isNaN(windowStart.getTime())) { skip('akna algus puudub'); continue; }
    }
    markets.push({
      platform: 'Polymarket',
      id: raw.id,
      eventSlug: event.slug,
      type: parsed.type,
      ...level,
      resolvesAt: parsed.end.toISOString(),
      windowStart: windowStart && windowStart.toISOString(),
      // Uuesti avatud turg loeb hinda alates enda loomisest, mitte perioodi algusest.
      reissued: window === 'creation',
      priceSource: `Binance ${asset.pair}`,
      rules: raw.description,
      quote: quote(raw.bestBid, raw.bestAsk),
      liquidity: typeof raw.liquidityNum === 'number' ? raw.liquidityNum : null,
      feesEnabled: raw.feesEnabled ?? null,
      feeSchedule: raw.feeSchedule ?? null,
    });
  }
  return { markets, skipped };
}
