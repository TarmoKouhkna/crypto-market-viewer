// Kogumise puhas osa: allikate vastused -> kirjed. Võrku ega faile siin ei ole.
import { ASSETS } from './assets.js';
import { parseEvent } from './polymarket.js';
import { modelProbability, annualVolatility, blendedVolatility, MODEL_VERSION } from './model.js';
import { longAverage, volatilityRank, peakPrice } from './indicators.js';
import { narrow } from './quotes.js';
import { summarizeCloses, fairRanges } from './ladder.js';
import { targetDates, nearestDeadline, zonedParts, localDate, TZ_EESTI } from './time.js';

const HOUR_MS = 3600000;
const DAY_MS = 24 * HOUR_MS;
const round = (x, digits) => (x === null || x === undefined ? null : Number(x.toFixed(digits)));

function positive(x, name) {
  const n = typeof x === 'string' && x.trim() !== '' ? Number(x) : x;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) throw new Error(`Vigane väärtus: ${name}`);
  return n;
}

const HISTORY_CLOSES = 31; // esimene sulgemine on siis praegusest vähemalt 30 päeva tagasi

/** Viimase 30 päeva sulgemishinnad. from on esimese päeva lõpp. Auguga rida ei kasutata. */
export function priceHistory(daily) {
  const rows = daily.slice(-HISTORY_CLOSES);
  if (rows.length < HISTORY_CLOSES || rows.some((c, i) => i > 0 && c.time - rows[i - 1].time !== DAY_MS)) return null;
  return { from: new Date(rows[0].time + DAY_MS).toISOString(), closes: rows.map((c) => round(c.close, 0)) };
}

/** Tunni- ja päevaküünlad -> hind, 24 tunni muutus, volatiilsus ja 30 päeva hinnad. */
export function buildPrice({ source, hourly, daily, long = null }, now) {
  const last = hourly.at(-1);
  if (!last || now - last.time > 2 * HOUR_MS || last.time > now) throw new Error('Tunniküünlad on vananenud');
  const dayAgo = hourly.find((c) => c.time === last.time - DAY_MS);
  const value = positive(last.close, 'hind');
  const complete = daily.filter((c) => c.time + DAY_MS <= now);
  return {
    source,
    value,
    // Võrdlus sama tunni avahinnaga eelmisel päeval; kõikumine kuni tund.
    change24h: dayAgo ? value / dayAgo.open - 1 : null,
    volatility: annualVolatility(complete),
    modelVolatility: blendedVolatility(complete),
    history: priceHistory(complete),
    average200: round(longAverage(complete), 2),
    volatilityRank: volatilityRank(complete),
    peak: long && peakPrice(long, [...daily, ...hourly]),
  };
}

export const parseBinance = (rows) => rows.map((r) => ({
  time: r[0], open: positive(r[1], 'open'), high: positive(r[2], 'high'), low: positive(r[3], 'low'), close: positive(r[4], 'close'),
}));

export function parseKraken(body, key = ASSETS.btc.kraken.key) {
  if (body.error?.length || !Array.isArray(body.result?.[key])) throw new Error('Krakeni vastus on vigane');
  return parseBinance(body.result[key].map((r) => [r[0] * 1000, ...r.slice(1)]));
}

export function parseFearGreed(body) {
  const row = body.data?.[0];
  const value = Number(row?.value);
  if (!row || !Number.isInteger(value) || value < 0 || value > 100) throw new Error('Hirmuindeksi vastus on vigane');
  return { value, label: String(row.value_classification ?? ''), observedAt: new Date(positive(row.timestamp, 'timestamp') * 1000).toISOString() };
}

export function parseMarketCap(body, id = ASSETS.btc.coingecko) {
  return {
    value: positive(body[id]?.usd_market_cap, 'turuväärtus'),
    observedAt: new Date(positive(body[id].last_updated_at, 'aeg') * 1000).toISOString(),
  };
}

export function parseMetric(body, field) {
  if (typeof body[field] !== 'number' || !/^\d{4}-\d\d-\d\d$/.test(body.d)) throw new Error(`BGeometrics: ${field} puudub`);
  return { value: body[field], observedAt: `${body.d}T00:00:00.000Z` };
}

/** Kas tase on turu vaatlusaknas juba puudutatud. Akna alguse poolik tund jääb arvestamata. */
export function alreadyTouched(market, candles) {
  const start = Date.parse(market.windowStart);
  return candles.some((c) => c.time >= start
    && (market.direction === 'up' ? c.high >= market.strike : c.low <= market.strike));
}

/** Sündmused -> turud koos mudeli tõenäosusega. hourly on ainult Binance'i küünlad või null. */
export function buildMarkets(events, { price, hourly, now, asset }) {
  const markets = [];
  const skipped = {};
  const count = (reason) => { skipped[reason] = (skipped[reason] ?? 0) + 1; };
  let recognized = 0;
  for (const event of events) {
    const parsed = parseEvent(event, now, asset);
    if (parsed.markets.length) recognized++;
    if (parsed.skipped[0]?.reason !== 'tundmatu sündmus') parsed.skipped.forEach((s) => count(s.reason));
    for (const m of parsed.markets) {
      if (m.type === 'touch' && hourly && alreadyTouched(m, hourly)) { count('juba puudutatud'); continue; }
      markets.push({
        ...m,
        model: price ? modelProbability(m, { spot: price.value, sigma: price.modelVolatility, now }) : null,
      });
    }
  }
  if (!recognized) throw new Error('Polymarketi vastuses ei olnud ühtegi tuntud turgu');
  for (const group of Map.groupBy(markets.filter((m) => m.type === 'range'), (m) => m.resolvesAt).values()) {
    const fair = fairRanges(group);
    if (fair) for (const m of group) m.fair = fair[m.id];
  }
  return { markets, skipped };
}

/** Ootused kolmele tähtajale; täpse tähtaja puudumisel lähim. */
export function buildExpectations(markets, spot, now) {
  const byDeadline = Map.groupBy(markets.filter((m) => m.type === 'close'), (m) => m.resolvesAt);
  const items = [...byDeadline].map(([resolvesAt, group]) => ({ resolvesAt, group }));
  return Object.fromEntries(Object.entries(targetDates(now)).map(([key, target]) => {
    const found = nearestDeadline(items, target, now);
    if (!found) return [key, { target, resolvesAt: null }];
    const { ladder, ...summary } = summarizeCloses(found.item.group, spot);
    return [key, { target, resolvesAt: found.item.resolvesAt, date: found.date, exact: found.exact, ...summary }];
  }));
}

/** Üks ajaloorida: ainult arvutatud koondnäitajad. */
export function historyRow(snapshot) {
  const { price, fearGreed } = snapshot.sources;
  return {
    t: snapshot.generatedAt,
    price: price.ok ? round(price.data.value, 0) : null,
    vol: price.ok ? round(price.data.volatility, 4) : null,
    mvol: price.ok ? round(price.data.modelVolatility, 4) : null,
    fg: fearGreed.ok ? fearGreed.data.value : null,
    exp: snapshot.expectations && Object.fromEntries(Object.entries(snapshot.expectations).map(([k, e]) => [k, e.resolvesAt && {
      r: e.resolvesAt, med: round(e.median, 0), p10: round(e.p10, 0), p90: round(e.p90, 0), up: round(e.up, 3),
    }])),
  };
}

// Prognooside kirjutamise aken Eesti aja järgi. Hiljem päeva ei täideta: jääb auk, mitte hilinenud kirje.
export const LOG_FROM_HOUR = 8;
export const LOG_UNTIL_HOUR = 12;

/** Kas nüüd tuleb kirjutada päeva prognoosid. */
export function shouldLog(rows, now) {
  const { hour } = zonedParts(now, TZ_EESTI);
  return hour >= LOG_FROM_HOUR && hour < LOG_UNTIL_HOUR && !rows.some((r) => r.day === localDate(now));
}

/** Päeva prognoosid. Vahemikud jäävad välja, sest need kordavad sulgemisturgude infot. */
export function forecastRows(markets, now) {
  return markets
    .filter((m) => m.type !== 'range' && narrow(m.quote) && m.model !== null && Date.parse(m.resolvesAt) > now)
    .map((m) => ({
      v: MODEL_VERSION, day: localDate(now), t: now.toISOString(), id: m.id, type: m.type, k: m.strike,
      ...(m.direction && { dir: m.direction }), r: m.resolvesAt,
      p: round(m.quote.probability, 5), m: round(m.model, 5),
    }));
}

/** Prognoositud turud, mille tulemust tasub küsida: tähtaeg möödas või turg on nimekirjast kadunud. */
export function pendingOutcomes(forecasts, outcomes, activeIds, now) {
  const done = new Set(outcomes.map((o) => o.id));
  const pending = new Set();
  for (const f of forecasts) {
    if (!done.has(f.id) && (Date.parse(f.r) <= now || (activeIds && !activeIds.has(f.id)))) pending.add(f.id);
  }
  return [...pending];
}

/** Lahendatud turg -> tulemus. y on 1, 0 või null (tühistatud); lahendamata turg annab undefined. */
export function outcomeRow(raw, now) {
  if (raw.closed !== true || raw.outcomes !== '["Yes", "No"]') return undefined;
  const y = { '["1", "0"]': 1, '["0", "1"]': 0, '["0.5", "0.5"]': null }[raw.outcomePrices];
  return y === undefined ? undefined : { id: raw.id, y, closed: raw.closedTime ?? null, t: now.toISOString() };
}
