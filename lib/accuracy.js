// Täpsuse logi hindamine: Brieri skoor ja kalibreerimine turule ja mudelile samadel ridadel.
import { MODEL_VERSION } from './model.js';

export const MIN_DEADLINES = 30; // vähem sõltumatuid tähtaegu ei luba järeldusi teha
const TYPES = ['close', 'touch'];
// Järjestikuste tähtaegade tulemused sõltuvad samast hinnaliikumisest. Seepärast võetakse sõltumatuks ühikuks
// ajalõik, mis on prognoosi kestusest pikem või sellega samas suurusjärgus, mitte rida ega tähtaeg.
export const BLOCK_DAYS = { close: 14, touch: 28 };
export const MIN_BLOCKS = 5;
// Studenti jaotuse 97,5% kvantiil vabadusastmete 4, 5, … järgi; suurema arvu korral 2.
const T975 = [2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131, 2.12, 2.11, 2.101, 2.093, 2.086];
const BINS = 10;

const mean = (values) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const brier = (rows, key) => mean(rows.map((r) => (r[key] - r.y) ** 2));
// Väike lisa hoiab ujukomaarvu nagu 0,3 õiges vahemikus; 100% kuulub viimasesse.
const binOf = (p) => Math.min(BINS - 1, Math.floor(p * BINS + 1e-9));

/** Brieri skooride vahe (turg miinus mudel; pluss tähendab, et mudel on täpsem) ja 95% usaldusvahemik ajalõikude järgi. */
function comparison(rows, type) {
  const blocks = [...Map.groupBy(rows, (r) => Math.floor(Date.parse(r.r) / 86400000 / BLOCK_DAYS[type])).values()]
    .map((g) => mean(g.map((r) => (r.p - r.y) ** 2 - (r.m - r.y) ** 2)));
  const result = { blocks: blocks.length, blockDays: BLOCK_DAYS[type], minBlocks: MIN_BLOCKS, diff: null, low: null, high: null };
  if (blocks.length < MIN_BLOCKS) return result;
  const diff = mean(blocks);
  const sd = Math.sqrt(blocks.reduce((s, b) => s + (b - diff) ** 2, 0) / (blocks.length - 1));
  const margin = (T975[blocks.length - 1 - 4] ?? 2.08) * sd / Math.sqrt(blocks.length);
  return { ...result, diff, low: diff - margin, high: diff + margin };
}

function calibration(rows, key) {
  return Array.from({ length: BINS }, (_, i) => {
    const inBin = rows.filter((r) => binOf(r[key]) === i);
    return { n: inBin.length, forecast: mean(inBin.map((r) => r[key])), actual: mean(inBin.map((r) => r.y)) };
  });
}

/**
 * Rida läheb arvesse alles pärast tähtaega. Puudutusturg saab enne tähtaega laheneda ainult "jah"-iga,
 * seega varem lugemine kallutaks tulemust. Sama tähtaja tasemed on seotud: tähtaegu loetakse eraldi.
 * Turu täpsus ei sõltu mudelist, seega arvestatakse selles kõiki ridu. Mudeli versioone ei liideta: igaühel on oma
 * skoor koos turu skooriga samadel ridadel. Võrdlus ja andmete piisavus käivad ainult praeguse versiooni kohta.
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
      const count = (list) => new Set(list.map((f) => f.r)).size;
      const byVersion = Map.groupBy(rows, (f) => f.v ?? 1);
      const current = byVersion.get(MODEL_VERSION) ?? [];
      const compared = comparison(current, type);
      return [type, {
        resolved: rows.length,
        deadlines: count(rows),
        modelDeadlines: count(current),
        comparison: compared,
        enough: count(current) >= MIN_DEADLINES && compared.blocks >= MIN_BLOCKS,
        market: { brier: brier(rows, 'p'), calibration: calibration(rows, 'p') },
        models: [...byVersion].sort(([a], [b]) => a - b).map(([v, list]) => ({
          current: v === MODEL_VERSION, resolved: list.length, deadlines: count(list),
          brier: { market: brier(list, 'p'), model: brier(list, 'm') }, calibration: calibration(list, 'm'),
        })),
      }];
    })),
  };
}
