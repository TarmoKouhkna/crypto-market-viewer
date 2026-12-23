import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as f from '../lib/format.js';
import { setLang } from '../lib/lang.js';
import { sourceState } from '../lib/freshness.js';
import { summarySentence, expectationRows } from '../lib/summary.js';
import { landscape, SPLIT } from '../lib/landscape.js';
import { betHeadline } from '../lib/bets.js';
import { zone, parseHistory, chartSvg } from '../lib/zscore.js';

const PAGES = ['index.html', 'en/index.html', 'eth/index.html', 'en/eth/index.html'];
const plain = (s) => s.replace(/[\u00a0\u202f]/g, ' ');
const NOW = new Date('2026-12-22T07:10:00Z');

test('eesti vorming', () => {
  assert.equal(plain(f.usd(44750.4)), '44 750 $');
  assert.equal(plain(f.percent(0.572)), '57,2%');
  assert.equal(plain(f.change(-0.0209)), '−2,1%');
  assert.equal(plain(f.change(0.0209)), '+2,1%');
  assert.deepEqual([0.02, -0.02, 0.0001, -0.0001, null].map((x) => f.tone(f.change(x))), ['up', 'down', '', '', '']);
  assert.equal(plain(f.usdBillions(902378527748)), '902 mld $');
  assert.equal(f.decimal(-0.2065), '−0,21');
  assert.equal(f.dateTime('2026-12-22T07:03:00Z'), '22.12.2026 kell 09.03');
  assert.equal(f.dateTime('2026-07-01T07:03:00Z'), '01.07.2026 kell 10.03');
  assert.equal(f.plainDate('2026-12-15T00:00:00.000Z'), '15.12.2026');
  for (const fn of [f.usd, f.percent, f.change, f.decimal, f.usdBillions]) assert.equal(fn(null), 'puudub');
});

test('andmete vanus', () => {
  const at = (h) => new Date(NOW - h * 3600000).toISOString();
  const s = (name, h, ok = true) => sourceState(name, { ok, fetchedAt: at(h), data: { observedAt: at(h) } }, NOW).state;
  assert.equal(s('price', 1.9), 'ok');
  assert.equal(s('price', 2.1), 'stale');
  assert.equal(s('price', 1, false), 'failed');
  assert.equal(s('price', 3, false), 'stale');
  assert.equal(s('fearGreed', 47), 'ok');
  assert.equal(s('fearGreed', 49), 'stale');
  assert.equal(s('zScore', 24 * 8), 'ok');
  assert.equal(s('zScore', 24 * 10 + 1), 'stale');
  assert.equal(sourceState('price', { ok: false, fetchedAt: null, data: null }, NOW).state, 'missing');
  assert.equal(sourceState('fearGreed', { ok: true, fetchedAt: at(0), data: {} }, NOW).state, 'stale'); // aeg teadmata
});

test('kokkuvõtte reeglid', () => {
  const e = (median, up) => ({ median, up, resolvesAt: '2026-12-27T17:00:00Z' });
  const say = (change24h, expectation) => plain(summarySentence({ price: { value: 45000, change24h }, expectation, now: NOW }));
  assert.equal(say(-0.021, e(45100, 0.51)),
    'Hind on ööpäevaga langenud 2,1%. Ennustusturud ootavad, et 27.12.2026 kell 19.00 on hind umbes sama mis praegu. Tõusu ja langust peetakse peaaegu võrdselt tõenäoliseks.');
  assert.match(say(0.03, e(46350, 0.6)), /tõusnud 3,0%.*3,0% kõrgem\. Tõusu peetakse tõenäolisemaks kui langust/);
  assert.match(say(0.001, e(43650, 0.4)), /peaaegu paigal.*3,0% madalam\. Langust peetakse tõenäolisemaks kui tõusu/);
  assert.equal(say(null, e(null, null)), 'Kokkuvõtte jaoks ei ole praegu piisavalt värskeid andmeid.');
  assert.doesNotMatch(say(0.03, { ...e(46000, 0.6), resolvesAt: '2026-12-22T07:00:00Z' }), /ootavad/);
  assert.match(plain(summarySentence({ price: null, expectation: e(46000, 0.6), now: NOW })), /ei ole praegu piisavalt/);
});

test('Z-Score: tsoonid ja graafik ilma algandmeteta', () => {
  assert.match(zone(-0.2), /^madal/);
  assert.match(zone(0), /^ei madal ega kõrge/);
  assert.match(zone(7.1), /^kõrge/);
  const rows = Array.from({ length: 1455 }, (_, i) => ({ d: new Date(Date.UTC(2022, 11, 22 + i)).toISOString().slice(0, 10), mvrvZscore: 1.2345 + Math.sin(i / 90) }));
  const svg = chartSvg(parseHistory(rows), 340);
  const points = svg.match(/points="([^"]+)"/)[1].split(' ');
  assert.ok(points.length <= 297 && points.every((p) => /^\d+,\d+$/.test(p)));
  assert.ok(!svg.includes('NaN') && !svg.includes(String(rows[0].mvrvZscore)));
  assert.throws(() => parseHistory([]));
  assert.throws(() => parseHistory([{ d: '2026-01-01', mvrvZscore: 1 }, { d: '2026-01-02' }]));
});

test('leht: keelatud sõnad, turvalisus ja suhtelised teed', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const [app, css] = ['assets/app.js', 'assets/style.css'].map(read);
  const html = PAGES.map(read).join('');
  const text = html + app + read('lib/summary.js') + read('lib/format.js') + read('lib/zscore.js') + read('lib/freshness.js') + read('lib/bets.js') + read('lib/ranges.js');
  assert.doesNotMatch(text, /soovitus|parim panus|(?<!\p{L})kindel(?!\p{L})|(?<!\p{L})osta(?!\p{L})/iu);
  assert.doesNotMatch(text, /recommend|best bet|sure (?:bet|thing)|guarantee|\bbuy\b/i);
  assert.doesNotMatch(app, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  assert.match(html, /default-src 'none'/);
  assert.doesNotMatch(html + app, /(?:href|src)="?\//);
  assert.doesNotMatch(html + app, /polymarket\.com|kalshi/i);
  assert.ok([...css.matchAll(/url\(([^)]*)\)/g)].every((m) => /^"(fonts\/[\w-]+\.woff2|chevron\.svg)"$/.test(m[1])));
  assert.doesNotMatch(read('assets/theme.js'), /innerHTML|https?:/);
});

test('ootuste pealkiri vastab tegelikule tähtajale', () => {
  const e = (target, day, exact) => ({ target, resolvesAt: `2026-12-${day}T17:00:00.000Z`, exact });
  const labels = (x) => expectationRows(x).map((r) => r.label);
  const month = e('2026-12-31', 28, false);
  assert.deepEqual(labels({ today: e('2026-12-22', 22, true), weekEnd: e('2026-12-27', 27, true), monthEnd: month }), ['Täna', 'Nädala lõpp', 'Kuu lõpule lähim tähtaeg']);
  assert.deepEqual(labels({ today: e('2026-12-22', 23, false), weekEnd: null, monthEnd: null }), ['Lähim tähtaeg', 'Nädala lõpp', 'Kuu lõpp']);
  const sunday = expectationRows({ today: e('2026-12-27', 27, true), weekEnd: e('2026-12-27', 27, true), monthEnd: e('2026-12-31', 27, false) });
  assert.deepEqual(sunday.map((r) => [r.label, r.missing]), [['Täna ja nädala lõpp', ['2026-12-31']]]);
});

test('maastik: mõõtkava, puuduvad osad ja möödunud tähtaeg', () => {
  const time = '2026-12-22T07:00:00Z';
  const history = { from: '2026-11-22T00:00:00.000Z', closes: Array.from({ length: 31 }, (_, i) => 70000 - i * 800) };
  const e = (day, p10, median, p90) => ({ e: { resolvesAt: `2026-12-${day}T17:00:00.000Z`, p10, median, p90 } });
  const rows = [e(28, 40700, 45700, 50000), e(27, 41000, 45500, 49500), e(21, 1, 2, 3), e(26, null, 45000, 49000)];
  const make = (x) => landscape({ price: { value: 45482, history }, time, rows, now: NOW, ...x });
  const { spot, ridge, fan } = make({});
  assert.deepEqual([ridge.first, ridge.high, ridge.low, ridge.days], [70000, 70000, 45482, 30]);
  assert.equal(ridge.from, history.from);
  assert.equal(ridge.points.split(' ').length, 34);
  assert.ok(ridge.points.includes(` ${SPLIT}.00,${spot.toFixed(2)} `));
  assert.equal(fan.points.split(' ').length, 5); // möödunud ja puuduliku vahemikuga tähtaeg jääb välja
  assert.equal(fan.last.p90, 50000);
  assert.ok(fan.high < spot && spot < fan.low);
  assert.equal(make({ rows: [] }).fan, null);
  assert.equal(make({ price: { value: 45482 } }).ridge, null);
  assert.ok(Math.abs(make({ price: { value: 45482, history: null }, rows: [] }).spot - 57) < 1e-9);
  const calm = make({ price: { value: 45000, history: { ...history, closes: history.closes.map((_, i) => 45000 + (i % 2) * 90) } }, rows: [] });
  const ys = calm.ridge.points.split(' ').slice(1, -1).map((p) => Number(p.split(',')[1]));
  assert.ok(Math.max(...ys) - Math.min(...ys) < 1);
});

test('vastuse pealkiri ei luba rohkem kui andmed', () => {
  const n = (total, market) => ({ total, market });
  assert.equal(betHeadline(n(10, 0), 'ok'), 'Praegu ei tasu ära ükski panus.');
  assert.equal(betHeadline(n(10, 2), 'ok'), 'Erinevus, mida tasub kontrollida.');
  for (const [c, s] of [[n(10, 0), 'stale'], [n(0, 0), 'missing'], [n(0, 0), 'ok']]) assert.equal(betHeadline(c, s), 'Praegu ei saa vastata.');
});

test('inglise keel: vorming, laused ja puuduvad väärtused', (c) => {
  setLang('en');
  c.after(() => setLang('et'));
  assert.equal(f.usd(44750.4), '$44,750');
  assert.equal(f.change(-0.0209), '−2.1%');
  assert.equal(f.price(0.655), '65.5¢');
  assert.equal(plain(f.usdBillions(902378527748)), '$902 bn');
  assert.equal(f.dateTime('2026-12-22T07:03:00Z'), '22 Dec 2026, 09:03');
  assert.equal(f.plainDate('2026-02-01'), '1 Feb 2026');
  for (const fn of [f.usd, f.percent, f.change, f.decimal, f.usdBillions]) assert.equal(fn(null), 'not available');
  const e = (median, up) => ({ median, up, resolvesAt: '2026-12-27T17:00:00Z' });
  assert.equal(summarySentence({ price: { value: 45000, change24h: -0.021 }, expectation: e(46350, 0.4), now: NOW }),
    'The price has fallen 2.1% in 24 hours. By 27 Dec 2026, 19:00, prediction markets expect a level 3.0% above the current price and see a fall as more likely than a rise.');
  assert.equal(betHeadline({ total: 10, market: 0 }, 'ok'), 'No bet pays off right now.');
});

test('kõik lehed on sama ehitusega, erinevad ainult keel ja vara', () => {
  const pages = PAGES.map((p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));
  const skeleton = (html) => [...html.replace(/<link rel="alternate"[^>]*>/g, '').matchAll(/<(\/?[a-z][a-z0-9]*)([^>]*)>/g)]
    .map(([, tag, attrs]) => [tag, ...[...attrs.matchAll(/\b(id|class|value|type|for|aria-labelledby|http-equiv)="([^"]*)"/g)].map((m) => m[0])].join(' '));
  const csp = (html) => html.match(/default-src[^"]*/)[0];
  pages.forEach((html, i) => {
    assert.deepEqual(skeleton(html), skeleton(pages[0]), PAGES[i]);
    assert.equal(csp(html), csp(pages[0]));
    const [english, ethereum] = [PAGES[i].startsWith('en/'), PAGES[i].includes('eth/')];
    assert.match(html, new RegExp(`<html lang="${english ? 'en' : 'et'}"${ethereum ? ' data-asset="eth"' : ''}>`));
    if (english) assert.doesNotMatch(html.replace('Eesti keeles', ''), /[äöüõšž]/i);
    // Iga suhteline viide peab viima olemasoleva failini.
    for (const [, url] of html.matchAll(/(?:href|src)="(?!https:|#)([^"]+)"/g)) {
      const target = new URL(url.endsWith('/') ? `${url}index.html` : url, new URL(`../${PAGES[i]}`, import.meta.url));
      assert.ok(existsSync(target), `${PAGES[i]}: ${url}`);
    }
  });
});
