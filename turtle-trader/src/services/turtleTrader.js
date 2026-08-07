/**
 * Turtle Trader Strategy Implementation
 *
 * The original Turtle Trading system by Richard Dennis uses:
 *   - System 1: 20-day breakout entry, 10-day breakout exit
 *   - System 2: 55-day breakout entry, 20-day breakout exit
 *   - Position sizing based on ATR (Average True Range)
 *   - Pyramiding: add up to 4 units at 0.5 ATR intervals
 *   - Stop loss: 2 ATR from entry
 */

/**
 * Calculate the True Range for a single bar.
 */
function trueRange(high, low, prevClose) {
  return Math.max(high - low, Math.abs(high - prevClose), Math.abs(low - prevClose));
}

/**
 * Calculate Average True Range over `period` bars.
 * Returns an array of ATR values aligned to the input (NaN for insufficient data).
 */
export function calculateATR(candles, period = 20) {
  const atr = new Array(candles.length).fill(NaN);
  if (candles.length < period + 1) return atr;

  // First ATR is simple average of true ranges
  let sum = 0;
  for (let i = 1; i <= period; i++) {
    sum += trueRange(candles[i].high, candles[i].low, candles[i - 1].close);
  }
  atr[period] = sum / period;

  // Subsequent ATR uses exponential smoothing
  for (let i = period + 1; i < candles.length; i++) {
    const tr = trueRange(candles[i].high, candles[i].low, candles[i - 1].close);
    atr[i] = (atr[i - 1] * (period - 1) + tr) / period;
  }

  return atr;
}

/**
 * Calculate Donchian Channel (highest high / lowest low over N periods).
 * Returns { upper: [], lower: [], middle: [] }
 */
export function calculateDonchianChannel(candles, period) {
  const upper = new Array(candles.length).fill(NaN);
  const lower = new Array(candles.length).fill(NaN);
  const middle = new Array(candles.length).fill(NaN);

  for (let i = period - 1; i < candles.length; i++) {
    let highMax = -Infinity;
    let lowMin = Infinity;
    for (let j = i - period + 1; j <= i; j++) {
      if (candles[j].high > highMax) highMax = candles[j].high;
      if (candles[j].low < lowMin) lowMin = candles[j].low;
    }
    upper[i] = highMax;
    lower[i] = lowMin;
    middle[i] = (highMax + lowMin) / 2;
  }

  return { upper, lower, middle };
}

/**
 * Calculate N-day rate of change (momentum).
 */
export function calculateMomentum(candles, period = 20) {
  const momentum = new Array(candles.length).fill(NaN);
  for (let i = period; i < candles.length; i++) {
    momentum[i] = ((candles[i].close - candles[i - period].close) / candles[i - period].close) * 100;
  }
  return momentum;
}

/**
 * Turtle Trader position size: how many shares per unit.
 *
 * Unit = (accountRisk% * accountSize) / (ATR * dollarPerPoint)
 * For stocks, dollarPerPoint = 1, so Unit = riskPerTrade / ATR
 */
export function calculatePositionSize(accountSize, riskPercent, currentATR, sharePrice) {
  if (!currentATR || currentATR <= 0 || !sharePrice || sharePrice <= 0) return 0;
  const dollarRisk = accountSize * (riskPercent / 100);
  const shares = Math.floor(dollarRisk / (2 * currentATR));
  const maxSharesByCapital = Math.floor((accountSize * 0.25) / sharePrice); // max 25% of account per position
  return Math.max(1, Math.min(shares, maxSharesByCapital));
}

/**
 * Full Turtle Trader analysis for a stock.
 *
 * @param {Array} candles - Array of { date, open, high, low, close, volume }
 * @param {Object} config - Strategy configuration
 * @returns {Object} Analysis result with signals, levels, and recommendations
 */
export function analyzeTurtleSignals(candles, config = {}) {
  const {
    entryPeriod = 20,    // System 1 entry: 20-day breakout
    exitPeriod = 10,     // System 1 exit: 10-day low
    longEntryPeriod = 55, // System 2 entry: 55-day breakout
    longExitPeriod = 20,  // System 2 exit: 20-day low
    atrPeriod = 20,
    accountSize = 100000,
    riskPercent = 1,
    maxPyramidUnits = 4,
  } = config;

  if (!candles || candles.length < longEntryPeriod + 1) {
    return { error: 'Insufficient data for analysis' };
  }

  const atr = calculateATR(candles, atrPeriod);
  const entryChannel = calculateDonchianChannel(candles, entryPeriod);
  const exitChannel = calculateDonchianChannel(candles, exitPeriod);
  const longEntryChannel = calculateDonchianChannel(candles, longEntryPeriod);
  const longExitChannel = calculateDonchianChannel(candles, longExitPeriod);
  const momentum = calculateMomentum(candles, 20);

  const latest = candles.length - 1;
  const currentPrice = candles[latest].close;
  const currentATR = atr[latest];
  const prevATR = atr[latest - 1];

  // Current Donchian levels
  const sys1EntryUpper = entryChannel.upper[latest];
  const sys1EntryLower = entryChannel.lower[latest];
  const sys1ExitLower = exitChannel.lower[latest];
  const sys2EntryUpper = longEntryChannel.upper[latest];
  const sys2EntryLower = longEntryChannel.lower[latest];
  const sys2ExitLower = longExitChannel.lower[latest];

  // Determine current signal
  let signal = 'HOLD';
  let signalStrength = 0; // -100 to 100
  let signalDetails = '';

  // Check for breakout signals
  const sys1Breakout = currentPrice > entryChannel.upper[latest - 1];
  const sys2Breakout = currentPrice > longEntryChannel.upper[latest - 1];
  const sys1ExitBreak = currentPrice < exitChannel.lower[latest - 1];
  const sys2ExitBreak = currentPrice < longExitChannel.lower[latest - 1];

  if (sys2Breakout) {
    signal = 'STRONG_BUY';
    signalStrength = 90;
    signalDetails = `Price broke above 55-day high ($${longEntryChannel.upper[latest - 1]?.toFixed(2)})`;
  } else if (sys1Breakout) {
    signal = 'BUY';
    signalStrength = 70;
    signalDetails = `Price broke above 20-day high ($${entryChannel.upper[latest - 1]?.toFixed(2)})`;
  } else if (sys2ExitBreak) {
    signal = 'STRONG_SELL';
    signalStrength = -90;
    signalDetails = `Price broke below 20-day low ($${longExitChannel.lower[latest - 1]?.toFixed(2)})`;
  } else if (sys1ExitBreak) {
    signal = 'SELL';
    signalStrength = -70;
    signalDetails = `Price broke below 10-day low ($${exitChannel.lower[latest - 1]?.toFixed(2)})`;
  } else {
    // Price is within the channel - evaluate position
    const channelWidth = sys1EntryUpper - sys1EntryLower;
    const posInChannel = channelWidth > 0
      ? (currentPrice - sys1EntryLower) / channelWidth
      : 0.5;

    if (posInChannel > 0.8) {
      signal = 'NEAR_BREAKOUT';
      signalStrength = 40;
      signalDetails = `Price near 20-day high, potential breakout above $${sys1EntryUpper?.toFixed(2)}`;
    } else if (posInChannel < 0.2) {
      signal = 'NEAR_BREAKDOWN';
      signalStrength = -40;
      signalDetails = `Price near 20-day low, risk of breakdown below $${sys1EntryLower?.toFixed(2)}`;
    } else {
      signal = 'HOLD';
      signalStrength = 0;
      signalDetails = 'Price within Donchian Channel, no breakout signal';
    }
  }

  // Position sizing
  const unitSize = calculatePositionSize(accountSize, riskPercent, currentATR, currentPrice);

  // Pyramid levels (add at each 0.5 * ATR above entry)
  const pyramidLevels = [];
  if (signal === 'BUY' || signal === 'STRONG_BUY' || signal === 'NEAR_BREAKOUT') {
    const entryPrice = signal === 'NEAR_BREAKOUT' ? sys1EntryUpper : currentPrice;
    for (let i = 0; i < maxPyramidUnits; i++) {
      pyramidLevels.push({
        level: i + 1,
        price: +(entryPrice + i * 0.5 * currentATR).toFixed(2),
        shares: unitSize,
        action: i === 0 ? 'Initial Entry' : `Add Unit ${i + 1}`,
      });
    }
  }

  // Stop loss: 2 ATR below entry
  const stopLoss = +(currentPrice - 2 * currentATR).toFixed(2);

  // Key price levels
  const buyPrice = +sys1EntryUpper?.toFixed(2);
  const strongBuyPrice = +sys2EntryUpper?.toFixed(2);
  const sellPrice = +sys1ExitLower?.toFixed(2);
  const strongSellPrice = +sys2ExitLower?.toFixed(2);
  const accumulateAbove = pyramidLevels.length > 1
    ? pyramidLevels[1].price
    : +(currentPrice + 0.5 * currentATR).toFixed(2);

  // Volatility assessment
  const volatilityRatio = currentATR / currentPrice * 100;
  let volatility = 'Normal';
  if (volatilityRatio > 4) volatility = 'Very High';
  else if (volatilityRatio > 2.5) volatility = 'High';
  else if (volatilityRatio < 1) volatility = 'Low';

  // Trend analysis
  const sma50 = candles.length >= 50
    ? candles.slice(-50).reduce((s, c) => s + c.close, 0) / 50
    : null;
  const sma200 = candles.length >= 200
    ? candles.slice(-200).reduce((s, c) => s + c.close, 0) / 200
    : null;

  let trend = 'Neutral';
  if (sma50 && sma200) {
    if (currentPrice > sma50 && sma50 > sma200) trend = 'Strong Uptrend';
    else if (currentPrice > sma50) trend = 'Uptrend';
    else if (currentPrice < sma50 && sma50 < sma200) trend = 'Strong Downtrend';
    else if (currentPrice < sma50) trend = 'Downtrend';
  }

  // Generate historical signals for charting
  const historicalSignals = generateHistoricalSignals(candles, entryChannel, exitChannel, atr);

  return {
    symbol: candles[latest].symbol,
    currentPrice,
    signal,
    signalStrength,
    signalDetails,
    trend,
    volatility,
    volatilityPercent: +volatilityRatio.toFixed(2),
    atr: +currentATR?.toFixed(2),
    levels: {
      buyPrice,
      strongBuyPrice,
      sellPrice,
      strongSellPrice,
      accumulateAbove,
      stopLoss,
    },
    positionSizing: {
      unitSize,
      maxUnits: maxPyramidUnits,
      riskPerUnit: +(unitSize * 2 * currentATR).toFixed(2),
      totalRisk: +(unitSize * maxPyramidUnits * 2 * currentATR).toFixed(2),
      pyramidLevels,
    },
    channels: {
      entry: { upper: +sys1EntryUpper?.toFixed(2), lower: +sys1EntryLower?.toFixed(2) },
      exit: { lower: +sys1ExitLower?.toFixed(2) },
      longEntry: { upper: +sys2EntryUpper?.toFixed(2), lower: +sys2EntryLower?.toFixed(2) },
      longExit: { lower: +sys2ExitLower?.toFixed(2) },
    },
    momentum: +momentum[latest]?.toFixed(2),
    sma50: sma50 ? +sma50.toFixed(2) : null,
    sma200: sma200 ? +sma200.toFixed(2) : null,
    chartData: buildChartData(candles, entryChannel),
    historicalSignals,
  };
}

/** How many trailing bars the detail chart renders. */
const CHART_WINDOW = 60;

/**
 * Slice the trailing chart window and align the Donchian overlay to it.
 *
 * The window start is clamped to 0 so that series shorter than
 * CHART_WINDOW still produce channel points aligned to their prices
 * rather than indexing off the front of the array.
 */
function buildChartData(candles, entryChannel) {
  const start = Math.max(0, candles.length - CHART_WINDOW);
  const window = candles.slice(start);

  return {
    prices: window.map((c) => ({ date: c.date, value: c.close })),
    upperChannel: window.map((c, i) => ({
      date: c.date,
      value: entryChannel.upper[start + i],
    })),
    lowerChannel: window.map((c, i) => ({
      date: c.date,
      value: entryChannel.lower[start + i],
    })),
    volumes: window.map((c) => ({ date: c.date, value: c.volume })),
  };
}

/**
 * Generate historical buy/sell signals for charting.
 */
function generateHistoricalSignals(candles, entryChannel, exitChannel, atr) {
  const signals = [];
  let inPosition = false;
  let entryPrice = 0;

  for (let i = 1; i < candles.length; i++) {
    const price = candles[i].close;
    const prevUpper = entryChannel.upper[i - 1];
    const prevExitLower = exitChannel.lower[i - 1];

    if (isNaN(prevUpper) || isNaN(prevExitLower)) continue;

    if (!inPosition && price > prevUpper) {
      inPosition = true;
      entryPrice = price;
      signals.push({
        date: candles[i].date,
        type: 'BUY',
        price: +price.toFixed(2),
        index: i,
      });
    } else if (inPosition && price < prevExitLower) {
      inPosition = false;
      const pnl = ((price - entryPrice) / entryPrice * 100).toFixed(2);
      signals.push({
        date: candles[i].date,
        type: 'SELL',
        price: +price.toFixed(2),
        pnl: +pnl,
        index: i,
      });
    }
  }

  return signals;
}

/**
 * Quick scan of multiple stocks to find opportunities.
 */
export function scanForOpportunities(stocksData, config = {}) {
  const opportunities = [];

  for (const [symbol, candles] of Object.entries(stocksData)) {
    const analysis = analyzeTurtleSignals(candles, config);
    if (analysis.error) continue;

    if (['BUY', 'STRONG_BUY', 'NEAR_BREAKOUT'].includes(analysis.signal)) {
      opportunities.push({
        symbol,
        ...analysis,
      });
    }
  }

  // Sort by signal strength descending
  opportunities.sort((a, b) => b.signalStrength - a.signalStrength);
  return opportunities;
}
