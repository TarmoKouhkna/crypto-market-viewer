// Varad, mille kohta leht on. dir on andmete alamkaust; Bitcoini andmed on juurkaustas, sest need olid enne.
const WEEK_LATE = 9 * 24; // tasuta andmed on seitse päeva hilinenud
export const ASSETS = {
  btc: {
    id: 'btc', dir: '', ticker: 'BTC', name: 'Bitcoin', slug: 'bitcoin',
    pair: 'BTC/USDT', binance: 'BTCUSDT',
    kraken: { pair: 'XBTUSD', key: 'XXBTZUSD', label: 'Kraken BTC/USD' },
    coingecko: 'bitcoin',
    metrics: { zScore: ['mvrv-zscore', 'mvrvZscore'], mvrv: ['mvrv', 'mvrv'], realizedCap: ['realized-cap', 'realizedCap'] },
    hours: {},
  },
  eth: {
    id: 'eth', dir: 'eth/', ticker: 'ETH', name: 'Ethereum', slug: 'ethereum',
    pair: 'ETH/USDT', binance: 'ETHUSDT',
    kraken: { pair: 'ETHUSD', key: 'XETHZUSD', label: 'Kraken ETH/USD' },
    coingecko: 'ethereum',
    metrics: { zScore: ['eth-mvrv-zscore', 'ethMvrvZscore'], mvrv: ['eth-mvrv', 'ethMvrv'], realizedCap: ['eth-realized-cap', 'ethRealizedCap'] },
    hours: { realizedCap: WEEK_LATE },
  },
};
