// Suurim ostu- ja müügihinna vahe, mille juures turgu veel koondarvutustes kasutatakse.
export const MAX_SPREAD = 0.05;
// Üksiku panuse juures loeb ka suhe: vahe võib olla kuni pool väiksema poole tõenäosusest: 2 ¢ ja 6 ¢ vahel ei ütle keskmine 4% midagi.
const MAX_RELATIVE = 0.5;
const TINY_SPREAD = 0.005;

const validPrice = (x) => typeof x === 'number' && x > 0 && x < 1;

/**
 * Tõenäosus = parima ostu- ja müügihinna keskmine.
 * Puuduva poole korral on probability null: puuduvat hinda ei oletata.
 */
export function quote(bid, ask) {
  const b = validPrice(bid) ? bid : null;
  const a = validPrice(ask) ? ask : null;
  if (b === null || a === null || b > a) {
    return { bid: b, ask: a, probability: null, spread: null, liquid: false };
  }
  const spread = a - b;
  const probability = (a + b) / 2;
  const limit = Math.min(MAX_SPREAD, Math.max(TINY_SPREAD, MAX_RELATIVE * Math.min(probability, 1 - probability)));
  return { bid: b, ask: a, probability, spread, liquid: spread <= limit + 1e-9 };
}

/** "Ei" poole hinnad samast raamatust: "ei" müügihind = 1 - "jah" ostuhind. */
export function oppositeQuote(q) {
  const flip = (x) => (x === null ? null : Number((1 - x).toFixed(6)));
  return quote(flip(q.ask), flip(q.bid));
}

/** Kas keskmine sobib redelisse ja logisse: seal loeb viga protsendipunktides, mitte tõenäosuse suhtes. */
export const narrow = (q) => q.spread !== null && q.spread <= MAX_SPREAD + 1e-9;
