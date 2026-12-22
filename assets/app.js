import * as f from '../lib/format.js';
import { SOURCES, sourceState } from '../lib/freshness.js';
import { summarySentence, expectationRows } from '../lib/summary.js';
import { landscape, SPLIT } from '../lib/landscape.js';
import { zone, LOW, HIGH } from '../lib/zscore.js';
import { betRows, filterRows, sortRows, positiveCounts, betVerdict, betHeadline, closestNote, modelNote, touchGroups, TYPE_NAMES } from '../lib/bets.js';

const DATA_URL = 'data/latest.json';
const RELOAD_MS = 5 * 60000;

/** Elemendi loomine ainult tekstisõlmedega: API tekst ei jõua kunagi HTML-ina lehele. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  const { attrs, ...rest } = props;
  Object.assign(node, rest);
  for (const [k, v] of Object.entries(attrs ?? {})) node.setAttribute(k, v);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const fill = (id, ...nodes) => document.getElementById(id).replaceChildren(...nodes.filter(Boolean));
// Värv ainult lisab märgile: suund on alati ka tekstis.
const signed = (value) => { const text = f.change(value); return el('span', { className: f.tone(text) }, text); };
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

const usableState = ({ state }) => state === 'ok' || state === 'failed';

function renderSummary(data, states, rows, now) {
  const price = data.sources.price.data;
  const sentence = summarySentence({
    price: usableState(states.price) ? price : null,
    expectation: usableState(states.markets) ? data.expectations?.weekEnd : null,
    now,
  });
  let change = null;
  if (price && price.change24h !== null) {
    const text = f.change(price.change24h);
    const tone = f.tone(text);
    change = el('span', {}, el('span', { className: tone }, `${{ up: '▲ ', down: '▼ ' }[tone] ?? ''}${text}`), ' ööpäevaga');
  }
  const counts = positiveCounts(rows);
  const none = usableState(states.markets) && counts.total > 0 && counts.market === 0;
  fill('summary-body',
    el('div', { className: 'answer' },
      el('p', { className: 'verdict' }, betHeadline(counts, states.markets.state)),
      el('p', { className: 'lead' }, none ? `Nii on see turu hindade järgi ja pärast tasusid. ${closestNote(counts)}` : betVerdict(counts, states.markets.state),
        ' ', el('a', { href: '#bets' }, 'Vaata panuste võrdlust'))),
    el('div', { className: 'now' },
      price ? el('p', { className: 'price' }, el('strong', {}, f.usd(price.value)), change)
        : el('p', { className: 'price' }, el('span', {}, 'BTC hind puudub')),
      price && el('p', { className: 'muted' }, `${price.source}, ${f.ago(states.price.time, now)}`, flag(states.price))),
    el('p', {}, sentence));
}

function svg(tag, attrs, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children.filter(Boolean));
  return node;
}

/** Maastik: möödunud hinnad mäeharjana, praegune hetk päikese või kuuna, turu ootus lehvikuna. */
function renderLand(data, states, now) {
  const price = data.sources.price.data;
  if (!price) { fill('land'); return; }
  const rows = usableState(states.markets) ? expectationRows(data.expectations) : [];
  const { spot, ridge, fan } = landscape({ price, time: states.price.time, rows, now });
  const at = (node, top) => { node.style.top = `${top}%`; return node; };
  const orb = percentLeft(at(el('i', { className: 'orb' }), spot), SPLIT);
  const text = [
    ridge ? `Hind oli ${ridge.days} päeva tagasi ${f.usd(ridge.first)} ja on nüüd ${f.usd(price.value)}; vahepeal ${f.usd(ridge.low)} kuni ${f.usd(ridge.high)}.` : 'Möödunud päevade hinnad puuduvad.',
    fan ? `Turg ootab ajaks ${f.dateTime(fan.last.resolvesAt)} hinda vahemikus ${f.usd(fan.last.p10)} kuni ${f.usd(fan.last.p90)} umbes 80% tõenäosusega.` : 'Turu ootus puudub.'];
  fill('land', el('div', { className: 'scene', attrs: { role: 'img', 'aria-label': text.join(' ') } },
    svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
      fan && svg('polygon', { class: 'fan', points: fan.points }),
      ridge && svg('polygon', { class: 'ridge', points: ridge.points }),
      fan && svg('polyline', { class: 'median', points: fan.median })),
    orb,
    fan && at(el('span', { className: 'tag high' }, f.usd(fan.last.p90)), fan.high),
    fan && at(el('span', { className: 'tag low' }, f.usd(fan.last.p10)), fan.low),
    el('span', { className: ridge ? 'past' : 'past none' }, ridge ? `${ridge.days} päeva: ` : '30 päeva hinnad puuduvad', ridge && el('span', {}, `${f.usd(ridge.low)} – ${f.usd(ridge.high)}`)),
    el('span', { className: 'next' }, ...(fan ? [el('span', { className: 'wide' }, 'Turu ootus '), `${fan.days} ${fan.days === 1 ? 'päev' : 'päeva'} ette`, el('span', { className: 'wide' }, ', 80% vahemik')] : ['Turu ootus puudub']))));
}

function rangeText(e) {
  if (e.p10 === null && e.p90 === null) return 'puudub';
  return `${e.p10 === null ? 'alumine piir puudub' : f.usd(e.p10)} – ${e.p90 === null ? 'ülemine piir puudub' : f.usd(e.p90)}`;
}

function expectationColumn({ label, e, missing }, now) {
  const box = el('div', {}, el('h3', {}, label));
  if (!e?.resolvesAt) {
    box.append(el('p', { className: 'muted' }, 'Sobivat turgu ei ole.'));
    return box;
  }
  box.append(el('p', { className: 'muted' }, f.dateTime(e.resolvesAt)),
    el('p', { className: 'big' }, e.median === null ? 'Mediaan puudub' : f.usd(e.median)),
    el('p', {}, `80% vahemik: ${rangeText(e)}`),
    e.up === null ? el('p', {}, 'Tõus ja langus: puudub') : el('p', { className: 'balance' },
      el('span', { className: 'up' }, `▲ ${f.percent(e.up, 0)} tõus`), ' ',
      el('span', { className: 'down' }, `▼ ${f.percent(1 - Math.round(e.up * 100) / 100, 0)} langus`)));
  for (const date of missing) box.append(el('p', { className: 'muted' }, `Tähtaega ${f.plainDate(date)} turul ei ole, kasutan lähimat.`));
  if (Date.parse(e.resolvesAt) <= now) box.append(el('span', { className: 'flag' }, 'See tähtaeg on juba möödas'));
  return box;
}

function renderExpectations(data, states, now) {
  const exp = data.expectations;
  if (!exp || states.markets.state === 'missing') {
    fill('expectations-body', el('p', {}, 'Ennustusturgude andmed puuduvad.'));
    return;
  }
  const spot = data.sources.price.data?.value ?? null;
  fill('expectations-body',
    flag(states.markets),
    el('div', { className: 'days' }, ...expectationRows(exp).map((t) => expectationColumn(t, now))),
    spot && el('p', { className: 'muted' }, `Tõus ja langus on võrreldud hinnaga ${f.usd(spot)}.`));
}

const FEAR_LABELS = {
  'Extreme Fear': 'äärmine hirm', Fear: 'hirm', Neutral: 'neutraalne', Greed: 'ahnus', 'Extreme Greed': 'äärmine ahnus',
};

function renderState(data, states) {
  const s = data.sources;
  const tile = (title, ...body) => el('div', {}, el('h3', {}, title), ...body);
  // Näit on märk skaalal; kriipsud on tsoonide piirid.
  const scale = (value, ...limits) => el('div', { className: 'scale', attrs: { 'aria-hidden': 'true' } },
    ...limits.map((v) => percentLeft(el('b'), v)), percentLeft(el('i'), Math.min(100, Math.max(0, value))));
  const none = () => el('p', {}, 'Andmed puuduvad.');

  const fg = s.fearGreed.data;
  let fear = [none()];
  if (fg) {
    const label = FEAR_LABELS[fg.label];
    fear = [
      el('p', { className: 'big' }, String(fg.value), el('small', {}, ` / 100${label ? `, ${label}` : ''}`)),
      scale(fg.value),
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
  let score = [none()];
  let chart = null;
  if (z) {
    const place = (v) => ((v - LOW + 1) / (HIGH - LOW + 2)) * 100;
    score = [
      el('p', { className: 'big' }, f.decimal(z.value), el('small', {}, `, ${zone(z.value)}`)),
      scale(place(z.value), place(LOW), place(HIGH)),
      el('p', { className: 'muted' }, `Seis ${f.plainDate(z.observedAt)}. Allikas: BGeometrics, tasuta andmed on seitse päeva hilinenud.`),
      flag(states.zScore)];
    const picture = el('div', { className: 'zchart', attrs: { role: 'img', 'aria-label': `MVRV Z-Score ${f.plainDate(z.from)} kuni ${f.plainDate(z.observedAt)}: madalaim ${f.decimal(z.min)}, kõrgeim ${f.decimal(z.max)}, viimane ${f.decimal(z.value)}.` } });
    loadChart(z.observedAt).then((node) => node && picture.replaceChildren(node.cloneNode(true)));
    chart = el('div', { className: 'zscore' }, picture, el('div', {},
      el('h3', {}, 'Z-Score nelja aasta jooksul'),
      el('p', {}, `Madalaim näit on ${f.decimal(z.min)} ja kõrgeim ${f.decimal(z.max)}. ${s.mvrv.data ? `MVRV suhe oli ${f.plainDate(s.mvrv.data.observedAt)} ${f.decimal(s.mvrv.data.value)}.` : 'MVRV suhe puudub.'}`),
      el('p', {}, 'Z-Score võrdleb turuväärtust realiseeritud väärtusega. See kirjeldab kuid ja aastaid, mitte päevi, ega mõjuta selle lehe tõenäosusi. Piirid 0 ja 7 on levinud kokkulepe, mitte reegel.')));
  }

  fill('state-body',
    el('div', { className: 'tiles' }, tile('Hirmu ja ahnuse indeks', ...fear), tile('Turuväärtus', ...capital), tile('MVRV Z-Score', ...score)),
    chart);
}

// Graafik pannakse lehe sisse, sest <img> ei tea lugeja valitud režiimi. Värvid tulevad lehe stiilist.
const charts = new Map();
function loadChart(version) {
  if (!charts.has(version)) {
    charts.set(version, fetch(`data/charts/zscore-${matchMedia('(max-width: 32rem)').matches ? 340 : 720}.svg`, { cache: 'no-cache' })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((text) => {
        const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
        if (root.localName !== 'svg') throw new Error('Graafik on vigane');
        root.querySelectorAll('style, script').forEach((n) => n.remove());
        return document.importNode(root, true);
      })
      .catch(() => { charts.delete(version); return null; }));
  }
  return charts.get(version);
}

const reissuedNote = (m) => m.reissued && `loeb hinda alates ${f.date(m.windowStart)}`;
const MIN_TOUCH = 0.01;

const NEAREST = 3;
const touchOpen = new Map(); // lugeja enda valik jääb andmete uuendamisel alles

function touchList(direction, title, id, rows) {
  const shown = rows.filter((r) => (r.probability ?? r.ask ?? 1) >= MIN_TOUCH);
  const hidden = rows.length - shown.length;
  const list = (part) => el('ul', { className: 'levels' }, ...part.map((r) => {
      const bar = el('i');
      bar.style.width = `${(r.probability ?? 0) * 100}%`;
      return el('li', {},
        el('span', { className: 'level' }, f.usd(r.market.strike)),
        el('span', { className: 'meter', attrs: { 'aria-hidden': 'true' } }, bar),
        el('strong', {}, f.percent(r.probability)),
        el('span', { className: 'muted detail' },
          `kaotus ${f.usdCents(r.loss)}, tulu `, signed(r.returnMarket),
          r.liquid ? null : '; vähe likviidne', reissuedNote(r.market) ? `; ${reissuedNote(r.market)}` : null));
  }));
  const rest = shown.slice(NEAREST);
  const unlikely = hidden > 0 && shown.length > 0 && el('p', { className: 'muted' }, `Lisaks ${hidden} ${hidden === 1 ? 'tase' : 'taset'} tõenäosusega alla 1%.`);
  let more = unlikely;
  if (rest.length) {
    const summary = el('summary', {}, `Veel ${rest.length} ${rest.length === 1 ? 'kaugem tase' : 'kaugemat taset'}`);
    more = el('details', { className: 'terms', open: touchOpen.get(id) ?? !narrow.matches }, summary, list(rest), unlikely);
    summary.dataset.focus = `touch ${id}`;
    summary.addEventListener('click', () => touchOpen.set(id, !more.open));
  }
  return el('div', {},
    el('h4', {}, el('span', { className: direction }, direction === 'up' ? '▲' : '▼'), ` ${title}`),
    shown.length ? list(shown.slice(0, NEAREST)) : el('p', { className: 'muted' }, 'Selles suunas ei ole ühtegi taset, mille tõenäosus on vähemalt 1%.'),
    more);
}

function renderTouch(rows, states) {
  const groups = touchGroups(rows);
  fill('touch-body', flag(states.markets), ...(groups.length ? groups.map((g) => el('div', { className: 'touch' },
    el('h3', {}, `Tähtaeg ${f.dateTime(g.resolvesAt)}`),
    el('div', { className: 'pair' }, touchList('up', 'Tõuseb tasemele', `${g.resolvesAt} up`, g.up), touchList('down', 'Langeb tasemele', `${g.resolvesAt} down`, g.down))))
    : [el('p', {}, 'Puudutusturgude andmed puuduvad.')]));
}

const COLUMNS = [
  ['resolvesAt', 'Tähtaeg', (r) => [f.dateTime(r.resolvesAt)]],
  ['outcome', 'Tulemus', (r) => [r.outcome, el('small', {}, TYPE_NAMES[r.type], reissuedNote(r.market) ? `, ${reissuedNote(r.market)}` : null)]],
  ['probability', 'Tõenäosus', (r) => [f.percent(r.probability)]],
  ['ask', 'Ostuhind', (r) => [f.price(r.ask)]],
  ['win', 'Võit', (r) => [f.usdCents(r.win)]],
  ['loss', 'Kaotus', (r) => [f.usdCents(r.loss)]],
  ['fee', 'Tasud', (r) => [f.usdCents(r.fee)]],
  ['returnMarket', 'Oodatav tulu (turg)', (r) => [signed(r.returnMarket)]],
  // Mudeli tulu jääb neutraalseks: roheline jätaks tõestamata arvust liiga hea mulje.
  ['returnModel', 'Oodatav tulu (mudel, katseline)', (r) => [f.change(r.returnModel)]],
  ['liquidity', 'Likviidsus', (r) => [f.usd(r.liquidity), r.liquid ? null : el('small', {}, 'vähe likviidne')]],
];
const TEXT_COLUMNS = new Set(['resolvesAt', 'outcome']);
// Kitsal ekraanil on rida kaart: need väljad on kohe näha, ülejäänud nupu taga.
const CARD_COLUMNS = new Set(['resolvesAt', 'outcome', 'probability', 'loss', 'returnMarket']);
const narrow = matchMedia('(max-width: 63.99rem)');
const pageSize = () => (narrow.matches ? 10 : 25);
const view = { rows: [], log: null, key: 'returnMarket', direction: 'desc', limit: pageSize(), open: new Set() };
const $ = (id) => document.getElementById(id);

function setSort(key, direction) {
  Object.assign(view, { key, direction, limit: pageSize() });
  const value = `${key}:${direction}`;
  $('f-sort').value = [...$('f-sort').options].some((o) => o.value === value) ? value : 'custom';
  keepFocus(renderTable);
}

function moreButton(r) {
  const button = el('button', { type: 'button', onclick: () => {
    const open = !view.open.has(r.key);
    if (open) view.open.add(r.key); else view.open.delete(r.key);
    button.closest('tr').classList.toggle('open', open);
    label(open);
  } });
  const label = (open) => {
    button.textContent = open ? 'Vähem' : 'Rohkem';
    button.setAttribute('aria-expanded', open);
    button.setAttribute('aria-label', `${button.textContent}: ${r.outcome}`);
  };
  label(view.open.has(r.key));
  button.dataset.focus = `row ${r.key}`;
  return button;
}

/** Ümber joonistatud osas jääb klaviatuuri fookus samale elemendile. */
function keepFocus(render) {
  const key = document.activeElement?.dataset?.focus;
  render();
  if (key) document.querySelector(`[data-focus="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
}

function renderTable() {
  const filtered = filterRows(view.rows, { deadline: $('f-deadline').value, type: $('f-type').value, liquidOnly: $('f-liquid').checked });
  const rows = sortRows(filtered, view.key, view.direction).slice(0, view.limit);
  $('bets-count').textContent = filtered.length ? `Näitan ${rows.length} rida ${filtered.length}-st.` : 'Nende filtritega ridu ei ole.';
  $('bets-more').hidden = rows.length >= filtered.length;
  // Kui turge üldse ei ole, ei ole põhjus filtrites.
  $('filters').hidden = view.rows.length === 0;
  if (view.rows.length === 0) $('bets-count').textContent = view.missing ? 'Ennustusturgude andmed puuduvad.' : 'Praegu ei ole ühtegi avatud turgu.';
  fill('bets-caution', view.key === 'returnModel' && rows.length > 0 && el('div', { className: 'notes' },
    el('p', {}, el('strong', {}, 'See järjestus on katselise mudeli järgi ega näita, mis tasub.'),
      ' Kõige suuremad arvud tulevad enamasti väikese tõenäosusega tulemustest, kus mudel ja turg kõige rohkem erinevad.'),
    view.log && el('p', {}, logStatus(view.log))));
  // Kitsal ekraanil näidatakse ridu kaartidena; rollid hoiavad tabeli tähenduse alles.
  const head = el('tr', { attrs: { role: 'row' } }, ...COLUMNS.map(([key, label]) => {
    const active = view.key === key;
    const button = el('button', { type: 'button', onclick: () => setSort(key, active ? (view.direction === 'asc' ? 'desc' : 'asc') : TEXT_COLUMNS.has(key) ? 'asc' : 'desc') },
      label, el('span', { attrs: { 'aria-hidden': 'true' } }, active ? (view.direction === 'asc' ? ' ↑' : ' ↓') : ''));
    button.dataset.focus = `sort ${key}`;
    return el('th', { className: TEXT_COLUMNS.has(key) ? '' : 'num', attrs: { role: 'columnheader', scope: 'col', 'aria-sort': active ? (view.direction === 'asc' ? 'ascending' : 'descending') : 'none' } }, button);
  }), el('td', { className: 'more' }));
  // Järjestuse veerg on kaardil alati nähtav, muidu ei oleks järjekord arusaadav.
  const extra = (key) => (CARD_COLUMNS.has(key) || key === view.key ? '' : ' extra');
  const body = rows.map((r) => el('tr', { className: view.open.has(r.key) ? 'open' : '', attrs: { role: 'row' } }, ...COLUMNS.map(([key, label, cell]) => {
    const td = el('td', { className: (TEXT_COLUMNS.has(key) ? key : 'num') + extra(key), attrs: { role: 'cell' } }, el('span', {}, ...cell(r).filter(Boolean)));
    td.dataset.label = label;
    return td;
  }), el('td', { className: 'more', attrs: { role: 'cell' } }, moreButton(r))));
  fill('bets-body', rows.length > 0 && el('table', { attrs: { role: 'table', 'aria-labelledby': 'h-bets' } },
    el('thead', { attrs: { role: 'rowgroup' } }, head), el('tbody', { attrs: { role: 'rowgroup' } }, ...body)));
}

function renderBets(data, states, rows) {
  view.rows = rows;
  view.log = data.log;
  view.missing = states.markets.state === 'missing';
  const chosen = $('f-deadline').value;
  const deadlines = [...new Set(rows.map((r) => r.resolvesAt))].sort();
  $('f-deadline').replaceChildren(el('option', { value: '' }, 'Kõik'), ...deadlines.map((d) => el('option', { value: d }, f.dateTime(d))));
  $('f-deadline').value = deadlines.includes(chosen) ? chosen : '';

  const n = positiveCounts(rows);
  const usable = usableState(states.markets);
  const notes = [el('p', {}, el('strong', {}, betVerdict(n, states.markets.state)), usable && n.total > 0 && ` Kontrollitud on ${n.total} likviidset panust. ${closestNote(n) ?? ''}`)];
  if (usable && n.total > 0) {
    notes.push(n.market === 0 && el('p', {}, 'Nii on see peaaegu alati: ostuhind on turu enda hinnangust veidi kõrgem ja lisandub tasu. Turu hinnad üksi ei saa seega eelist näidata.'),
      el('p', {}, modelNote(n, enoughLog(data.log))));
  }
  if (data.log) notes.push(el('p', {}, logStatus(data.log), ' ', el('a', { href: '#log' }, 'Vaata logi')));
  fill('bets-notes', flag(states.markets), el('div', { className: 'notes' }, ...notes));
  keepFocus(renderTable);
}

const enoughLog = (log) => Boolean(log) && !tooFew(log.types.close, log) && !tooFew(log.types.touch, log);
const logStatus = (log) => `Täpsuse logi: ${log.forecasts} prognoosi, neist tulemusega ${log.resolved}.${enoughLog(log) ? '' : ' Andmeid on järelduste tegemiseks liiga vähe.'}`;
const tooFew = (t, log) => t.deadlines < log.minDeadlines;
const th = (text, scope, className = '') => el('th', { className, attrs: { scope } }, text);
const rowCount = (n) => (n === 1 ? '1 rida' : `${n} rida`);

function calibrationTable(name, t) {
  const cell = (c) => el('td', { className: 'num' }, c.n ? f.percent(c.actual, 0) : '–', c.n > 0 && el('small', {}, rowCount(c.n)));
  const bins = t.calibration.market.map((m, i) => ({ i, m, model: t.calibration.model[i] })).filter((b) => b.m.n || b.model.n);
  return el('table', { className: 'plain' },
    el('caption', {}, `${name}: kui tihti prognoosid täitusid`),
    el('thead', {}, el('tr', {}, th('Prognoos', 'col'), th('Turg', 'col', 'num'), th('Mudel', 'col', 'num'))),
    el('tbody', {}, ...bins.map((b) => el('tr', {}, th(`${b.i * 10}–${b.i * 10 + 10}%`, 'row'), cell(b.m), cell(b.model)))));
}

function renderLog(log) {
  if (!log?.types || log.forecasts === 0) {
    fill('log-body', el('p', {}, 'Logis ei ole veel ühtegi prognoosi.'));
    return;
  }
  const status = el('p', {}, `Alates ${f.plainDate(log.since)} on kirjas ${log.forecasts} prognoosi ${log.days === 1 ? 'ühelt päevalt' : `${log.days} päevalt`}. `,
    `Tulemus on teada ${rowCount(log.resolved).replace('rida', 'real')}, ootel on ${log.waiting}.`,
    log.voided > 0 && ` Tühistatud turge jäi välja: ${log.voided}.`);
  if (log.resolved === 0) {
    fill('log-body', status, el('p', {}, el('strong', {}, 'Andmeid on järelduste tegemiseks liiga vähe.'),
      log.nextDeadline && ` Järgmine tähtaeg on ${f.dateTime(log.nextDeadline)}, tulemused lisanduvad pärast seda.`));
    return;
  }
  const types = [['close', 'Sulgemine'], ['touch', 'Puudutus']].map(([key, name]) => [name, log.types[key]]);
  const few = types.filter(([, t]) => tooFew(t, log));
  fill('log-body', status,
    few.length > 0 && el('p', {}, el('strong', {}, 'Andmeid on järelduste tegemiseks liiga vähe'),
      ` (${few.map(([name, t]) => `${name.toLowerCase()}: ${t.deadlines} tähtaega ${log.minDeadlines}-st`).join('; ')}).`),
    el('table', { className: 'plain' },
      el('caption', {}, 'Brieri skoor: väiksem on täpsem'),
      el('thead', {}, el('tr', {}, th('Turu tüüp', 'col'), th('Turg', 'col', 'num'), th('Mudel', 'col', 'num'))),
      el('tbody', {}, ...types.map(([name, t]) => el('tr', {},
        el('th', { attrs: { scope: 'row' } }, name, el('small', {}, `${rowCount(t.resolved)}, tähtaegu ${t.deadlines}`)),
        el('td', { className: 'num' }, f.score(t.brier.market)),
        el('td', { className: 'num' }, f.score(t.brier.model)))))),
    el('div', { className: 'pair' }, ...types.filter(([, t]) => t.resolved > 0).map(([name, t]) => calibrationTable(name, t))));
}

for (const id of ['f-deadline', 'f-type', 'f-liquid']) $(id).addEventListener('change', () => { view.limit = pageSize(); renderTable(); });
$('f-sort').addEventListener('change', (e) => { if (e.target.value !== 'custom') setSort(...e.target.value.split(':')); });
$('bets-more').addEventListener('click', () => {
  const shown = view.limit;
  view.limit += pageSize();
  renderTable();
  if (!$('bets-more').hidden) return;
  // Nupp kadus: fookus läheb esimesele uuele reale, mitte lehe algusesse.
  const row = document.querySelectorAll('#bets tbody tr')[shown];
  if (row) { row.tabIndex = -1; row.focus(); }
});
$('filters').addEventListener('submit', (e) => e.preventDefault());

// Brauser võib lehe uuesti avamisel vana valiku taastada.
$('f-sort').value = `${view.key}:${view.direction}`;

// Ilma skriptita on metoodika lahti; kitsal ekraanil alustab see kinni.
if (narrow.matches) for (const d of document.querySelectorAll('.topic')) d.open = false;

let current = null;
const reveal = () => document.querySelector('main').classList.remove('loading');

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
    for (const id of ['summary-body', 'expectations-body', 'state-body', 'touch-body', 'bets-body', 'log-body']) fill(id, el('p', { className: 'muted' }, 'Andmed puuduvad.'));
    reveal();
    return;
  }
  const now = new Date();
  const states = Object.fromEntries(Object.keys(SOURCES).map((k) => [k, sourceState(k, current.sources[k], now)]));
  renderHeader(current, states, now);
  if (error) document.getElementById('updated').append('. Uuendamine ebaõnnestus.');
  const rows = betRows(current.sources.markets.data?.markets ?? [], now);
  renderSummary(current, states, rows, now);
  renderLand(current, states, now);
  renderExpectations(current, states, now);
  renderState(current, states);
  keepFocus(() => renderTouch(rows, states));
  renderBets(current, states, rows);
  renderLog(current.log);
  reveal();
}

load();
setInterval(load, RELOAD_MS);
