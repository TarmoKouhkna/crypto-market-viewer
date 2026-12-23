// MVRV Z-Score'i tsoonid ja graafik. Graafik on valmis pilt: BGeometricsi tingimused ei luba
// ajaloo andmefaili avaldada, seega ümardatakse punktid piksliteni ja arvud ise lehele ei jõua.
import { decimal } from './format.js';
import { t } from './lang.js';

export const LOW = 0;
export const HIGH = 7;
export function zone(z) {
  if (z < LOW) return t('madal tsoon (alla 0)', 'low zone (below 0)');
  return z > HIGH ? t('kõrge tsoon (üle 7)', 'high zone (above 7)') : t('ei madal ega kõrge (0 kuni 7)', 'neither low nor high (0 to 7)');
}

// Pilt tehakse kogumisel eesti keeles; ingliskeelne leht vahetab need sildid ise.
export const REF_LABELS = { 'alla 0: madal': 'below 0: low', 'üle 7: kõrge': 'above 7: high' };

export function parseHistory(rows, field = 'mvrvZscore') {
  if (!Array.isArray(rows) || rows.length < 2) throw new Error('Z-Score ajalugu puudub');
  const out = rows.map((r) => {
    if (!/^\d{4}-\d\d-\d\d$/.test(r.d) || typeof r[field] !== 'number') throw new Error('Z-Score rida on vigane');
    return { time: Date.parse(r.d), z: r[field] };
  });
  return out.sort((a, b) => a.time - b.time);
}

/** SVG tekst etteantud laiusega; kirja suurus on pikslites, seega kitsa ekraani jaoks tehakse eraldi pilt. */
export function chartSvg(history, width) {
  const height = 240;
  const box = { left: 30, right: width - 14, top: 14, bottom: height - 24 };
  const values = history.map((h) => h.z);
  const yMin = Math.min(-1, Math.floor(Math.min(...values)));
  const yMax = Math.max(HIGH + 1, Math.ceil(Math.max(...values)));
  const [t0, t1] = [history[0].time, history.at(-1).time];
  const x = (t) => Math.round(box.left + ((t - t0) / (t1 - t0)) * (box.right - box.left));
  const y = (z) => Math.round(box.bottom - ((z - yMin) / (yMax - yMin)) * (box.bottom - box.top));

  // Üks punkt piksliveeru kohta.
  const columns = new Map(history.map((h) => [x(h.time), y(h.z)]));
  const line = [...columns].map(([px, py]) => `${px},${py}`).join(' ');

  const grid = [2, 4, 6].map((v) => `<line class="g" x1="${box.left}" x2="${box.right}" y1="${y(v)}" y2="${y(v)}"/>`
    + `<text x="${box.left - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const refs = [LOW, HIGH].map((v, i) => [v, Object.keys(REF_LABELS)[i]]).map(([v, label]) =>
    `<line class="r" x1="${box.left}" x2="${box.right}" y1="${y(v)}" y2="${y(v)}"/>`
    + `<text x="${box.left - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`
    + `<text x="${box.left + 4}" y="${v === LOW ? y(v) + 15 : y(v) - 5}">${label}</text>`).join('');
  const years = [];
  for (let year = new Date(t0).getUTCFullYear() + 1; Date.UTC(year, 0, 1) <= t1; year++) {
    const px = x(Date.UTC(year, 0, 1));
    if (px < box.right - 16) years.push(`<text x="${px}" y="${height - 6}" text-anchor="middle">${year}</text>`);
  }
  const last = history.at(-1);
  const [ex, ey] = [x(last.time), y(last.z)];
  // Silt joone viimase lõigu kohale, et need ei kattuks.
  const labelY = Math.min(...[...columns].filter(([px]) => px >= ex - 38).map(([, py]) => py)) - 9;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + '<style>text{font:12px system-ui,sans-serif;fill:#5c6169}.g{stroke:#e3e5e8}.r{stroke:#5c6169;stroke-width:1.5;stroke-dasharray:6 4}'
    + '.l{fill:none;stroke:#257de0;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.d{fill:#257de0;stroke:#fff;stroke-width:2}.v{font-weight:600;fill:#17191c}'
    + '@media(prefers-color-scheme:dark){text{fill:#a3a9b1}.g{stroke:#33373c}.r{stroke:#a3a9b1}.l{stroke:#338ced}.d{fill:#338ced;stroke:#1b1d20}.v{fill:#eff1f3}}</style>'
    + `${grid}${refs}${years.join('')}<polyline class="l" points="${line}"/><circle class="d" cx="${ex}" cy="${ey}" r="5"/>`
    + `<text class="v" x="${ex}" y="${labelY}" text-anchor="end">${decimal(last.z)}</text></svg>`;
}
