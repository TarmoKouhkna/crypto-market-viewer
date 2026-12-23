// Kokkuvõtte lause koostatakse ainult nende reeglite järgi. Puuduva või vananenud sisendi osa jääb ära.
import { percent, dateTime } from './format.js';
import { t } from './lang.js';

const FLAT_CHANGE = 0.005; // alla 0,5% ööpäevas: "peaaegu paigal"
const FLAT_MEDIAN = 0.01; // mediaan kuni 1% hinnast: "ligikaudu praegune tase"
const EVEN_BALANCE = 0.05; // tõusu tõenäosus 45–55%: "peaaegu võrdselt"

export function summarySentence({ price, expectation, now }) {
  const parts = [];
  if (price && price.change24h !== null) {
    const c = price.change24h;
    parts.push(Math.abs(c) < FLAT_CHANGE
      ? t('Hind on ööpäevaga püsinud peaaegu paigal.', 'The price has barely moved in 24 hours.')
      : t(`Hind on ööpäevaga ${c > 0 ? 'tõusnud' : 'langenud'} ${percent(Math.abs(c))}.`,
        `The price has ${c > 0 ? 'risen' : 'fallen'} ${percent(Math.abs(c))} in 24 hours.`));
  }
  if (price && expectation?.median && Date.parse(expectation.resolvesAt) > now) {
    const gap = expectation.median / price.value - 1;
    const level = Math.abs(gap) <= FLAT_MEDIAN ? t('umbes sama mis praegu', 'roughly the current level')
      : t(`praegusest ${percent(Math.abs(gap))} ${gap > 0 ? 'kõrgem' : 'madalam'}`,
        `a level ${percent(Math.abs(gap))} ${gap > 0 ? 'above' : 'below'} the current price`);
    let text = t(`Ennustusturud ootavad, et ${dateTime(expectation.resolvesAt)} on hind ${level}`,
      `By ${dateTime(expectation.resolvesAt)}, prediction markets expect ${level}`);
    if (expectation.up !== null) {
      const tilt = expectation.up - 0.5;
      text += Math.abs(tilt) <= EVEN_BALANCE ? t('. Tõusu ja langust peetakse peaaegu võrdselt tõenäoliseks', ' and see a rise and a fall as almost equally likely')
        : t(`. ${tilt > 0 ? 'Tõusu peetakse tõenäolisemaks kui langust' : 'Langust peetakse tõenäolisemaks kui tõusu'}`,
          ` and see a ${tilt > 0 ? 'rise as more likely than a fall' : 'fall as more likely than a rise'}`);
    }
    parts.push(`${text}.`);
  }
  return parts.length ? parts.join(' ') : t('Kokkuvõtte jaoks ei ole praegu piisavalt värskeid andmeid.', 'There is not enough fresh data for a summary right now.');
}

const TARGETS = [
  ['today', ['Täna', 'Today'], ['Lähim tähtaeg', 'Nearest deadline']],
  ['weekEnd', ['Nädala lõpp', 'End of week'], ['Nädala lõpule lähim tähtaeg', 'Nearest to end of week']],
  ['monthEnd', ['Kuu lõpp', 'End of month'], ['Kuu lõpule lähim tähtaeg', 'Nearest to end of month']],
];

/** Ootuste read: pealkiri vastab tegelikule tähtajale ja sama tähtaeg on ainult ühe korra. */
export function expectationRows(expectations) {
  const rows = [];
  for (const [key, ...names] of TARGETS) {
    const [exact, near] = names.map((n) => t(...n));
    const e = expectations?.[key] ?? null;
    const same = e?.resolvesAt && rows.find((r) => r.e?.resolvesAt === e.resolvesAt);
    const row = same || { names: [], fallback: e?.resolvesAt ? near : exact, e, missing: [] };
    if (!same) rows.push(row);
    if (e?.exact) row.names.push(row.names.length ? exact.toLowerCase() : exact);
    else if (e?.resolvesAt) row.missing.push(e.target);
  }
  return rows.map(({ names, fallback, e, missing }) => ({ label: names.join(t(' ja ', ' and ')) || fallback, e, missing }));
}
