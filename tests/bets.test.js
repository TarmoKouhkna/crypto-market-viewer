import test from 'node:test';
import assert from 'node:assert/strict';
import { betRows, filterRows, sortRows, positiveCounts, betVerdict, closestNote, modelNote, touchGroups, outcomeText } from '../lib/bets.js';
import { parseEvent } from '../lib/polymarket.js';
import { fixture, near, NOW } from './helpers.js';

const plain = (s) => s.replace(/[\u00a0\u202f]/g, ' ');
const load = (...names) => names.flatMap((n) => parseEvent(fixture(`polymarket-${n}`)[0], NOW).markets).map((m) => ({ ...m, model: 0.5 }));
const ALL = load('above-2026-12-25', 'range-2026-12-25', 'touch-week-2026-12-21', 'touch-month-2026-12');

test('read päris andmetest: "jah" ja "ei" pool', () => {
  const rows = betRows(ALL, NOW);
  assert.equal(rows.length, ALL.length * 2);
  const [yes, no] = rows.filter((r) => r.type === 'close' && r.market.strike === 44000);
  // Raamat: ostuhind 0,63 ja müügihind 0,65.
  near(assert, yes.probability, 0.64, 1e-9);
  assert.equal(yes.ask, 0.65);
  assert.equal(no.ask, 0.37);
  near(assert, yes.returnMarket, 0.64 / 0.65 - 1 - 0.01 * 0.35, 1e-9);
  near(assert, no.returnModel, 0.5 / 0.37 - 1 - 0.01 * 0.63, 1e-9);
  near(assert, yes.win, 100 / 0.65 - 100 - yes.fee, 1e-9);
  near(assert, yes.loss, 100 + yes.fee, 1e-9);
});

test('turu enda tõenäosusega ei ole ükski rida positiivne', () => {
  const c = positiveCounts(betRows(ALL, NOW));
  assert.ok(c.total > 100 && c.market === 0 && c.model > 0);
});

test('puuduv hind või mudel annab puuduva tulu, mitte nulli', () => {
  const m = { ...ALL[0], model: null, quote: { bid: 0.2, ask: null, probability: null, spread: null, liquid: false } };
  const [yes, no] = betRows([m], NOW);
  assert.deepEqual([yes.ask, yes.win, yes.loss, yes.fee, yes.returnMarket, yes.returnModel], Array(6).fill(null));
  assert.equal(no.ask, 0.8);
  assert.equal(no.returnMarket, null);
  assert.ok(no.loss > 100);
  assert.deepEqual(positiveCounts([yes, no]), { total: 0, closest: null, market: 0, model: 0, modelTotal: 0 });
});

test('möödunud tähtaeg jääb välja', () => {
  assert.ok(betRows(ALL, new Date('2026-12-26T00:00:00Z')).every((r) => r.type === 'touch'));
});

test('filtrid ja järjestus', () => {
  const rows = betRows(ALL, NOW);
  assert.ok(filterRows(rows, { type: 'touch' }).every((r) => r.type === 'touch' && r.liquid));
  assert.ok(filterRows(rows, { deadline: '2026-12-25T17:00:00.000Z' }).every((r) => r.type !== 'touch'));
  assert.ok(filterRows(rows, { liquidOnly: false }).length > filterRows(rows).length);
  for (const dir of ['asc', 'desc']) {
    const v = sortRows(rows, 'probability', dir).map((r) => r.probability);
    const known = v.filter((x) => x !== null);
    assert.ok(known.length < v.length && v.slice(known.length).every((x) => x === null));
    assert.ok(known.every((x, i) => i === 0 || (dir === 'asc' ? known[i - 1] <= x : known[i - 1] >= x)));
  }
});

test('puudutustasemed on tähtaja ja suuna kaupa, ilma sulgemisteta', () => {
  const g = touchGroups(betRows(ALL, NOW));
  assert.deepEqual(g.map((x) => x.resolvesAt), ['2027-01-01T05:00:00.000Z']); // nädala turg on ainult võrdluses
  const sorted = (a, sign) => a.every((r, i) => !i || sign * (r.market.strike - a[i - 1].market.strike) >= 0);
  assert.ok(g[0].up.length > 3 && sorted(g[0].up, 1) && g[0].down.length > 3 && sorted(g[0].down, -1));
  assert.equal(g[0].up.find((r) => r.market.strike === 47500).market.reissued, true);
  assert.equal(g[0].down.find((r) => r.market.strike === 40000).market.reissued, false);
});

test('tulemuse sõnastus eristab turutüüpe', () => {
  const say = (m, side) => plain(outcomeText(m, side));
  assert.equal(say({ type: 'close', strike: 44000 }, 'yes'), 'Üle 44 000 $');
  assert.equal(say({ type: 'touch', strike: 44000, direction: 'down' }, 'no'), 'Ei lange tasemeni 44 000 $');
  assert.equal(say({ type: 'range', low: null, high: 36000 }, 'yes'), 'Alla 36 000 $');
  assert.equal(say({ type: 'range', low: 42000, high: 44000 }, 'no'), 'Väljaspool vahemikku 42 000 $ – 44 000 $');
});

test('vastus: vananenud või puuduvatest andmetest otsust ei tehta', () => {
  const c = { total: 258, market: 0, model: 108, modelTotal: 258 };
  assert.equal(betVerdict(c, 'ok'), 'Turu hindade järgi ei tasu praegu ära ükski panus, kui tasud maha arvata.');
  assert.equal(betVerdict(c, 'failed'), betVerdict(c, 'ok')); // eelmine väärtus on veel värske
  assert.match(betVerdict(c, 'stale'), /Praegu ei saa öelda.*vananenud/);
  assert.match(betVerdict(c, 'missing'), /Praegu ei saa öelda.*puuduvad/);
  assert.match(betVerdict({ ...c, total: 0 }, 'ok'), /Praegu ei saa öelda/);
  assert.match(betVerdict({ ...c, market: 3 }, 'ok'), /3 panusel 258-st.*eelist see ei tõesta/);
});

test('põhjendus näitab nullile lähimat tulu ainult siis, kui ükski ei tasu', () => {
  assert.match(plain(closestNote({ total: 9, market: 0, closest: -0.0012 })), /on \u22120,1%\.$/);
  assert.match(closestNote({ total: 9, market: 0, closest: -0.0001 }), /peaaegu null/);
  assert.equal(closestNote({ total: 9, market: 1, closest: 0.02 }), null);
  assert.equal(closestNote({ total: 0, market: 0, closest: null }), null);
});

test('mudeli positiivne tulu ei muuda vastust enne, kui logi on piisav', () => {
  const c = { total: 258, market: 0, model: 108, modelTotal: 258 };
  assert.match(modelNote(c, false), /108 panusel 258-st.*Vastust see ei muuda/);
  assert.match(modelNote(c, true), /Eelist see ei tõesta/);
  assert.match(modelNote({ ...c, model: 0 }, false), /^Ka katselise mudeli/);
  assert.match(modelNote({ ...c, modelTotal: 0 }, false), /ei saa tulu praegu arvutada/);
});
