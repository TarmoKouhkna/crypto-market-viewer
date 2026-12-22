// Kokkuvõtte lause koostatakse ainult nende reeglite järgi. Puuduva või vananenud sisendi osa jääb ära.
import { percent, dateTime } from './format.js';

const FLAT_CHANGE = 0.005; // alla 0,5% ööpäevas: "peaaegu paigal"
const FLAT_MEDIAN = 0.01; // mediaan kuni 1% hinnast: "ligikaudu praegune tase"
const EVEN_BALANCE = 0.05; // tõusu tõenäosus 45–55%: "peaaegu võrdselt"

export function summarySentence({ price, expectation, now }) {
  const parts = [];
  if (price && price.change24h !== null) {
    const c = price.change24h;
    parts.push(Math.abs(c) < FLAT_CHANGE
      ? 'Hind on ööpäevaga püsinud peaaegu paigal.'
      : `Hind on ööpäevaga ${c > 0 ? 'tõusnud' : 'langenud'} ${percent(Math.abs(c))}.`);
  }
  if (price && expectation?.median && Date.parse(expectation.resolvesAt) > now) {
    const gap = expectation.median / price.value - 1;
    const level = Math.abs(gap) <= FLAT_MEDIAN ? 'ligikaudu praegust taset'
      : `praegusest ${percent(Math.abs(gap))} ${gap > 0 ? 'kõrgemat' : 'madalamat'} taset`;
    let text = `Ennustusturud ootavad ajaks ${dateTime(expectation.resolvesAt)} ${level}`;
    if (expectation.up !== null) {
      const tilt = expectation.up - 0.5;
      text += Math.abs(tilt) <= EVEN_BALANCE ? ' ning peavad tõusu ja langust peaaegu võrdselt tõenäoliseks'
        : ` ning peavad ${tilt > 0 ? 'tõusu langusest' : 'langust tõusust'} tõenäolisemaks`;
    }
    parts.push(`${text}.`);
  }
  return parts.length ? parts.join(' ') : 'Kokkuvõtte koostamiseks ei ole praegu piisavalt värskeid andmeid.';
}

const TARGETS = [
  ['today', 'Täna', 'Lähim tähtaeg'],
  ['weekEnd', 'Nädala lõpp', 'Nädala lõpule lähim'],
  ['monthEnd', 'Kuu lõpp', 'Kuu lõpule lähim'],
];

/** Ootuste read: pealkiri vastab tegelikule tähtajale ja sama tähtaeg on ainult ühe korra. */
export function expectationRows(expectations) {
  const rows = [];
  for (const [key, exact, near] of TARGETS) {
    const e = expectations?.[key] ?? null;
    const same = e?.resolvesAt && rows.find((r) => r.e?.resolvesAt === e.resolvesAt);
    const row = same || { names: [], fallback: e?.resolvesAt ? near : exact, e, missing: [] };
    if (!same) rows.push(row);
    if (e?.exact) row.names.push(row.names.length ? exact.toLowerCase() : exact);
    else if (e?.resolvesAt) row.missing.push(e.target);
  }
  return rows.map(({ names, fallback, e, missing }) => ({ label: names.join(' ja ') || fallback, e, missing }));
}
