/**
 * Stock data service.
 *
 * Uses Yahoo Finance v8 chart API (no key required) with a fallback
 * to locally generated mock data so the app is always demonstrable.
 */

const YAHOO_BASE = 'https://query1.finance.yahoo.com/v8/finance/chart';

/**
 * Fetch daily OHLCV candles from Yahoo Finance.
 *
 * @param {string} symbol - Ticker symbol (e.g. "AAPL")
 * @param {string} range  - "3mo", "6mo", "1y", "2y"
 * @returns {Promise<Array>} candles sorted oldest-first
 */
export async function fetchStockData(symbol, range = '1y') {
  try {
    const url = `${YAHOO_BASE}/${symbol}?interval=1d&range=${range}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'TurtleTrader/1.0' },
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = await res.json();
    const result = json?.chart?.result?.[0];
    if (!result) throw new Error('No data in response');

    const timestamps = result.timestamp;
    const quote = result.indicators.quote[0];

    const candles = [];
    for (let i = 0; i < timestamps.length; i++) {
      if (quote.close[i] == null) continue;
      candles.push({
        date: new Date(timestamps[i] * 1000).toISOString().split('T')[0],
        open: +quote.open[i]?.toFixed(2) || 0,
        high: +quote.high[i]?.toFixed(2) || 0,
        low: +quote.low[i]?.toFixed(2) || 0,
        close: +quote.close[i]?.toFixed(2) || 0,
        volume: quote.volume[i] || 0,
        symbol,
      });
    }

    return candles;
  } catch (err) {
    console.warn(`Yahoo fetch failed for ${symbol}: ${err.message}. Using mock data.`);
    return generateMockData(symbol);
  }
}

/**
 * Fetch a real-time quote (last price + change).
 */
export async function fetchQuote(symbol) {
  try {
    const url = `${YAHOO_BASE}/${symbol}?interval=1d&range=5d`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'TurtleTrader/1.0' },
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    if (!meta) throw new Error('No meta');

    return {
      symbol,
      price: +meta.regularMarketPrice?.toFixed(2),
      previousClose: +meta.chartPreviousClose?.toFixed(2),
      change: +(meta.regularMarketPrice - meta.chartPreviousClose).toFixed(2),
      changePercent: +(
        ((meta.regularMarketPrice - meta.chartPreviousClose) / meta.chartPreviousClose) *
        100
      ).toFixed(2),
      marketState: meta.currentTradingPeriod?.regular ? 'REGULAR' : 'CLOSED',
    };
  } catch {
    return generateMockQuote(symbol);
  }
}

/**
 * Batch fetch quotes for a watchlist.
 */
export async function fetchBatchQuotes(symbols) {
  const results = await Promise.allSettled(symbols.map((s) => fetchQuote(s)));
  return results
    .filter((r) => r.status === 'fulfilled')
    .map((r) => r.value);
}

// ---------------------------------------------------------------------------
// Mock data generator (deterministic per symbol so the UI is always usable)
// ---------------------------------------------------------------------------

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

const MOCK_BASE_PRICES = {
  AAPL: 195, MSFT: 420, GOOGL: 175, AMZN: 185, NVDA: 880,
  META: 505, TSLA: 245, JPM: 195, V: 280, WMT: 170,
  XOM: 105, UNH: 530, MA: 460, PG: 165, HD: 370,
  CVX: 155, MRK: 125, ABBV: 175, KO: 62, PEP: 175,
};

function generateMockData(symbol, days = 300) {
  const base = MOCK_BASE_PRICES[symbol] || 100 + hashCode(symbol) % 400;
  const rand = seededRandom(hashCode(symbol));
  const candles = [];

  let price = base;
  const now = new Date();

  for (let i = days; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    // Skip weekends
    if (date.getDay() === 0 || date.getDay() === 6) continue;

    const change = (rand() - 0.48) * price * 0.025; // slight upward bias
    price = Math.max(price + change, price * 0.5);

    const dayVolatility = rand() * price * 0.02;
    const open = +(price + (rand() - 0.5) * dayVolatility).toFixed(2);
    const close = +price.toFixed(2);
    const high = +(Math.max(open, close) + rand() * dayVolatility).toFixed(2);
    const low = +(Math.min(open, close) - rand() * dayVolatility).toFixed(2);
    const volume = Math.floor(5000000 + rand() * 30000000);

    candles.push({ date: date.toISOString().split('T')[0], open, high, low, close, volume, symbol });
  }

  return candles;
}

function generateMockQuote(symbol) {
  const data = generateMockData(symbol, 5);
  const last = data[data.length - 1];
  const prev = data[data.length - 2];
  return {
    symbol,
    price: last.close,
    previousClose: prev.close,
    change: +(last.close - prev.close).toFixed(2),
    changePercent: +(((last.close - prev.close) / prev.close) * 100).toFixed(2),
    marketState: 'REGULAR',
  };
}
