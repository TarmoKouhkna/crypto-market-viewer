// Kas omavahel seotud turgude hinnad on vastuolus? Üksiku panuse tulu turu enda tõenäosuse järgi on alati
// miinuses (ostuhind on keskmisest kõrgem), seega saab ainult hindadest eelist näha üksnes nii:
// kombinatsioon, mille väljamakse on igal juhul vähemalt `pays`, maksab koos tasudega alla selle.
import { polymarketFeePerShare } from './returns.js';

// Alla selle võib vahe tulla ümardamisest või sellest, et pakkumised ei ole täpselt samast hetkest.
export const MIN_GAIN = 0.005;

const time = (m) => Date.parse(m.resolvesAt);

/** Ühe osaku hind koos tasuga või null. */
function cost(m, side) {
  const { bid, ask } = m.quote;
  const price = side === 'yes' ? ask : bid === null ? null : 1 - bid;
  const fee = price === null ? null : polymarketFeePerShare(price, m);
  return fee === null ? null : price + fee;
}

/** Kõik kombinatsioonid: { pays, cost, gain, legs }. Puuduva hinnaga kombinatsioon jääb välja. */
export function packages(markets) {
  const found = [];
  const add = (pays, ...legs) => {
    const costs = legs.map(([m, side]) => cost(m, side));
    if (costs.includes(null)) return;
    const total = costs.reduce((a, b) => a + b, 0);
    found.push({ pays, cost: total, gain: pays / total - 1, legs });
  };
  const of = (type) => markets.filter((m) => m.type === type);
  const touches = of('touch');

  for (const group of Map.groupBy(of('close'), time).values()) {
    const closes = group.toSorted((a, b) => a.strike - b.strike);
    const at = new Map(closes.map((m) => [m.strike, m]));
    // Üle madalama taseme või mitte üle kõrgema: üks neist juhtub alati.
    closes.forEach((low, i) => closes.slice(i + 1).forEach((high) => add(1, [low, 'yes'], [high, 'no'])));
    // Vahemik ja selle kaks piiri.
    for (const r of of('range').filter((m) => time(m) === time(closes[0]))) {
      const [low, high] = [at.get(r.low), at.get(r.high)];
      if ((r.low !== null && !low) || (r.high !== null && !high)) continue;
      const below = [low && [low, 'no'], high && [high, 'yes']].filter(Boolean);
      const inside = [low && [low, 'yes'], high && [high, 'no']].filter(Boolean);
      add(1, [r, 'yes'], ...below);
      add(inside.length, [r, 'no'], ...inside);
    }
    // Kui lõpphind on tasemest üle, on hind selle taseme ka puudutanud.
    for (const m of closes) {
      for (const x of touches) {
        if (x.strike !== m.strike || Date.parse(x.windowStart) > time(m) || time(x) < time(m)) continue;
        add(1, [x, 'yes'], [m, x.direction === 'up' ? 'no' : 'yes']);
      }
    }
  }
  // Lähem tase ja pikem aken on puudutatud alati, kui kaugem tase lühemas aknas on.
  for (const near of touches) {
    for (const far of touches) {
      if (near === far || near.direction !== far.direction) continue;
      const closer = near.direction === 'up' ? near.strike <= far.strike : near.strike >= far.strike;
      if (closer && Date.parse(near.windowStart) <= Date.parse(far.windowStart) && time(near) >= time(far)) add(1, [near, 'yes'], [far, 'no']);
    }
  }
  return found;
}

/** Kokkuvõte: mitu kombinatsiooni võrreldi, parima tulu ja mitu ületab piiri. */
export function checkConsistency(markets, now) {
  const all = packages(markets.filter((m) => time(m) > now));
  return {
    total: all.length,
    best: all.length ? Math.max(...all.map((p) => p.gain)) : null,
    found: all.filter((p) => p.gain > MIN_GAIN).length,
  };
}
