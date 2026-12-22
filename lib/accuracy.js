// Täpsuse logi hindamine: Brieri skoor ja kalibreerimine turule ja mudelile samadel ridadel.
export const MIN_DEADLINES = 30; // vähem sõltumatuid tähtaegu ei luba järeldusi teha
const TYPES = ['close', 'touch'];
const BINS = 10;

const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const brier = (rows, key) => mean(rows.map((r) => (r[key] - r.y) ** 2));
// Väike lisa hoiab ujukomaarvu nagu 0,3 õiges vahemikus; 100% kuulub viimasesse.
const binOf = (p) => Math.min(BINS - 1, Math.floor(p * BINS + 1e-9));

function calibration(rows, key) {
  return Array.from({ length: BINS }, (_, i) => {
    const inBin = rows.filter((r) => binOf(r[key]) === i);
    return { n: inBin.length, forecast: mean(inBin.map((r) => r[key])), actual: mean(inBin.map((r) => r.y)) };
  });
}

/**
 * Rida läheb arvesse alles pärast tähtaega. Puudutusturg saab enne tähtaega laheneda ainult "jah"-iga,
 * seega varem lugemine kallutaks tulemust. Sama tähtaja tasemed on seotud: tähtaegu loetakse eraldi.
 */
export function accuracy(forecasts, outcomes, now) {
  const results = new Map(outcomes.map((o) => [o.id, o.y]));
  const due = forecasts.filter((f) => Date.parse(f.r) <= now);
  const scored = due.filter((f) => typeof results.get(f.id) === 'number').map((f) => ({ ...f, y: results.get(f.id) }));
  const voided = due.filter((f) => results.get(f.id) === null).length;
  const upcoming = forecasts.map((f) => f.r).filter((r) => Date.parse(r) > now).sort();
  return {
    since: forecasts[0]?.day ?? null,
    days: new Set(forecasts.map((f) => f.day)).size,
    forecasts: forecasts.length,
    resolved: scored.length,
    voided,
    waiting: forecasts.length - scored.length - voided,
    nextDeadline: upcoming[0] ?? null,
    minDeadlines: MIN_DEADLINES,
    types: Object.fromEntries(TYPES.map((type) => {
      const rows = scored.filter((f) => f.type === type);
      return [type, {
        resolved: rows.length,
        deadlines: new Set(rows.map((f) => f.r)).size,
        brier: { market: brier(rows, 'p'), model: brier(rows, 'm') },
        calibration: { market: calibration(rows, 'p'), model: calibration(rows, 'm') },
      }];
    })),
  };
}
