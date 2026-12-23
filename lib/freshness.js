import { t } from './lang.js';

const HOUR = 3600000;
// clock: kust vanust loetakse. "fetched" = päringu aeg; "observed" = andmete enda aeg;
// "dayEnd" = kuupäevaga näitaja kehtib selle päeva lõpu seisuga.
export const SOURCES = {
  price: { name: ['hind', 'price'], clock: 'fetched', hours: 2 },
  markets: { name: ['ennustusturud', 'prediction markets'], clock: 'fetched', hours: 2 },
  marketCap: { name: ['turuväärtus', 'market cap'], clock: 'observed', hours: 2 },
  fearGreed: { name: ['hirmuindeks', 'fear index'], clock: 'observed', hours: 48 },
  realizedCap: { name: ['realiseeritud väärtus', 'realized cap'], clock: 'dayEnd', hours: 48 },
  // Tasuta andmed on seitse päeva hilinenud, seega 48 tunni piir märgiks need alati vananenuks.
  zScore: { name: ['MVRV Z-Score', 'MVRV Z-Score'], clock: 'dayEnd', hours: 9 * 24 },
  puell: { name: ['Puelli kordaja', 'Puell Multiple'], clock: 'dayEnd', hours: 9 * 24 },
  mvrv: { name: ['MVRV', 'MVRV'], clock: 'dayEnd', hours: 9 * 24 },
};

export const sourceName = (key, asset) => (key === 'price' ? `${asset.ticker} ` : '') + t(...SOURCES[key].name);

/** Allika seis: missing (väärtust pole), stale (liiga vana), failed (vana väärtus veel piiri sees) või ok. */
export function sourceState(name, source, now, asset) {
  if (!source?.data) return { state: 'missing', time: null };
  const { clock } = SOURCES[name];
  const hours = asset?.hours[name] ?? SOURCES[name].hours; // mõni vara saab sama näitaja hiljem
  const time = clock === 'fetched' ? source.fetchedAt : source.data.observedAt;
  const from = Date.parse(time) + (clock === 'dayEnd' ? 24 * HOUR : 0);
  if (!(now - from <= hours * HOUR)) return { state: 'stale', time };
  return { state: source.ok ? 'ok' : 'failed', time };
}
