// Ajavööndid ainult IANA nimedega; nihe küsitakse Intl-ist, mitte ei kirjutata koodi.
export const TZ_EESTI = 'Europe/Tallinn';
export const TZ_NEW_YORK = 'America/New_York';

const formatters = new Map();
function formatter(tz) {
  if (!formatters.has(tz)) {
    formatters.set(tz, new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    }));
  }
  return formatters.get(tz);
}

/** Hetke kohalikud kuupäeva- ja kellaosad. */
export function zonedParts(date, tz) {
  const out = {};
  for (const { type, value } of formatter(tz).formatToParts(date)) {
    if (type !== 'literal') out[type] = Number(value);
  }
  return out;
}

const asUtc = (p) => Date.UTC(p.year, p.month - 1, p.day, p.hour ?? 0, p.minute ?? 0, p.second ?? 0);

/**
 * Kohalik aeg -> UTC hetk. Päeva ületäitumine (nt 32. detsember) on lubatud.
 * Kahekordse tunni korral tagastab varasema hetke, olematu tunni korral nihkub edasi.
 */
export function zonedToUtc(parts, tz) {
  const wanted = asUtc(parts);
  const offsetAt = (ms) => asUtc(zonedParts(new Date(ms), tz)) - ms;
  const day = 86400000;
  const candidates = [offsetAt(wanted - day), offsetAt(wanted + day)].map((o) => wanted - o);
  const exact = candidates.filter((ms) => ms + offsetAt(ms) === wanted);
  return new Date(exact.length ? Math.min(...exact) : Math.max(...candidates));
}

/** Kohalik kuupäev kujul YYYY-MM-DD. */
export function localDate(date, tz = TZ_EESTI) {
  const p = zonedParts(date, tz);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/** Sihtkuupäevad Eesti kalendri järgi: täna, nädala pühapäev ja kuu viimane päev. */
export function targetDates(now) {
  const { year, month, day } = zonedParts(now, TZ_EESTI);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  return {
    today: iso(Date.UTC(year, month - 1, day)),
    weekEnd: iso(Date.UTC(year, month - 1, day + ((7 - weekday) % 7))),
    monthEnd: iso(Date.UTC(year, month, 0)),
  };
}

/**
 * Sihtkuupäevale lähim veel lahendamata tähtaeg. Võrdse kauguse korral varasem.
 * @returns {{item: object, date: string, exact: boolean} | null}
 */
export function nearestDeadline(items, targetDate, now) {
  const dayMs = (d) => Date.parse(`${d}T00:00:00Z`);
  let best = null;
  for (const item of items) {
    const at = new Date(item.resolvesAt);
    if (!(at > now)) continue;
    const date = localDate(at);
    const distance = Math.abs(dayMs(date) - dayMs(targetDate));
    if (!best || distance < best.distance || (distance === best.distance && at < best.at)) {
      best = { item, date, exact: distance === 0, distance, at };
    }
  }
  return best && { item: best.item, date: best.date, exact: best.exact };
}
