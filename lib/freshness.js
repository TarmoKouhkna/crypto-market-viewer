const HOUR = 3600000;
// clock: kust vanust loetakse. "fetched" = päringu aeg; "observed" = andmete enda aeg;
// "dayEnd" = kuupäevaga näitaja kehtib selle päeva lõpu seisuga.
export const SOURCES = {
  price: { name: 'BTC hind', clock: 'fetched', hours: 2 },
  markets: { name: 'ennustusturud', clock: 'fetched', hours: 2 },
  marketCap: { name: 'turuväärtus', clock: 'observed', hours: 2 },
  fearGreed: { name: 'hirmuindeks', clock: 'observed', hours: 48 },
  realizedCap: { name: 'realiseeritud väärtus', clock: 'dayEnd', hours: 48 },
  // Tasuta andmed on seitse päeva hilinenud, seega 48 tunni piir märgiks need alati vananenuks.
  zScore: { name: 'MVRV Z-Score', clock: 'dayEnd', hours: 9 * 24 },
  mvrv: { name: 'MVRV', clock: 'dayEnd', hours: 9 * 24 },
};

/** Allika seis: missing (väärtust pole), stale (liiga vana), failed (vana väärtus veel piiri sees) või ok. */
export function sourceState(name, source, now) {
  if (!source?.data) return { state: 'missing', time: null };
  const { clock, hours } = SOURCES[name];
  const time = clock === 'fetched' ? source.fetchedAt : source.data.observedAt;
  const from = Date.parse(time) + (clock === 'dayEnd' ? 24 * HOUR : 0);
  if (!(now - from <= hours * HOUR)) return { state: 'stale', time };
  return { state: source.ok ? 'ok' : 'failed', time };
}
