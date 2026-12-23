import * as f from '../lib/format.js';
import { t } from '../lib/lang.js';
import { ASSETS } from '../lib/assets.js';
import { SOURCES, sourceName, sourceState } from '../lib/freshness.js';
import { summarySentence, expectationRows } from '../lib/summary.js';
import { rangeBars } from '../lib/ranges.js';
import { landscape, SPLIT } from '../lib/landscape.js';
import { zone, LOW, HIGH, REF_LABELS } from '../lib/zscore.js';
import { checkConsistency } from '../lib/consistency.js';
import { betRows, filterRows, sortRows, positiveCounts, betVerdict, betHeadline, bestNote, modelNote, touchGroups, typeName } from '../lib/bets.js';

const ASSET = ASSETS[document.documentElement.dataset.asset ?? 'btc'];
const isEth = ASSET === ASSETS.eth;
const DATA = new URL(`../data/${ASSET.dir}`, import.meta.url); // sama kaust mõlema keele lehel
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
  if (state === 'stale') return el('span', { className: 'flag' }, t(`Vananenud andmed, seisuga ${f.dateTime(time)}`, `Out of date: as of ${f.dateTime(time)}`));
  if (state === 'failed') return el('span', { className: 'flag' }, t(`Viimane uuendamine ebaõnnestus, andmed on seisuga ${f.dateTime(time)}`, `Last request failed, as of ${f.dateTime(time)}`));
  return null;
}

function renderHeader(data, states, now) {
  fill('updated', t(`Andmed kogutud ${f.dateTime(data.generatedAt)} (${f.ago(data.generatedAt, now)})`, `Data collected ${f.dateTime(data.generatedAt)} Estonian time (${f.ago(data.generatedAt, now)})`));
  const names = (s) => Object.keys(SOURCES).filter((k) => states[k].state === s).map((k) => sourceName(k, ASSET)).join(', ');
  const lines = [['stale', t('Vananenud andmed', 'Out-of-date data')], ['failed', t('Viimane uuendamine ebaõnnestus, näitan eelmist väärtust', 'Last request failed, showing the previous value')], ['missing', t('Andmed puuduvad', 'Data not available')]]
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
    change = el('span', {}, el('span', { className: tone }, `${{ up: '▲ ', down: '▼ ' }[tone] ?? ''}${text}`), t(' ööpäevaga', ' in 24 hours'));
  }
  const check = checkConsistency(data.sources.markets.data?.markets ?? [], now);
  const none = usableState(states.markets) && check.total > 0 && check.found === 0;
  fill('summary-body',
    el('div', { className: 'answer' },
      el('p', { className: 'verdict' }, betHeadline(check, states.markets.state)),
      el('p', { className: 'lead' }, none ? t(`Seotud turgude hinnad ei ole omavahel vastuolus. ${bestNote(check)}`, `The prices of related markets do not contradict each other. ${bestNote(check)}`) : betVerdict(check, states.markets.state),
        ' ', el('a', { href: '#bets' }, t('Vaata panuste võrdlust', 'See the bet comparison')))),
    el('div', { className: 'now' },
      price ? el('p', { className: 'price' }, el('strong', {}, f.usd(price.value)), change)
        : el('p', { className: 'price' }, el('span', {}, t(`${ASSET.ticker} hind puudub`, `${ASSET.ticker} price not available`))),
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
    ridge ? t(`Hind oli ${ridge.days} päeva tagasi (${f.date(ridge.from)}) ${f.usd(ridge.first)} ja on nüüd ${f.usd(price.value)}; vahepeal ${f.usd(ridge.low)} kuni ${f.usd(ridge.high)}.`, `The price was ${f.usd(ridge.first)} ${ridge.days} days ago (${f.date(ridge.from)}) and is now ${f.usd(price.value)}; in between it ranged from ${f.usd(ridge.low)} to ${f.usd(ridge.high)}.`) : t('Möödunud päevade hinnad puuduvad.', 'Prices for past days are not available.'),
    fan ? t(`Turu hinnangul on hind ${f.dateTime(fan.last.resolvesAt)} umbes 80% tõenäosusega vahemikus ${f.usd(fan.last.p10)} kuni ${f.usd(fan.last.p90)}.`, `By ${f.dateTime(fan.last.resolvesAt)}, the market expects a price between ${f.usd(fan.last.p10)} and ${f.usd(fan.last.p90)} with about 80% probability.`) : t('Turu ootus puudub.', 'Market expectation not available.')];
  // Aasta on eraldi, sest väiksemal ekraanil on see peidetud.
  const day = (value) => { const text = f.date(value); return [text.slice(0, -4).trimEnd(), el('span', { className: 'year' }, text.slice(text.slice(0, -4).trimEnd().length))]; };
  fill('land', el('div', { className: 'scene', attrs: { role: 'img', 'aria-label': text.join(' ') } },
    svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
      fan && svg('polygon', { class: 'fan', points: fan.points }),
      ridge && svg('polygon', { class: 'ridge', points: ridge.points }),
      fan && svg('polyline', { class: 'median', points: fan.median })),
    orb,
    fan && at(el('span', { className: 'tag high' }, f.usd(fan.last.p90)), fan.high),
    fan && at(el('span', { className: 'tag low' }, f.usd(fan.last.p10)), fan.low),
    el('span', { className: ridge ? 'past' : 'past none' }, ridge ? t(`${ridge.days} päeva: `, `${ridge.days} days: `) : t('30 päeva hinnad puuduvad', '30-day prices not available'), ridge && el('span', {}, `${f.usd(ridge.low)} – ${f.usd(ridge.high)}`)),
    el('span', { className: 'next' }, ...(fan ? [el('span', { className: 'wide' }, t('Turu ootus ', 'Market expectation, ')), t(`${fan.days} ${fan.days === 1 ? 'päev' : 'päeva'} ette`, `${fan.days} ${fan.days === 1 ? 'day' : 'days'} ahead`), el('span', { className: 'wide' }, t(', 80% vahemik', ', 80% range'))] : [t('Turu ootus puudub', 'Market expectation not available')]))),
  // Graafiku servad ja praegune hetk; ekraanilugejale on kuupäevad pildi kirjelduses.
  el('div', { className: 'axis muted', attrs: { 'aria-hidden': 'true' } },
    ridge && el('span', { className: 'start' }, ...day(ridge.from)),
    percentLeft(el('span', { className: 'today' }, ...day(states.price.time)), SPLIT),
    fan && el('span', { className: 'end' }, ...day(fan.last.resolvesAt))));
}

function rangeText(e) {
  if (e.p10 === null && e.p90 === null) return t('puudub', 'not available');
  return `${e.p10 === null ? t('alumine piir puudub', 'no lower bound') : f.usd(e.p10)} – ${e.p90 === null ? t('ülemine piir puudub', 'no upper bound') : f.usd(e.p90)}`;
}

/** Sama arv on kõrval tekstina, seega ekraanilugejale riba ei loeta. */
function rangeBar(bar) {
  const band = percentLeft(el('i', { className: 'band' }), bar.left);
  band.style.width = `${bar.width}%`;
  return el('div', { className: 'range', attrs: { 'aria-hidden': 'true' } }, band,
    percentLeft(el('i', { className: 'mid' }), bar.median),
    bar.spot !== null && percentLeft(el('i', { className: 'sun' }), bar.spot));
}

function expectationColumn({ label, e, missing }, bar, now) {
  const box = el('div', {}, el('h3', {}, label));
  if (!e?.resolvesAt) {
    box.append(el('p', { className: 'muted' }, t('Sobivat turgu ei ole.', 'No suitable market.')));
    return box;
  }
  box.append(el('p', { className: 'muted' }, f.dateTime(e.resolvesAt)),
    el('p', { className: 'big' }, e.median === null ? t('Mediaan puudub', 'Median not available') : f.usd(e.median)),
    bar && rangeBar(bar),
    el('p', {}, t(`80% vahemik: ${rangeText(e)}`, `80% range: ${rangeText(e)}`)),
    e.up === null ? el('p', {}, t('Tõus ja langus: puudub', 'Rise and fall: not available')) : el('p', { className: 'balance' },
      el('span', { className: 'up' }, `▲ ${f.percent(e.up, 0)} ${t('tõus', 'rise')}`), ' ',
      el('span', { className: 'down' }, `▼ ${f.percent(1 - Math.round(e.up * 100) / 100, 0)} ${t('langus', 'fall')}`)));
  for (const date of missing) box.append(el('p', { className: 'muted' }, t(`Turul ei ole tähtaega ${f.plainDate(date)}, seepärast näitan lähimat.`, `The market has no deadline on ${f.plainDate(date)}, so the nearest one is used.`)));
  if (Date.parse(e.resolvesAt) <= now) box.append(el('span', { className: 'flag' }, t('See tähtaeg on juba möödas', 'This deadline has already passed')));
  return box;
}

function renderExpectations(data, states, now) {
  const exp = data.expectations;
  if (!exp || states.markets.state === 'missing') {
    fill('expectations-body', el('p', {}, t('Ennustusturgude andmed puuduvad.', 'Prediction market data is not available.')));
    return;
  }
  const spot = data.sources.price.data?.value ?? null;
  const rows = expectationRows(exp);
  const bars = rangeBars(rows.map((r) => r.e), spot);
  fill('expectations-body',
    flag(states.markets),
    el('div', { className: 'days' }, ...rows.map((row, i) => expectationColumn(row, bars[i], now))),
    spot && el('p', { className: 'muted' }, t(`Tõusu ja langust arvestatakse hinnast ${f.usd(spot)}.`, `Rise and fall are relative to ${f.usd(spot)}.`),
      bars.some(Boolean) && t(' Riba näitab 80% vahemikku, püstkriips keskpunkti ja ring praegust hinda. Mõõtkava on kõigil ribadel sama.', ' The bar is the 80% range, the line is the median and the circle is the current price; all share one scale.')));
}

const FEAR_LABELS = {
  'Extreme Fear': t('äärmine hirm', 'extreme fear'), Fear: t('hirm', 'fear'), Neutral: t('neutraalne', 'neutral'),
  Greed: t('ahnus', 'greed'), 'Extreme Greed': t('äärmine ahnus', 'extreme greed'),
};

function renderState(data, states) {
  const s = data.sources;
  const tile = (title, ...body) => el('div', {}, el('h3', {}, title), ...body);
  // Näit on märk skaalal; kriipsud on tsoonide piirid.
  const scale = (value, ...limits) => el('div', { className: 'scale', attrs: { 'aria-hidden': 'true' } },
    ...limits.map((v) => percentLeft(el('b'), v)), percentLeft(el('i'), Math.min(100, Math.max(0, value))));
  const none = () => el('p', {}, t('Andmed puuduvad.', 'Data not available.'));

  const fg = s.fearGreed.data;
  let fear = [none()];
  if (fg) {
    const label = FEAR_LABELS[fg.label];
    fear = [
      el('p', { className: 'big' }, String(fg.value), el('small', {}, ` / 100${label ? `, ${label}` : ''}`)),
      scale(fg.value),
      el('p', { className: 'muted' }, t('0 tähendab äärmist hirmu, 100 äärmist ahnust. Allikas: ', '0 is extreme fear, 100 is extreme greed. Source: '),
        el('a', { href: 'https://alternative.me/crypto/fear-and-greed-index/' }, 'alternative.me'), `, ${f.date(fg.observedAt)}`),
      isEth && el('p', { className: 'muted' }, t('Põhineb peamiselt Bitcoini andmetel, eraldi Ethereumi indeksit ei ole.', 'Based mainly on Bitcoin data; there is no separate Ethereum index.')),
      flag(states.fearGreed)];
  }

  const cap = s.marketCap.data;
  const realized = s.realizedCap.data;
  const capital = [
    ...(cap ? [el('p', { className: 'big' }, f.usdBillions(cap.value)),
      el('p', { className: 'muted' }, t(`Allikas: CoinGecko, ${f.dateTime(cap.observedAt)}`, `Source: CoinGecko, ${f.dateTime(cap.observedAt)}`)), flag(states.marketCap)] : [none()]),
    realized && el('p', {}, t(`Realiseeritud väärtus: ${f.usdBillions(realized.value)}`, `Realized cap: ${f.usdBillions(realized.value)}`)),
    realized && el('p', { className: 'muted' }, isEth ? t('Kõigi müntide väärtus, kui arvestada iga aadressi keskmist soetushinda.', 'The value of all coins at each address’s average cost.')
      : t('Kõigi müntide väärtus, kui arvestada hinda, millega igaüks neist viimati liikus.', 'The value of all coins at the price when each last moved.'),
      t(` Allikas: BGeometrics, ${f.plainDate(realized.observedAt)}`, ` Source: BGeometrics, ${f.plainDate(realized.observedAt)}`)),
    realized && flag(states.realizedCap)];

  // Hinnast arvutatud näitajad on sama värsked kui hind ise.
  const p = s.price.data;
  const from = p && t(`Arvutatud hinnast: ${p.source}`, `Calculated from ${p.source} prices`);
  const gap = p?.average200 ? p.value / p.average200 - 1 : null;
  const average = gap === null ? [none()] : [
    el('p', { className: 'big' }, f.change(gap), el('small', {}, t(' keskmisest', ' vs average'))),
    scale((gap + 1) * 50, 50),
    el('p', {}, t(`Viimase 200 päeva keskmine hind on ${f.usd(p.average200)}.`, `The average price of the last 200 days is ${f.usd(p.average200)}.`)),
    el('p', { className: 'muted' }, t('Näitab, kas hind on pikema aja keskmisest kõrgem või madalam. Kriips skaalal on keskmine. ', 'Shows whether the price is above or below its long-term average. The line on the scale is the average. '), from),
    flag(states.price)];

  const rank = p?.volatilityRank;
  const swing = !p || p.volatility === null ? [none()] : [
    el('p', { className: 'big' }, f.percent(p.volatility, 0), el('small', {}, t(' aasta kohta', ' a year'))),
    rank && scale(rank.lower * 100),
    rank && el('p', {}, rank.lower === 1 ? t(`See on suurim kõikumine alates ${f.plainDate(rank.from)}.`, `This is the highest since ${f.plainDate(rank.from)}.`)
      : t(`Alates ${f.plainDate(rank.from)} on kõikumine olnud praegusest väiksem ${f.percent(Math.floor(rank.lower * 100) / 100, 0)}-l päevadest.`, `Since ${f.plainDate(rank.from)}, swings were smaller than now on ${f.percent(Math.floor(rank.lower * 100) / 100, 0)} of days.`)),
    el('p', { className: 'muted' }, t('Näitab, kui rahutu on hind viimase 30 päeva jooksul olnud, mitte seda, kuhu see liigub. Skaala parem serv on võrreldud aja rahutuim. Katseline mudel arvestab ka lühema ja pikema aja kõikumist. ', 'Shows how restless the price has been over the last 30 days, not where it is heading. The right end of the scale is the most restless time compared. The experimental model also uses shorter and longer periods. '), from),
    flag(states.price)];

  const peak = p?.peak;
  const fall = !peak ? [none()] : [
    el('p', { className: 'big' }, f.change(Math.min(0, p.value / peak.value - 1))),
    scale((p.value / peak.value) * 100),
    el('p', {}, t(`Tipp oli ${f.usd(peak.value)} (${peak.day ? f.plainDate(peak.day) : peak.year}).`, `The peak was ${f.usd(peak.value)} (${peak.day ? f.plainDate(peak.day) : peak.year}).`)),
    el('p', { className: 'muted' }, t(`Näitab, kui palju on hind kõrgeimast tasemest madalam. Skaala parem serv on tipp. Hinnad alates ${peak.since}. aastast. `, `Shows how far the price is below its highest level. The right end of the scale is the peak. Prices since ${peak.since}. `), from),
    flag(states.price)];

  const pm = s.puell?.data;
  const income = () => {
    const gap = f.percent(Math.abs(pm.value - 1), 0);
    if (!/[1-9]/.test(gap)) return t('Kaevandajate tulu on tavaline.', 'Miners’ income is at its usual level.');
    return pm.value < 1 ? t(`Kaevandajate tulu on tavalisest ${gap} väiksem.`, `Miners’ income is ${gap} below its usual level.`)
      : t(`Kaevandajate tulu on tavalisest ${gap} suurem.`, `Miners’ income is ${gap} above its usual level.`);
  };
  const miners = !pm ? [none()] : [
    el('p', { className: 'big' }, f.decimal(pm.value)),
    scale(pm.value * 20, 10, 80),
    el('p', {}, income(), pm.value < 0.5 ? t(' Seda peetakse madalaks tasemeks.', ' This is considered a low level.') : pm.value > 4 && t(' Seda peetakse kõrgeks tasemeks.', ' This is considered a high level.')),
    isEth && el('p', {}, el('strong', {}, t('See on Bitcoini näit.', 'This is a Bitcoin reading.')), t(' Ethereumil ei ole alates 2022. aastast kaevandajaid, seega ei saa seda Ethereumi kohta arvutada.', ' Ethereum has had no miners since 2022, so it cannot be calculated for Ethereum.')),
    el('p', { className: 'muted' }, t('Võrdleb Bitcoini kaevandajate päevatulu viimase aasta keskmisega, mille väärtus on 1. Alla 0,5 peetakse madalaks ja üle 4 kõrgeks (kriipsud skaalal), kuid see on kokkulepe, mitte reegel. ', 'Compares the daily income of Bitcoin miners with its average over the last year, which equals 1. Below 0.5 is considered low and above 4 high (the lines on the scale), but this is a convention, not a rule. '),
      t(`Seisuga ${f.plainDate(pm.observedAt)}. Allikas: BGeometrics, andmed hilinevad seitse päeva.`, `As of ${f.plainDate(pm.observedAt)}. Source: BGeometrics; the data is seven days behind.`)),
    flag(states.puell)];

  const z = s.zScore.data;
  let score = [none()];
  let chart = null;
  if (z) {
    const place = (v) => ((v - LOW + 1) / (HIGH - LOW + 2)) * 100;
    score = [
      el('p', { className: 'big' }, f.decimal(z.value), el('small', {}, `, ${zone(z.value)}`)),
      scale(place(z.value), place(LOW), place(HIGH)),
      el('p', { className: 'muted' }, t(`Seisuga ${f.plainDate(z.observedAt)}. Allikas: BGeometrics, mille tasuta andmed hilinevad seitse päeva.`, `As of ${f.plainDate(z.observedAt)}. Source: BGeometrics; the free data is seven days behind.`)),
      flag(states.zScore)];
    const picture = el('div', { className: 'zchart', attrs: { role: 'img', 'aria-label': t(`MVRV Z-Score ${f.plainDate(z.from)} kuni ${f.plainDate(z.observedAt)}: madalaim ${f.decimal(z.min)}, kõrgeim ${f.decimal(z.max)}, viimane ${f.decimal(z.value)}.`, `MVRV Z-Score from ${f.plainDate(z.from)} to ${f.plainDate(z.observedAt)}: lowest ${f.decimal(z.min)}, highest ${f.decimal(z.max)}, latest ${f.decimal(z.value)}.`) } });
    loadChart(z).then((node) => node && picture.replaceChildren(node.cloneNode(true)));
    chart = el('div', { className: 'zscore' }, picture, el('div', {},
      el('h3', {}, t('Z-Score viimase nelja aasta jooksul', 'Z-Score over four years')),
      el('p', {}, t(`Madalaim näit oli ${f.decimal(z.min)} ja kõrgeim ${f.decimal(z.max)}. `, `The lowest reading is ${f.decimal(z.min)} and the highest ${f.decimal(z.max)}. `),
        s.mvrv.data ? t(`MVRV suhtarv oli ${f.decimal(s.mvrv.data.value)} (${f.plainDate(s.mvrv.data.observedAt)}).`, `The MVRV ratio was ${f.decimal(s.mvrv.data.value)} on ${f.plainDate(s.mvrv.data.observedAt)}.`)
          : t('MVRV suhtarv puudub.', 'The MVRV ratio is not available.')),
      el('p', {}, t('Z-Score võrdleb turuväärtust realiseeritud väärtusega. See aitab hinnata turu seisu kuude ja aastate, mitte päevade kaupa ega mõjuta selle lehe tõenäosusi.', 'The Z-Score compares market cap with realized cap. It describes months and years, not days, and does not affect the probabilities on this page.'),
      ' ', isEth ? t('Piire 0 ja 7 kasutatakse tavaliselt Bitcoini puhul, siin on need ainult võrdluseks.', 'The 0 and 7 limits are a common convention for Bitcoin, shown here only for comparison.')
        : t('Piirid 0 ja 7 on laialt kasutatav kokkulepe, mitte reegel.', 'The 0 and 7 limits are a common convention, not a rule.'))));
  }

  fill('state-body',
    el('div', { className: 'tiles' }, tile(t('Hirmu ja ahnuse indeks', 'Fear and greed index'), ...fear), tile(t('Turuväärtus', 'Market cap'), ...capital), tile('MVRV Z-Score', ...score)),
    el('div', { className: 'tiles four' }, tile(t('200 päeva keskmine', '200-day average'), ...average), tile(t('Hinna kõikumine', 'Price swings'), ...swing),
      tile(t('Langus tipust', 'Fall from the peak'), ...fall), tile(t('Puelli kordaja', 'Puell Multiple'), ...miners)),
    el('p', { className: 'muted' }, t('Need näitajad kirjeldavad turu seisu, mitte ei ennusta hinda.', 'These readings describe the state of the market; they do not predict the price.')),
    chart);
}

// Graafik pannakse lehe sisse, sest <img> ei tea lugeja valitud režiimi. Värvid tulevad lehe stiilist.
const charts = new Map();
function loadChart({ observedAt: version, value }) {
  if (!charts.has(version)) {
    charts.set(version, fetch(new URL(`charts/zscore-${matchMedia('(max-width: 32rem)').matches ? 340 : 720}.svg`, DATA), { cache: 'no-cache' })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((text) => {
        const root = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
        if (root.localName !== 'svg') throw new Error('Graafik on vigane');
        root.querySelectorAll('style, script').forEach((n) => n.remove());
        // Pildi sildid on eesti keeles: ingliskeelsel lehel vahetatakse need siin.
        root.querySelectorAll('text').forEach((n) => { n.textContent = n.classList.contains('v') ? f.decimal(value) : t(n.textContent, REF_LABELS[n.textContent] ?? n.textContent); });
        return document.importNode(root, true);
      })
      .catch(() => { charts.delete(version); return null; }));
  }
  return charts.get(version);
}

const reissuedNote = (m) => m.reissued && t(`hinda arvestatakse alates ${f.date(m.windowStart)}`, `counts the price from ${f.date(m.windowStart)}`);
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
          t(`kaotus ${f.usdCents(r.loss)}, oodatav tulu `, `loss ${f.usdCents(r.loss)}, return `), signed(r.returnMarket),
          r.liquid ? null : t('; vähe likviidne', '; low liquidity'), reissuedNote(r.market) ? `; ${reissuedNote(r.market)}` : null));
  }));
  const rest = shown.slice(NEAREST);
  const unlikely = hidden > 0 && shown.length > 0 && el('p', { className: 'muted' }, t(`Lisaks on ${hidden} ${hidden === 1 ? 'tase' : 'taset'}, mille tõenäosus on alla 1%.`,
    `Plus ${hidden} ${hidden === 1 ? 'level' : 'levels'} with a probability below 1%.`));
  let more = unlikely;
  if (rest.length) {
    const summary = el('summary', {}, t(`Veel ${rest.length} ${rest.length === 1 ? 'kaugem tase' : 'kaugemat taset'}`,
      `${rest.length} more distant ${rest.length === 1 ? 'level' : 'levels'}`));
    more = el('details', { className: 'terms', open: touchOpen.get(id) ?? !narrow.matches }, summary, list(rest), unlikely);
    summary.dataset.focus = `touch ${id}`;
    summary.addEventListener('click', () => touchOpen.set(id, !more.open));
  }
  return el('div', {},
    el('h4', {}, el('span', { className: direction }, direction === 'up' ? '▲' : '▼'), ` ${title}`),
    shown.length ? list(shown.slice(0, NEAREST)) : el('p', { className: 'muted' }, t('Selles suunas ei ole ühtegi taset, mille tõenäosus on vähemalt 1%.', 'No level in this direction has a probability of at least 1%.')),
    more);
}

function renderTouch(rows, states) {
  const groups = touchGroups(rows);
  const heading = (g) => el('h3', {}, t(`Tähtaeg ${f.dateTime(g.resolvesAt)}`, `Deadline ${f.dateTime(g.resolvesAt)}`));
  const up = (g) => touchList('up', t('Tõuseb tasemeni', 'Rises to'), `${g.resolvesAt} up`, g.up);
  const both = groups.filter((g) => g.down.length);
  const upOnly = groups.filter((g) => !g.down.length); // kaugetel tähtaegadel on turul ainult paar tõusutaset
  fill('touch-body', flag(states.markets), ...(groups.length ? [
    ...both.map((g) => el('div', { className: 'touch' }, heading(g),
      el('div', { className: 'pair' }, up(g), touchList('down', t('Langeb tasemeni', 'Falls to'), `${g.resolvesAt} down`, g.down)))),
    upOnly.length && el('div', { className: 'touch' }, el('div', { className: 'pair far' }, ...upOnly.map((g) => el('div', {}, heading(g), up(g))))),
    el('p', { className: 'muted after' }, upOnly.length && t('Nii kaugete tähtaegade kohta on turul praegu ainult tõusutasemed, langustasemeid ei ole. ', 'For deadlines this far away the market currently has only levels above the price. '),
      t('Nädala lõpu tasemed leiab panuste võrdlusest.', 'Levels for the end of the week are in the bet comparison.'))]
    : [el('p', {}, t('Hinnatasemete andmed puuduvad.', 'Touch market data is not available.'))]));
}

const COLUMNS = [
  ['resolvesAt', t('Tähtaeg', 'Deadline'), (r) => [f.dateTime(r.resolvesAt)]],
  ['outcome', t('Tulemus', 'Outcome'), (r) => [r.outcome, el('small', {}, typeName(r.type), reissuedNote(r.market) ? `, ${reissuedNote(r.market)}` : null)]],
  ['probability', t('Tõenäosus', 'Probability'), (r) => [f.percent(r.probability)]],
  ['ask', t('Ostuhind', 'Ask price'), (r) => [f.price(r.ask)]],
  ['win', t('Võit', 'Win'), (r) => [f.usdCents(r.win)]],
  ['loss', t('Kaotus', 'Loss'), (r) => [f.usdCents(r.loss)]],
  ['fee', t('Tasud', 'Fees'), (r) => [f.usdCents(r.fee)]],
  ['returnMarket', t('Oodatav tulu (turg)', 'Expected return (market)'), (r) => [signed(r.returnMarket)]],
  // Mudeli tulu jääb neutraalseks: roheline jätaks tõestamata arvust liiga hea mulje.
  ['returnModel', t('Oodatav tulu (mudel, katseline)', 'Expected return (model, experimental)'), (r) => [f.change(r.returnModel)]],
  ['liquidity', t('Likviidsus', 'Liquidity'), (r) => [f.usd(r.liquidity), r.liquid ? null : el('small', {}, t('vähe likviidne', 'low liquidity'))]],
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
    button.textContent = open ? t('Vähem', 'Less') : t('Rohkem', 'More');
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
  $('bets-count').textContent = filtered.length ? t(`Näitan ${rows.length} panust ${filtered.length}-st.`, `Showing ${rows.length} of ${filtered.length} rows.`) : t('Sellise valikuga panuseid ei ole.', 'No rows match these filters.');
  $('bets-more').hidden = rows.length >= filtered.length;
  // Kui turge üldse ei ole, ei ole põhjus filtrites.
  $('filters').hidden = view.rows.length === 0;
  if (view.rows.length === 0) $('bets-count').textContent = view.missing ? t('Ennustusturgude andmed puuduvad.', 'Prediction market data is not available.') : t('Praegu ei ole ühtegi avatud turgu.', 'There are no open markets right now.');
  fill('bets-caution', view.key === 'returnModel' && rows.length > 0 && el('div', { className: 'notes' },
    el('p', {}, el('strong', {}, t('See järjestus põhineb katselisel mudelil ega näita, milline panus ära tasub.', 'This order follows the experimental model and does not show what pays off.')),
      t(' Kõige suuremad arvud on enamasti väikese tõenäosusega tulemustel, sest seal erinevad mudel ja turg kõige rohkem.', ' The largest numbers mostly come from low-probability outcomes, where the model and the market differ the most.')),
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

function renderBets(data, states, rows, now) {
  view.rows = rows;
  view.log = data.log;
  view.missing = states.markets.state === 'missing';
  const chosen = $('f-deadline').value;
  const deadlines = [...new Set(rows.map((r) => r.resolvesAt))].sort();
  $('f-deadline').replaceChildren(el('option', { value: '' }, t('Kõik', 'All')), ...deadlines.map((d) => el('option', { value: d }, f.dateTime(d))));
  $('f-deadline').value = deadlines.includes(chosen) ? chosen : '';

  const [low, high] = (isEth ? [1500, 1600] : [46000, 48000]).map(f.usd); // näide seletuse jaoks
  const n = positiveCounts(rows);
  const check = checkConsistency(data.sources.markets.data?.markets ?? [], now);
  const usable = usableState(states.markets);
  const notes = [el('p', {}, el('strong', {}, betVerdict(check, states.markets.state)), usable && check.total > 0 && t(` Võrreldud on ${check.total} kombinatsiooni. ${bestNote(check) ?? ''}`, ` ${check.total} combinations were compared. ${bestNote(check) ?? ''}`))];
  if (usable && n.total > 0) {
    notes.push(el('p', {}, t(`Üksiku panuse oodatav tulu on turu enda tõenäosuse järgi alati miinuses, sest ostuhind on sellest kõrgem ja lisandub tasu. Tabel näitab seega, kui palju panus maksab. Eelist saab turu hindadest otsida ainult seotud turge võrreldes: näiteks „üle ${low}“ ja „mitte üle ${high}“ koos annavad alati vähemalt 1 $, seega ei tohiks need kokku alla selle maksta.`, `By the market’s own probability, a single bet always has a negative expected return, because the ask price is higher and a fee is added. The table therefore shows what a bet costs. Market prices can reveal an edge only when related markets are compared: for example, “above ${low}” and “not above ${high}” together always pay at least $1, so they should not cost less than that.`)),
      el('p', {}, modelNote(n, enoughLog(data.log))));
  }
  if (data.log) notes.push(el('p', {}, logStatus(data.log), ' ', el('a', { href: '#log' }, t('Vaata prognooside täpsust', 'See the log'))));
  fill('bets-notes', flag(states.markets), el('div', { className: 'notes' }, ...notes));
  keepFocus(renderTable);
}

const TOO_FEW = t('Järelduste tegemiseks on andmeid veel liiga vähe', 'There is too little data to draw conclusions');
const enoughLog = (log) => Boolean(log) && !tooFew(log.types.close) && !tooFew(log.types.touch);
const logStatus = (log) => (!log.forecasts ? SAVED_DAILY : t(`Prognoose on kirjas ${log.forecasts}, tulemus on teada ${log.resolved} prognoosil.`, `Accuracy log: ${log.forecasts} forecasts, ${log.resolved} with a known outcome.`)
  + (enoughLog(log) ? '' : ` ${TOO_FEW}.`));
const SAVED_DAILY = t('Prognoosid salvestatakse iga päev kella 8 ja 12 vahel.', 'Forecasts are saved every day between 8:00 and 12:00 Estonian time.');
const tooFew = (type) => !type.enough;
const signedScore = (x) => (x > 0 ? '+' : '') + f.score(x);
const th = (text, scope, className = '') => el('th', { className, attrs: { scope } }, text);
const rowCount = (n) => t(`${n} ${n === 1 ? 'prognoos' : 'prognoosi'}`, `${n} ${n === 1 ? 'row' : 'rows'}`);

/** Vahe on pluss, kui mudeli viga on väiksem. Kui vahemik sisaldab nulli, ei saa kumbagi täpsemaks pidada. */
function differenceText(name, c) {
  const range = `${signedScore(c.low)} … ${signedScore(c.high)}`;
  const result = c.low > 0 ? t('mudel on olnud täpsem', 'the model has been more accurate') : c.high < 0 ? t('turg on olnud täpsem', 'the market has been more accurate')
    : t('ei saa öelda, kumb on täpsem', 'it cannot be said which is more accurate');
  return t(`${name}: ${result}. Turu ja mudeli skoori vahe on ${signedScore(c.diff)}, 95% usaldusvahemik ${range} (${c.blocks} ajalõiku).`,
    `${name}: ${result}. The difference between the market and model scores is ${signedScore(c.diff)}, 95% confidence interval ${range} (${c.blocks} periods).`);
}

const modelName = (m) => (m.current ? t('Mudel', 'Model') : t('Varasem mudel', 'Earlier model'));
const countText = ({ resolved, deadlines }) => t(`${rowCount(resolved)}, ${deadlines} ${deadlines === 1 ? 'tähtaeg' : 'tähtaega'}`, `${rowCount(resolved)}, ${deadlines} ${deadlines === 1 ? 'deadline' : 'deadlines'}`);

/** Üks rida iga mudeli kohta: turu ja mudeli skoor samadel prognoosidel. Mitme mudeli korral lisandub turu skoor kõigil päevadel. */
function scoreRows(name, type) {
  const row = (label, counts, market, model) => el('tr', {},
    el('th', { attrs: { scope: 'row' } }, label, el('small', {}, countText(counts))),
    el('td', { className: 'num' }, f.score(market)), el('td', { className: 'num' }, model));
  if (!type.models.length) return [row(name, type, null, f.score(null))];
  const rows = type.models.map((m) => row(m.current ? name : t(`${name}, varasem mudel`, `${name}, earlier model`), m, m.brier.market, f.score(m.brier.model)));
  return type.models.length === 1 ? rows : [...rows, row(t(`${name}, kõik päevad`, `${name}, all days`), type, type.market.brier, '–')];
}

function calibrationTable(name, type) {
  const short = type.models.length > 1; // kolm arvuveergu peavad mahtuma ka 320 px laiusele
  const cell = (c) => el('td', { className: 'num' }, c.n ? f.percent(c.actual, 0) : '–', c.n > 0 && el('small', {}, short ? t(`${c.n} tk`, `n = ${c.n}`) : rowCount(c.n)));
  const columns = [[t('Turg', 'Market'), type.market.calibration], ...type.models.map((m) => [modelName(m), m.calibration])];
  const bins = type.market.calibration.map((_, i) => i).filter((i) => columns.some(([, c]) => c[i].n));
  return el('table', { className: 'plain' },
    el('caption', {}, t(`${name}: kui sageli prognoosid täitusid`, `${name}: how often forecasts came true`)),
    el('thead', {}, el('tr', {}, th(t('Prognoos', 'Forecast'), 'col'), ...columns.map(([label]) => th(label, 'col', 'num')))),
    el('tbody', {}, ...bins.map((i) => el('tr', {}, th(`${i * 10}–${i * 10 + 10}%`, 'row'), ...columns.map(([, c]) => cell(c[i]))))));
}

function renderLog(log) {
  if (!log?.types || log.forecasts === 0) {
    fill('log-body', el('p', {}, SAVED_DAILY));
    return;
  }
  const status = el('p', {}, t(`Alates ${f.plainDate(log.since)} on kirjas ${log.forecasts} prognoosi ${log.days === 1 ? 'ühe päeva kohta' : `${log.days} päeva kohta`}. `,
    `Since ${f.plainDate(log.since)}, ${log.forecasts} forecasts have been logged on ${log.days} ${log.days === 1 ? 'day' : 'days'}. `),
    t(`Tulemus on teada ${log.resolved} prognoosil, ootel on ${log.waiting}.`, `The outcome is known for ${log.resolved}; ${log.waiting} are pending.`),
    log.voided > 0 && t(` Tühistatud turge jäi arvestusest välja: ${log.voided}.`, ` Voided markets left out: ${log.voided}.`));
  if (log.resolved === 0) {
    fill('log-body', status, el('p', {}, el('strong', {}, `${TOO_FEW}.`),
      log.nextDeadline && t(` Järgmine tähtaeg on ${f.dateTime(log.nextDeadline)}, tulemused lisanduvad pärast seda.`, ` The next deadline is ${f.dateTime(log.nextDeadline)}; outcomes are added after that.`)));
    return;
  }
  const types = [['close', t('Lõpphind', 'Close')], ['touch', t('Puudutus', 'Touch')]].map(([key, name]) => [name, log.types[key]]);
  const few = types.filter(([, type]) => tooFew(type));
  fill('log-body', status,
    few.length > 0 && el('p', {}, el('strong', {}, TOO_FEW),
      few.some(([, type]) => type.models.some((m) => !m.current)) ? t(' praeguse mudeli kohta', ' about the current model') : '',
      ` (${few.map(([name, type]) => t(`${name.toLowerCase()}: ${type.modelDeadlines} ${type.modelDeadlines === 1 ? 'tähtaeg' : 'tähtaega'} ${log.minDeadlines}-st`, `${name.toLowerCase()}: ${type.modelDeadlines} of ${log.minDeadlines} deadlines`)).join('; ')}). `,
      t('Lisaks peavad tähtajad jagunema vähemalt viiele ajalõigule: lõpphinnal 14 ja puudutusel 28 päeva pikkusele.', 'The deadlines must also spread over at least five periods: 14 days each for close and 28 days each for touch.')),
    el('table', { className: 'plain' },
      el('caption', {}, t('Brieri skoor: mida väiksem, seda täpsem', 'Brier score: lower is more accurate')),
      el('thead', {}, el('tr', {}, th(t('Turu tüüp', 'Market type'), 'col'), th(t('Turg', 'Market'), 'col', 'num'), th(t('Mudel', 'Model'), 'col', 'num'))),
      el('tbody', {}, ...types.flatMap(([name, type]) => scoreRows(name, type)))),
    ...types.filter(([, type]) => type.comparison?.diff != null).map(([name, type]) => el('p', {}, differenceText(name, type.comparison))),
    el('div', { className: 'pair' }, ...types.filter(([, type]) => type.resolved > 0).map(([name, type]) => calibrationTable(name, type))));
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
// Täpsuse osa on vaikimisi suletud; seda osa otsiv link avab selle.
const openLog = () => { $('log-more').open = true; };
document.addEventListener('click', (e) => { if (e.target.closest?.('a[href="#log"]')) openLog(); });
addEventListener('hashchange', () => { if (location.hash === '#log') openLog(); });
if (location.hash === '#log') openLog();

$('filters').addEventListener('submit', (e) => e.preventDefault());

// Brauser võib lehe uuesti avamisel vana valiku taastada.
$('f-sort').value = `${view.key}:${view.direction}`;

let current = null;
let drawn = false;
const reveal = () => document.querySelector('main').classList.remove('loading');

async function load() {
  let error = false;
  try {
    const res = await fetch(new URL('latest.json', DATA), { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    current = await res.json();
  } catch {
    error = true;
  }
  if (!current) {
    const alert = document.getElementById('alert');
    alert.replaceChildren(el('p', {}, t('Andmeid ei õnnestunud laadida. Proovi mõne minuti pärast uuesti.', 'The data could not be loaded. Try opening the page again in a few minutes.')));
    alert.hidden = false;
    fill('updated', t('Andmete aeg puudub', 'Data time not available'));
    for (const id of ['summary-body', 'expectations-body', 'state-body', 'touch-body', 'bets-body', 'log-body']) fill(id, el('p', { className: 'muted' }, t('Andmed puuduvad.', 'Data not available.')));
    reveal();
    return;
  }
  const now = new Date();
  const states = Object.fromEntries(Object.keys(SOURCES).map((k) => [k, sourceState(k, current.sources[k], now, ASSET)]));
  renderHeader(current, states, now);
  if (error) document.getElementById('updated').append(t('. Uuendamine ebaõnnestus.', '. The update failed.'));
  const rows = betRows(current.sources.markets.data?.markets ?? [], now);
  renderSummary(current, states, rows, now);
  document.getElementById('land').classList.toggle('arrive', !drawn); // lehvik avaneb ainult lehe avamisel
  drawn = true;
  renderLand(current, states, now);
  renderExpectations(current, states, now);
  renderState(current, states);
  keepFocus(() => renderTouch(rows, states));
  renderBets(current, states, rows, now);
  renderLog(current.log);
  reveal();
}

load();
setInterval(load, RELOAD_MS);
