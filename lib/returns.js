/**
 * Polymarketi võtja tasu dollarites ühe osaku kohta: feeRate * p * (1 - p).
 * Allikas: https://docs.polymarket.com/trading/fees (kontrollitud 22.12.2026).
 * Määr tuleb turu enda väljast feeSchedule. Tundmatu tasustruktuur annab null-i, mitte nulltasu.
 */
export function polymarketFeePerShare(price, market) {
  if (market.feesEnabled === false) return 0;
  const s = market.feeSchedule;
  if (market.feesEnabled !== true || !s || typeof s.rate !== 'number' || s.exponent !== 1) return null;
  return s.rate * price * (1 - price);
}

/** Oodatav tulu panustatud ühiku kohta: p / hind - 1, millest on maha arvatud tasu. */
export function expectedReturn(p, ask, feePerShare) {
  if (p === null || ask === null || feePerShare === null) return null;
  return p / ask - 1 - feePerShare / ask;
}

/** Panuse arvud, kui osakuid ostetakse stake dollari eest ja tasu lisandub sellele. */
export function payoff(ask, feePerShare, stake = 100) {
  if (ask === null || feePerShare === null) return null;
  const fee = (stake / ask) * feePerShare;
  return { win: stake / ask - stake - fee, loss: stake + fee, fee };
}
