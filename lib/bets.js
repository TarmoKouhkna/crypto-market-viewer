// Panuste võrdluse read: igast turust "jah" ja "ei" pool. Puhas arvutus, ilma DOM-ita.
import { oppositeQuote } from './quotes.js';
import { polymarketFeePerShare, expectedReturn, payoff } from './returns.js';
import { usd, change, percent } from './format.js';
import { t } from './lang.js';
import { MIN_GAIN } from './consistency.js';

const TYPE_NAMES = { close: ['lõpphind', 'close'], range: ['vahemik', 'range'], touch: ['puudutus', 'touch'] };
export const typeName = (type) => t(...TYPE_NAMES[type]);

export function outcomeText(m, side) {
  const yes = side === 'yes';
  const over = yes ? t('Üle', 'Above') : t('Mitte üle', 'Not above');
  if (m.type === 'close') return `${over} ${usd(m.strike)}`;
  if (m.type === 'touch') {
    const verb = m.direction === 'up' ? (yes ? t('Tõuseb', 'Rises') : t('Ei tõuse', 'Does not rise'))
      : (yes ? t('Langeb', 'Falls') : t('Ei lange', 'Does not fall'));
    return `${verb} ${t('tasemeni', 'to')} ${usd(m.strike)}`;
  }
  if (m.low === null) return `${yes ? t('Alla', 'Below') : t('Mitte alla', 'Not below')} ${usd(m.high)}`;
  if (m.high === null) return `${over} ${usd(m.low)}`;
  return `${yes ? t('Vahemikus', 'Between') : t('Väljaspool vahemikku', 'Outside')} ${usd(m.low)} – ${usd(m.high)}`;
}

export function betRows(markets, now) {
  return markets.filter((m) => Date.parse(m.resolvesAt) > now).flatMap((m) => ['yes', 'no'].map((side) => {
    const q = side === 'yes' ? m.quote : oppositeQuote(m.quote);
    const model = m.model === null || side === 'yes' ? m.model : 1 - m.model;
    // Vahemikel summaga 1 kooskõlla viidud tõenäosus, mujal pakkumiste keskmine.
    const fair = q.probability === null || m.fair === undefined ? q.probability : side === 'yes' ? m.fair : 1 - m.fair;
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
      probability: fair,
      ask: q.ask,
      win: result?.win ?? null,
      loss: result?.loss ?? null,
      fee: result?.fee ?? null,
      returnMarket: expectedReturn(fair, q.ask, fee),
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

/** Mitmel likviidsel real on mudeli järgi oodatav tulu positiivne. Turu järgi ei saa see olla: vt consistency.js. */
export function positiveCounts(rows) {
  const usable = rows.filter((r) => r.liquid && r.returnMarket !== null);
  return {
    total: usable.length,
    model: usable.filter((r) => r.returnModel !== null && r.returnModel > 0).length,
    modelTotal: usable.filter((r) => r.returnModel !== null).length,
  };
}

/**
 * Vastus küsimusele, kas mõni panus tasub. Vananenud andmetest vastust ei anta.
 * check = checkConsistency tulemus: seotud turgude hindade võrdlus.
 */
export function betVerdict(check, marketState) {
  if (marketState === 'missing') return t('Praegu ei saa öelda, kas mõni panus ära tasub: turuandmed puuduvad.', 'Whether any bet pays off cannot be said right now: market data is not available.');
  if (marketState === 'stale') return t('Praegu ei saa öelda, kas mõni panus ära tasub: turuandmed on vananenud.', 'Whether any bet pays off cannot be said right now: market data is out of date.');
  if (!check.total) return t('Praegu ei saa öelda, kas mõni panus ära tasub: seotud turge, mida võrrelda, ei ole.', 'Whether any bet pays off cannot be said right now: there are no related markets to compare.');
  if (check.found === 0) return t('Turu hindade järgi ei tasu praegu ära ükski panus: seotud turgude hinnad ei ole omavahel vastuolus.', 'By market prices, no bet pays off right now: the prices of related markets do not contradict each other.');
  return t(`Mõne seotud turu hinnad on omavahel vastuolus: pärast tasusid jääks vahet kuni ${change(check.best)}. Põhjus võib olla vananenud pakkumine või väga väike kogus, seega eelist see ei tõesta.`,
    `The prices of some related markets contradict each other: after fees, the gap is up to ${change(check.best)}. The cause may be an old quote or a very small amount on offer, so this is not proof of an edge.`);
}

/** Sama vastus lühikese pealkirjana; täpsustus on alati kohe selle all. */
export function betHeadline(check, marketState) {
  if (marketState === 'missing' || marketState === 'stale' || !check.total) return t('Praegu ei saa vastata.', 'No answer right now.');
  return check.found === 0 ? t('Praegu ei tasu ära ükski panus.', 'No bet pays off right now.') : t('Erinevus, mida tasub kontrollida.', 'A difference worth checking.');
}

/** Põhjendus vastusele: ka parim kombinatsioon seotud turgudest ei anna piisavat vahet. */
export function bestNote(check) {
  if (!check.total || check.found > 0) return null;
  const text = change(check.best);
  if (!/[1-9]/.test(text)) return t('Ka parim kombinatsioon jääks pärast tasusid nulli lähedale.', 'Even the best combination would end up close to zero after fees.');
  if (check.best < 0) return t(`Ka parim kombinatsioon jääks pärast tasusid miinusesse (${text}).`, `Even the best combination would lose after fees (${text}).`);
  return t(`Parima kombinatsiooni vahe oleks pärast tasusid ${text}. See on liiga väike, et arvesse minna (piir on ${percent(MIN_GAIN)}).`, `The best combination would leave ${text} after fees, too little to count (the limit is ${percent(MIN_GAIN)}).`);
}

/** Kuidas mudeli arvamusse suhtuda. enough = täpsuse logis on järeldusteks piisavalt tähtaegu. */
export function modelNote(counts, enough) {
  if (!counts.modelTotal) return t('Katselise mudeli järgi ei saa tulu praegu arvutada, sest värske hind puudub.', 'The experimental model’s return cannot be calculated right now because there is no fresh price.');
  if (counts.model === 0) return t('Ka katselise mudeli järgi ei ole ühegi panuse oodatav tulu positiivne.', 'The experimental model does not give any bet a positive expected return either.');
  return t(`Katseline mudel hindab olukorda turust erinevalt: selle järgi oleks oodatav tulu positiivne ${counts.model} panusel ${counts.modelTotal}-st. `,
    `The experimental model disagrees with the market: by its numbers, ${counts.model} of ${counts.modelTotal} bets would have a positive expected return. `)
    + (enough ? t('Eelist see ei tõesta. Mudeli senist täpsust näeb prognooside täpsuse osas.', 'That is not proof of an edge. The accuracy log shows how the model has done so far.')
      : t('Vastust see ei muuda, sest mudeli täpsus on veel tõestamata.', 'That does not change the answer, because the model’s accuracy is still unproven.'));
}

/**
 * Puudutustasemed tähtaja kaupa: üles kasvavalt, alla kahanevalt, st hinnale lähim ees.
 * Nädala turud jäävad välja (need on panuste võrdluses), nii on tähtaegade vahel vähemalt kuu.
 */
export function touchGroups(rows) {
  const groups = new Map();
  for (const r of rows) {
    if (r.type !== 'touch' || r.side !== 'yes' || r.market.period === 'week') continue;
    if (!groups.has(r.resolvesAt)) groups.set(r.resolvesAt, { resolvesAt: r.resolvesAt, up: [], down: [] });
    groups.get(r.resolvesAt)[r.market.direction].push(r);
  }
  for (const g of groups.values()) {
    g.up.sort((a, b) => a.market.strike - b.market.strike);
    g.down.sort((a, b) => b.market.strike - a.market.strike);
  }
  return [...groups.values()].sort((a, b) => a.resolvesAt.localeCompare(b.resolvesAt));
}
