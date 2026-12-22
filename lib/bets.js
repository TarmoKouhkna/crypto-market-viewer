// Panuste võrdluse read: igast turust "jah" ja "ei" pool. Puhas arvutus, ilma DOM-ita.
import { oppositeQuote } from './quotes.js';
import { polymarketFeePerShare, expectedReturn, payoff } from './returns.js';
import { usd } from './format.js';

export const TYPE_NAMES = { close: 'sulgemine', range: 'vahemik', touch: 'puudutus' };

export function outcomeText(m, side) {
  const yes = side === 'yes';
  if (m.type === 'close') return `${yes ? 'Üle' : 'Mitte üle'} ${usd(m.strike)}`;
  if (m.type === 'touch') {
    const verb = m.direction === 'up' ? (yes ? 'Tõuseb' : 'Ei tõuse') : (yes ? 'Langeb' : 'Ei lange');
    return `${verb} tasemele ${usd(m.strike)}`;
  }
  if (m.low === null) return `${yes ? 'Alla' : 'Mitte alla'} ${usd(m.high)}`;
  if (m.high === null) return `${yes ? 'Üle' : 'Mitte üle'} ${usd(m.low)}`;
  return `${yes ? 'Vahemikus' : 'Väljaspool'} ${usd(m.low)} – ${usd(m.high)}`;
}

export function betRows(markets, now) {
  return markets.filter((m) => Date.parse(m.resolvesAt) > now).flatMap((m) => ['yes', 'no'].map((side) => {
    const q = side === 'yes' ? m.quote : oppositeQuote(m.quote);
    const model = m.model === null || side === 'yes' ? m.model : 1 - m.model;
    const fee = q.ask === null ? null : polymarketFeePerShare(q.ask, m);
    const result = payoff(q.ask, fee);
    return {
      key: `${m.id}-${side}`,
      market: m,
      side,
      type: m.type,
      resolvesAt: m.resolvesAt,
      outcome: outcomeText(m, side),
      platform: m.platform,
      probability: q.probability,
      ask: q.ask,
      win: result?.win ?? null,
      loss: result?.loss ?? null,
      fee: result?.fee ?? null,
      returnMarket: expectedReturn(q.probability, q.ask, fee),
      returnModel: expectedReturn(model, q.ask, fee),
      liquidity: m.liquidity,
      liquid: q.liquid,
    };
  }));
}

export function filterRows(rows, { deadline = '', type = '', liquidOnly = true } = {}) {
  return rows.filter((r) => (!deadline || r.resolvesAt === deadline) && (!type || r.type === type) && (!liquidOnly || r.liquid));
}

/** Puuduvad väärtused on alati lõpus, sõltumata suunast. Võrdsed read: varasem tähtaeg, siis suurem tõenäosus. */
export function sortRows(rows, key, direction) {
  const compare = (a, b) => (typeof a === 'string' ? a.localeCompare(b, 'et', { numeric: true }) : a - b);
  return [...rows].sort((x, y) => {
    const [a, b] = [x[key], y[key]];
    if (a === null || b === null) {
      if (a !== b) return a === null ? 1 : -1;
    } else {
      const c = compare(a, b);
      if (c) return direction === 'desc' ? -c : c;
    }
    return x.resolvesAt.localeCompare(y.resolvesAt) || (y.probability ?? -1) - (x.probability ?? -1) || x.key.localeCompare(y.key);
  });
}

/** Mitmel likviidsel real on oodatav tulu pärast tasusid positiivne. */
export function positiveCounts(rows) {
  const usable = rows.filter((r) => r.liquid && r.returnMarket !== null);
  return {
    total: usable.length,
    market: usable.filter((r) => r.returnMarket > 0).length,
    model: usable.filter((r) => r.returnModel !== null && r.returnModel > 0).length,
    modelTotal: usable.filter((r) => r.returnModel !== null).length,
  };
}

/** Puudutustasemed tähtaja kaupa: üles kasvavalt, alla kahanevalt, st hinnale lähim ees. */
export function touchGroups(rows) {
  const groups = new Map();
  for (const r of rows) {
    if (r.type !== 'touch' || r.side !== 'yes') continue;
    if (!groups.has(r.resolvesAt)) groups.set(r.resolvesAt, { resolvesAt: r.resolvesAt, up: [], down: [] });
    groups.get(r.resolvesAt)[r.market.direction].push(r);
  }
  for (const g of groups.values()) {
    g.up.sort((a, b) => a.market.strike - b.market.strike);
    g.down.sort((a, b) => b.market.strike - a.market.strike);
  }
  return [...groups.values()].sort((a, b) => a.resolvesAt.localeCompare(b.resolvesAt));
}
