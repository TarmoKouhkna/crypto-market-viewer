// Turu ootuste vahemikud ühel mõõtkaval, et ebakindluse kasv oleks silmaga võrreldav. Kohad on protsentides.
const known = (e) => [e?.p10, e?.median, e?.p90].every((v) => typeof v === 'number');

/** Iga rea riba või null, kui vahemik ei ole täielik. Puuduvat piiri ei joonistata. */
export function rangeBars(expectations, spot) {
  const full = expectations.filter(known);
  const values = [...full.flatMap((e) => [e.p10, e.p90]), ...(typeof spot === 'number' ? [spot] : [])];
  const [lo, hi] = [Math.min(...values), Math.max(...values)];
  if (!full.length || hi <= lo) return expectations.map(() => null);
  const at = (v) => ((v - lo) / (hi - lo)) * 100;
  return expectations.map((e) => (known(e)
    ? { left: at(e.p10), width: at(e.p90) - at(e.p10), median: at(e.median), spot: typeof spot === 'number' ? at(spot) : null } : null));
}
