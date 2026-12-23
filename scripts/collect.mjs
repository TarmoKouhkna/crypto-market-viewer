// Kogub iga vara andmed ja kirjutab kausta (Ethereumil alamkaust eth/):
//   <väljund>/latest.json                 lehe andmed, ka iga allika viimane hea väärtus
//   <väljund>/charts/zscore-*.svg         Z-Score graafik valmis pildina
//   <väljund>/history/YYYY-MM.jsonl       koondnäitajad, ainult lisamine
//   <väljund>/log/forecasts-YYYY-MM.jsonl prognoosid, ainult lisamine
//   <väljund>/log/outcomes-YYYY-MM.jsonl  tegelikud tulemused, ainult lisamine
// Kasutus: node scripts/collect.mjs <väljund> [--fail=allikas,allikas]
import { appendFile, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ASSETS } from '../lib/assets.js';
import * as c from '../lib/collect.js';
import { accuracy } from '../lib/accuracy.js';
import { parseHistory, chartSvg } from '../lib/zscore.js';

const GAMMA = 'https://gamma-api.polymarket.com';
const BINANCE = 'https://data-api.binance.vision/api/v3/klines?symbol=';
const KRAKEN = 'https://api.kraken.com/0/public/OHLC?pair=';
const BGEOMETRICS = 'https://bitcoin-data.com/v1';
const PUELL = ['puell-multiple', 'puellMultiple'];
const PAGE = 100;
const MAX_PAGES = 20;

/** Kordab 429, 5xx ja võrguvea korral kasvava pausiga. */
export async function getJson(url, { fetchFn = fetch, tries = 3, delay = 1500 } = {}) {
  for (let attempt = 1; ; attempt++) {
    let error;
    let retry = true;
    try {
      const res = await fetchFn(url, { signal: AbortSignal.timeout(20000), headers: { accept: 'application/json' } });
      if (res.ok) return await res.json();
      error = new Error(`${new URL(url).host}: HTTP ${res.status}`);
      retry = res.status === 429 || res.status >= 500;
    } catch (cause) {
      error = new Error(`${new URL(url).host}: ${cause.cause?.code ?? cause.name}`);
    }
    if (!retry || attempt >= tries) throw error;
    await new Promise((r) => setTimeout(r, delay * 2 ** (attempt - 1)));
  }
}

async function readLines(dir, prefix) {
  const names = (await readdir(dir).catch((e) => { if (e.code === 'ENOENT') return []; throw e; }))
    .filter((n) => n.startsWith(prefix) && n.endsWith('.jsonl')).sort();
  const texts = await Promise.all(names.map((n) => readFile(join(dir, n), 'utf8')));
  return texts.flatMap((t) => t.split('\n').filter(Boolean).map((l) => JSON.parse(l)));
}

async function appendLines(file, rows) {
  if (rows.length) await appendFile(file, rows.map((r) => `${JSON.stringify(r)}\n`).join(''));
}

export async function collect({ out: root, now = new Date(), get = getJson, fail = [], asset = ASSETS.btc, shared = {} }) {
  const out = join(root, asset.dir);
  const nowIso = now.toISOString();
  const month = nowIso.slice(0, 7);
  await Promise.all(['history', 'log', 'charts'].map((d) => mkdir(join(out, d), { recursive: true })));
  const previous = await readFile(join(out, 'latest.json'), 'utf8').then(JSON.parse)
    .catch((e) => { if (e.code === 'ENOENT') return null; throw e; });

  /** Allika tõrge ei peata tööd: alles jääb viimane hea väärtus koos selle ajaga. */
  async function source(name, load) {
    const old = previous?.sources?.[name];
    try {
      if (fail.includes(name)) throw new Error('välja lülitatud katseks');
      return { ok: true, fetchedAt: nowIso, error: null, data: await load() };
    } catch (e) {
      console.warn(`HOIATUS ${asset.id} ${name}: ${e.message}`);
      return { ok: false, fetchedAt: old?.fetchedAt ?? null, error: e.message, data: old?.data ?? null };
    }
  }

  /** Pikad küünlad on ainult tipu jaoks: nende tõrge ei tohi hinda ära võtta. */
  const longCandles = async (load) => {
    try { return await load(); } catch (e) {
      console.warn(`HOIATUS ${asset.id} hinnatipp: ${e.message}`);
      return null;
    }
  };

  let hourly = null; // ainult Binance: puudutusturud lahenevad selle järgi
  const loadPrice = async () => {
    try {
      if (fail.includes('binance')) throw new Error('välja lülitatud katseks');
      const [h, d, long] = await Promise.all([get(`${BINANCE}${asset.binance}&interval=1h&limit=1000`), get(`${BINANCE}${asset.binance}&interval=1d&limit=1000`),
        longCandles(async () => c.parseBinance(await get(`${BINANCE}${asset.binance}&interval=1M&limit=1000`)))]);
      const candles = c.parseBinance(h);
      const price = c.buildPrice({ source: `Binance ${asset.pair}`, hourly: candles, daily: c.parseBinance(d), long }, now);
      hourly = candles;
      return price;
    } catch (e) {
      console.warn(`HOIATUS ${asset.id} binance: ${e.message}; kasutan Krakenit`);
      const h = await get(`${KRAKEN}${asset.kraken.pair}&interval=60`);
      const d = await get(`${KRAKEN}${asset.kraken.pair}&interval=1440`);
      const long = await longCandles(async () => c.parseKraken(await get(`${KRAKEN}${asset.kraken.pair}&interval=10080`), asset.kraken.key));
      return c.buildPrice({ source: asset.kraken.label, hourly: c.parseKraken(h, asset.kraken.key), daily: c.parseKraken(d, asset.kraken.key), long }, now);
    }
  };

  // BGeometrics lubab 15 päringut päevas ja andmed on päevased: üks edukas päring päevas,
  // tõrke järel uus katse kõige varem kahe tunni pärast.
  const daily = async (name, load) => {
    const old = previous?.sources?.[name];
    const recent = old?.triedAt && now - Date.parse(old.triedAt) < 2 * 3600000;
    if (old && !fail.includes(name) && (recent || (old.ok && old.triedAt?.slice(0, 10) === nowIso.slice(0, 10)))) return old;
    return { ...await source(name, load), triedAt: nowIso };
  };

  const metric = ([path, field]) => async () => c.parseMetric(await get(`${BGEOMETRICS}/${path}/last`), field);
  const loadZScore = async () => {
    const [path, field] = asset.metrics.zScore;
    const history = parseHistory(await get(`${BGEOMETRICS}/${path}`), field);
    for (const width of [340, 720]) await writeFile(join(out, 'charts', `zscore-${width}.svg`), chartSvg(history, width));
    const values = history.map((h) => h.z);
    return {
      value: history.at(-1).z,
      observedAt: new Date(history.at(-1).time).toISOString(),
      from: new Date(history[0].time).toISOString(),
      min: Math.min(...values),
      max: Math.max(...values),
    };
  };

  const loadEvents = async () => {
    const events = new Map();
    for (let page = 0; page < MAX_PAGES; page++) {
      const rows = await get(`${GAMMA}/events?tag_slug=${asset.slug}&closed=false&active=true&limit=${PAGE}&offset=${page * PAGE}`);
      if (!Array.isArray(rows)) throw new Error('Polymarketi vastus ei ole loend');
      rows.forEach((e) => events.set(e.id, e));
      if (rows.length < PAGE) return [...events.values()];
    }
    throw new Error('Polymarketi loend on oodatust pikem');
  };

  const [price, fearGreed, marketCap, zScore, mvrv, realizedCap, puell] = await Promise.all([
    source('price', loadPrice),
    source('fearGreed', async () => c.parseFearGreed(await get('https://api.alternative.me/fng/?limit=1'))),
    source('marketCap', async () => c.parseMarketCap(await get(`https://api.coingecko.com/api/v3/simple/price?ids=${asset.coingecko}&vs_currencies=usd&include_market_cap=true&include_last_updated_at=true`), asset.coingecko)),
    daily('zScore', loadZScore),
    daily('mvrv', metric(asset.metrics.mvrv)),
    daily('realizedCap', metric(asset.metrics.realizedCap)),
    shared.puell ?? daily('puell', metric(PUELL)), // ainult Bitcoini kohta, seega üks päring kahe vara peale
  ]);
  const freshPrice = price.ok ? price.data : null;
  const markets = await source('markets', async () => {
    const built = c.buildMarkets(await loadEvents(), { price: freshPrice, hourly, now, asset });
    // Reeglitekstid korduvad: turu juures on ainult viide.
    const rules = [...new Set(built.markets.map((m) => m.rules))];
    return { ...built, rules, markets: built.markets.map((m) => ({ ...m, rules: rules.indexOf(m.rules) })) };
  });

  const snapshot = {
    version: 1,
    generatedAt: nowIso,
    sources: { price, fearGreed, marketCap, zScore, mvrv, realizedCap, puell, markets },
    expectations: markets.ok ? c.buildExpectations(markets.data.markets, freshPrice?.value ?? null, now) : previous?.expectations ?? null,
  };

  const logDir = join(out, 'log');
  const [forecasts, outcomes] = await Promise.all([readLines(logDir, 'forecasts-'), readLines(logDir, 'outcomes-')]);
  if (markets.ok && freshPrice && c.shouldLog(forecasts, now)) {
    const rows = c.forecastRows(markets.data.markets, now);
    await appendLines(join(logDir, `forecasts-${month}.jsonl`), rows);
    forecasts.push(...rows);
    console.log(`${asset.id}: prognoose lisatud: ${rows.length}`);
  }
  const activeIds = markets.ok ? new Set(markets.data.markets.map((m) => m.id)) : null;
  const pending = c.pendingOutcomes(forecasts, outcomes, activeIds, now);
  try {
    for (let i = 0; i < pending.length; i += 50) {
      const raw = await get(`${GAMMA}/markets?closed=true&limit=100&${pending.slice(i, i + 50).map((id) => `id=${encodeURIComponent(id)}`).join('&')}`);
      const rows = raw.map((r) => c.outcomeRow(r, now)).filter(Boolean);
      await appendLines(join(logDir, `outcomes-${month}.jsonl`), rows);
      outcomes.push(...rows);
      console.log(`${asset.id}: tulemusi lisatud: ${rows.length}`);
    }
  } catch (e) {
    console.warn(`HOIATUS ${asset.id} tulemused: ${e.message}`); // järgmine käivitus proovib uuesti
  }

  snapshot.log = accuracy(forecasts, outcomes, now);

  await appendLines(join(out, 'history', `${month}.jsonl`), [c.historyRow(snapshot)]);
  await writeFile(join(out, 'latest.json.tmp'), JSON.stringify(snapshot));
  await rename(join(out, 'latest.json.tmp'), join(out, 'latest.json'));
  return snapshot;
}

/** Varad üksteise järel. Teise vara ootamatu viga ei peata tööd, Bitcoini oma peatab: siis jääb leht muutmata. */
export async function collectAll(options) {
  const snapshots = {};
  for (const asset of Object.values(ASSETS)) {
    try {
      const s = await collect({ ...options, asset, shared: { puell: snapshots.btc?.sources.puell } });
      snapshots[asset.id] = s;
      for (const [name, x] of Object.entries(s.sources)) console.log(`${x.ok ? 'OK  ' : 'VIGA'} ${asset.id} ${name} ${x.error ?? ''}`);
      console.log(`${asset.id}: turge ${s.sources.markets.data?.markets.length ?? 0}, välja jäetud: ${JSON.stringify(s.sources.markets.data?.skipped)}`);
    } catch (e) {
      if (asset === ASSETS.btc) throw e;
      console.warn(`::warning::${asset.id}: ${e.message}`);
    }
  }
  return { snapshots, failed: Object.values(snapshots).every((s) => Object.values(s.sources).every((x) => !x.ok)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [out, ...flags] = process.argv.slice(2);
  if (!out) throw new Error('Kasutus: node scripts/collect.mjs <väljund> [--fail=allikas]');
  const fail = flags.find((f) => f.startsWith('--fail='))?.slice(7).split(',') ?? [];
  const { failed } = await collectAll({ out, fail });
  if (failed) process.exitCode = 1;
}
