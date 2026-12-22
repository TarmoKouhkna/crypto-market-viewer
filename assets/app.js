import * as f from '../lib/format.js';
import { SOURCES, sourceState } from '../lib/freshness.js';
import { summarySentence } from '../lib/summary.js';
import { zone } from '../lib/zscore.js';

const DATA_URL = 'data/latest.json';
const RELOAD_MS = 5 * 60000;

/** Elemendi loomine ainult tekstisõlmedega: API tekst ei jõua kunagi HTML-ina lehele. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  const { attrs, ...rest } = props;
  Object.assign(node, rest);
  for (const [k, v] of Object.entries(attrs ?? {})) node.setAttribute(k, v);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
}
const fill = (id, ...nodes) => document.getElementById(id).replaceChildren(...nodes.filter(Boolean));
const percentLeft = (node, value) => { node.style.left = `${value}%`; return node; };

function flag({ state, time }) {
  if (state === 'stale') return el('span', { className: 'flag' }, `Vananenud: seis ${f.dateTime(time)}`);
  if (state === 'failed') return el('span', { className: 'flag' }, `Viimane päring ebaõnnestus, seis ${f.dateTime(time)}`);
  return null;
}

function renderHeader(data, states, now) {
  fill('updated', `Andmed kogutud ${f.dateTime(data.generatedAt)} (${f.ago(data.generatedAt, now)})`);
  const names = (s) => Object.keys(SOURCES).filter((k) => states[k].state === s).map((k) => SOURCES[k].name).join(', ');
  const lines = [['stale', 'Vananenud andmed'], ['failed', 'Viimane päring ebaõnnestus, näitan eelmist väärtust'], ['missing', 'Andmed puuduvad']]
    .map(([s, label]) => names(s) && el('p', {}, el('strong', {}, `${label}: `), names(s))).filter(Boolean);
  const alert = document.getElementById('alert');
  alert.replaceChildren(...lines);
  alert.hidden = lines.length === 0;
}

function renderSummary(data, states, now) {
  const price = data.sources.price.data;
  const usable = (s) => s === 'ok' || s === 'failed';
  const sentence = summarySentence({
    price: usable(states.price.state) ? price : null,
    expectation: usable(states.markets.state) ? data.expectations?.weekEnd : null,
    now,
  });
  let change = null;
  if (price && price.change24h !== null) {
    const arrow = price.change24h > 0 ? '▲ ' : price.change24h < 0 ? '▼ ' : '';
    change = el('span', {}, `${arrow}${f.change(price.change24h)} ööpäevaga`);
  }
  fill('summary-body',
    price ? el('p', { className: 'price' }, el('strong', {}, f.usd(price.value)), change)
      : el('p', { className: 'price' }, el('span', {}, 'BTC hind puudub')),
    price && el('p', { className: 'muted' }, `${price.source}, ${f.ago(states.price.time, now)}`, flag(states.price)),
    el('p', { className: 'lead' }, sentence));
}

const TARGETS = [['today', 'Täna'], ['weekEnd', 'Nädala lõpp'], ['monthEnd', 'Kuu lõpp']];

/** Ühine hinnatelg kõigi ridade jaoks. */
function priceScale(values) {
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  const pad = Math.max((hi - lo) * 0.04, hi * 0.005);
  const [min, max] = [lo - pad, hi + pad];
  const step = [500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find((s) => (max - min) / s <= 5) ?? 100000;
  const ticks = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(t);
  const pos = (v) => ((v - min) / (max - min)) * 100;
  // Liiga serva lähedal olev silt ulatuks paneelist välja.
  return { pos, ticks: ticks.filter((t) => pos(t) > 6 && pos(t) < 94) };
}

function rangeText(e) {
  if (e.p10 === null && e.p90 === null) return 'puudub';
  return `${e.p10 === null ? 'alumine piir puudub' : f.usd(e.p10)} – ${e.p90 === null ? 'ülemine piir puudub' : f.usd(e.p90)}`;
}

function expectationRow(label, e, scale, spot, now) {
  const where = el('div', { className: 'where' }, el('h3', {}, label));
  if (!e?.resolvesAt) {
    where.append(el('p', { className: 'muted' }, 'Sobivat turgu ei ole.'));
    return el('div', { className: 'row' }, where);
  }
  where.append(el('p', { className: 'muted' }, f.dateTime(e.resolvesAt)));
  if (!e.exact) where.append(el('p', { className: 'muted' }, `Tähtaega ${f.plainDate(e.target)} turul ei ole, kasutan lähimat.`));
  if (Date.parse(e.resolvesAt) <= now) where.append(el('span', { className: 'flag' }, 'See tähtaeg on juba möödas'));
  const pair = (k, v) => el('div', {}, el('dt', {}, k), el('dd', {}, v));
  const figures = el('dl', { className: 'figures' },
    pair('Mediaan', f.usd(e.median)),
    pair('80% vahemik', rangeText(e)),
    pair('Tõus / langus', e.up === null ? 'puudub' : `▲ ${f.percent(e.up, 0)} / ▼ ${f.percent(1 - Math.round(e.up * 100) / 100, 0)}`));
  let chart = null;
  if (scale && e.median !== null) {
    chart = el('div', { className: 'range', attrs: { 'aria-hidden': 'true' } }, el('i', { className: 'base' }));
    if (e.p10 !== null && e.p90 !== null) {
      const bar = percentLeft(el('i', { className: 'bar' }), scale.pos(e.p10));
      bar.style.width = `${scale.pos(e.p90) - scale.pos(e.p10)}%`;
      chart.append(bar);
    }
    if (spot) chart.append(percentLeft(el('i', { className: 'spot' }), scale.pos(spot)));
    chart.append(percentLeft(el('i', { className: 'median' }), scale.pos(e.median)));
  }
  return el('div', { className: 'row' }, where, figures, chart);
}

function renderExpectations(data, states, now) {
  const exp = data.expectations;
  if (!exp || states.markets.state === 'missing') {
    fill('expectations-body', el('p', {}, 'Ennustusturgude andmed puuduvad.'));
    return;
  }
  const spot = data.sources.price.data?.value ?? null;
  const values = TARGETS.flatMap(([k]) => [exp[k]?.p10, exp[k]?.median, exp[k]?.p90]).concat(spot).filter((v) => typeof v === 'number');
  const scale = values.length > 1 ? priceScale(values) : null;
  const rows = TARGETS.map(([k, label]) => expectationRow(label, exp[k], scale, spot, now));
  const axis = scale && el('div', { className: 'row axis-row', attrs: { 'aria-hidden': 'true' } }, el('div', { className: 'where' }),
    el('div', { className: 'axis' }, ...scale.ticks.map((t) => percentLeft(el('span', {}, f.usd(t)), scale.pos(t)))));
  fill('expectations-body',
    flag(states.markets),
    el('div', { className: 'panel' }, ...rows, axis),
    spot && el('p', { className: 'key' }, el('span', {}, el('i', { attrs: { 'aria-hidden': 'true' } }), `Praegune hind ${f.usd(spot)}`)));
}

const FEAR_LABELS = {
  'Extreme Fear': 'äärmine hirm', Fear: 'hirm', Neutral: 'neutraalne', Greed: 'ahnus', 'Extreme Greed': 'äärmine ahnus',
};

function renderState(data, states) {
  const s = data.sources;
  const tile = (title, ...body) => el('div', { className: 'panel' }, el('h3', {}, title), ...body);
  const none = () => el('p', {}, 'Andmed puuduvad.');

  const fg = s.fearGreed.data;
  let fear = [none()];
  if (fg) {
    const bar = el('i');
    bar.style.width = `${fg.value}%`;
    const label = FEAR_LABELS[fg.label];
    fear = [
      el('p', { className: 'big' }, String(fg.value), el('small', {}, ` / 100${label ? `, ${label}` : ''}`)),
      el('div', { className: 'meter', attrs: { 'aria-hidden': 'true' } }, bar),
      el('p', { className: 'muted' }, '0 on äärmine hirm, 100 äärmine ahnus. Allikas: ',
        el('a', { href: 'https://alternative.me/crypto/fear-and-greed-index/' }, 'alternative.me'), `, ${f.date(fg.observedAt)}`),
      flag(states.fearGreed)];
  }

  const cap = s.marketCap.data;
  const realized = s.realizedCap.data;
  const capital = [
    ...(cap ? [el('p', { className: 'big' }, f.usdBillions(cap.value)),
      el('p', { className: 'muted' }, `Allikas: CoinGecko, ${f.dateTime(cap.observedAt)}`), flag(states.marketCap)] : [none()]),
    realized && el('p', {}, `Realiseeritud väärtus: ${f.usdBillions(realized.value)}`),
    realized && el('p', { className: 'muted' }, `Müntide väärtus nende viimase liikumise hinnas. Allikas: BGeometrics, ${f.plainDate(realized.observedAt)}`),
    realized && flag(states.realizedCap)];

  const z = s.zScore.data;
  const score = [el('h3', {}, 'MVRV Z-Score')];
  if (z) {
    const alt = `MVRV Z-Score ${f.plainDate(z.from)} kuni ${f.plainDate(z.observedAt)}: madalaim ${f.decimal(z.min)}, kõrgeim ${f.decimal(z.max)}, viimane ${f.decimal(z.value)}.`;
    score.push(
      el('p', { className: 'big' }, f.decimal(z.value), el('small', {}, `, ${zone(z.value)}`)),
      el('p', { className: 'muted' }, `Seis ${f.plainDate(z.observedAt)}. Allikas: BGeometrics, tasuta andmed on seitse päeva hilinenud.`),
      flag(states.zScore),
      el('picture', {},
        el('source', { attrs: { srcset: 'data/charts/zscore-340.svg', media: '(max-width: 32rem)' } }),
        el('img', { alt, width: 720, height: 240, src: 'data/charts/zscore-720.svg' })),
      el('p', {}, `Viimase nelja aasta madalaim näit on ${f.decimal(z.min)} ja kõrgeim ${f.decimal(z.max)}. ${s.mvrv.data ? `MVRV suhe oli ${f.plainDate(s.mvrv.data.observedAt)} ${f.decimal(s.mvrv.data.value)}.` : 'MVRV suhe puudub.'}`),
      el('p', {}, 'Z-Score võrdleb turuväärtust realiseeritud väärtusega. See kirjeldab kuid ja aastaid, mitte päevi, ega mõjuta selle lehe tõenäosusi. Piirid 0 ja 7 on levinud kokkulepe, mitte reegel.'));
  } else score.push(none());

  fill('state-body',
    el('div', { className: 'tiles' }, tile('Hirmu ja ahnuse indeks', ...fear), tile('Turuväärtus', ...capital)),
    el('div', { className: 'panel zscore' }, ...score));
}

let current = null;
async function load() {
  let error = false;
  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    current = await res.json();
  } catch {
    error = true;
  }
  if (!current) {
    const alert = document.getElementById('alert');
    alert.replaceChildren(el('p', {}, 'Andmeid ei õnnestunud laadida. Proovi lehte mõne minuti pärast uuesti avada.'));
    alert.hidden = false;
    fill('updated', 'Andmete aeg puudub');
    for (const id of ['summary-body', 'expectations-body', 'state-body']) fill(id, el('p', { className: 'muted' }, 'Andmed puuduvad.'));
    return;
  }
  const now = new Date();
  const states = Object.fromEntries(Object.keys(SOURCES).map((k) => [k, sourceState(k, current.sources[k], now)]));
  renderHeader(current, states, now);
  if (error) document.getElementById('updated').append('. Uuendamine ebaõnnestus.');
  renderSummary(current, states, now);
  renderExpectations(current, states, now);
  renderState(current, states);
}

load();
setInterval(load, RELOAD_MS);
