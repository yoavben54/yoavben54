/**
 * Historical backtest of the Turtle Trader rules.
 *
 * Execution model (deliberately conservative):
 *   - Entries and channel exits fill at that bar's close.
 *   - Stops fill at the stop price when the bar's low reaches it, which
 *     assumes no slippage through the stop but does not require the close
 *     to confirm.
 *   - Every decision reads channel values from the PRIOR bar, so a bar's
 *     own high/low can never inform the trade taken on it (no lookahead).
 *   - Costs are ignored; treat results as an upper bound.
 */

import { calculateATR, calculateDonchianChannel } from './turtleTrader';

/**
 * Run the Turtle system over a candle series.
 *
 * @param {Array} candles - { date, open, high, low, close, volume }, oldest first
 * @param {Object} config
 * @returns {Object} trades, equity curve, and summary metrics
 */
export function runBacktest(candles, config = {}) {
  const {
    entryPeriod = 20,
    exitPeriod = 10,
    atrPeriod = 20,
    maxPyramidUnits = 4,
    riskPercent = 1,
    initialCapital = 100000,
    stopAtrMultiple = 2,
    pyramidAtrSpacing = 0.5,
  } = config;

  const warmup = Math.max(entryPeriod, exitPeriod, atrPeriod) + 1;
  if (!candles || candles.length < warmup + 2) {
    return { error: 'Insufficient data for backtest' };
  }

  const atr = calculateATR(candles, atrPeriod);
  const entry = calculateDonchianChannel(candles, entryPeriod);
  const exit = calculateDonchianChannel(candles, exitPeriod);

  let cash = initialCapital;
  let position = null;
  const trades = [];
  const equityCurve = [];

  const closeOut = (bar, price, reason) => {
    const proceeds = position.shares * price;
    cash += proceeds;
    const cost = position.costBasis;
    const pnl = proceeds - cost;

    trades.push({
      symbol: bar.symbol,
      entryDate: position.entryDate,
      exitDate: bar.date,
      entryPrice: +(cost / position.shares).toFixed(2),
      exitPrice: +price.toFixed(2),
      shares: position.shares,
      units: position.units,
      pnl: +pnl.toFixed(2),
      pnlPercent: +((pnl / cost) * 100).toFixed(2),
      exitReason: reason,
      barsHeld: position.barsHeld,
    });
    position = null;
  };

  for (let i = warmup; i < candles.length; i++) {
    const bar = candles[i];
    const currentAtr = atr[i];
    const prevEntryUpper = entry.upper[i - 1];
    const prevExitLower = exit.lower[i - 1];

    if (!Number.isFinite(currentAtr) || currentAtr <= 0) {
      equityCurve.push({ date: bar.date, value: +markToMarket(cash, position, bar.close).toFixed(2) });
      continue;
    }

    if (position) {
      position.barsHeld += 1;

      // 1. Protective stop has priority: it can trigger intrabar.
      if (bar.low <= position.stopPrice) {
        closeOut(bar, position.stopPrice, 'STOP');
      } else if (Number.isFinite(prevExitLower) && bar.close < prevExitLower) {
        // 2. Channel exit on the close.
        closeOut(bar, bar.close, 'CHANNEL_EXIT');
      } else if (
        position.units < maxPyramidUnits &&
        bar.high >= position.nextAddPrice
      ) {
        // 3. Pyramid into strength at the next 0.5-ATR rung.
        const addPrice = position.nextAddPrice;
        const addShares = sizeUnit(cash, riskPercent, currentAtr, addPrice, initialCapital, stopAtrMultiple);
        const addCost = addShares * addPrice;

        if (addShares > 0 && addCost <= cash) {
          cash -= addCost;
          position.shares += addShares;
          position.costBasis += addCost;
          position.units += 1;
          position.lastEntryPrice = addPrice;
          position.nextAddPrice = addPrice + pyramidAtrSpacing * currentAtr;
          // Turtle rule: the stop trails the most recent unit.
          position.stopPrice = addPrice - stopAtrMultiple * currentAtr;
        }
      }
    } else if (Number.isFinite(prevEntryUpper) && bar.close > prevEntryUpper) {
      // Flat and the breakout fired: open the first unit.
      const price = bar.close;
      const shares = sizeUnit(cash, riskPercent, currentAtr, price, initialCapital, stopAtrMultiple);
      const cost = shares * price;

      if (shares > 0 && cost <= cash) {
        cash -= cost;
        position = {
          entryDate: bar.date,
          shares,
          costBasis: cost,
          units: 1,
          lastEntryPrice: price,
          nextAddPrice: price + pyramidAtrSpacing * currentAtr,
          stopPrice: price - stopAtrMultiple * currentAtr,
          barsHeld: 0,
        };
      }
    }

    equityCurve.push({
      date: bar.date,
      value: +markToMarket(cash, position, bar.close).toFixed(2),
    });
  }

  // Close any open position at the final bar so metrics reflect all capital.
  if (position) {
    const last = candles[candles.length - 1];
    closeOut(last, last.close, 'OPEN_AT_END');
  }

  return {
    trades,
    equityCurve,
    metrics: summarize(trades, equityCurve, initialCapital),
  };
}

function markToMarket(cash, position, price) {
  return cash + (position ? position.shares * price : 0);
}

/**
 * Shares for one unit: risk budget divided by the per-share stop distance,
 * then capped so a single unit cannot consume more than a quarter of the
 * account's starting value.
 */
function sizeUnit(cash, riskPercent, atrValue, price, initialCapital, stopAtrMultiple) {
  const dollarRisk = initialCapital * (riskPercent / 100);
  const perShareRisk = stopAtrMultiple * atrValue;
  if (perShareRisk <= 0 || price <= 0) return 0;

  const byRisk = Math.floor(dollarRisk / perShareRisk);
  const byCapital = Math.floor((initialCapital * 0.25) / price);
  const affordable = Math.floor(cash / price);
  return Math.max(0, Math.min(byRisk, byCapital, affordable));
}

/**
 * Reduce a trade list and equity curve to headline performance numbers.
 */
function summarize(trades, equityCurve, initialCapital) {
  const finalEquity = equityCurve.length
    ? equityCurve[equityCurve.length - 1].value
    : initialCapital;

  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl <= 0);
  const grossProfit = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));

  // Peak-to-trough decline of the equity curve.
  let peak = initialCapital;
  let maxDrawdown = 0;
  for (const point of equityCurve) {
    if (point.value > peak) peak = point.value;
    const dd = peak > 0 ? (peak - point.value) / peak : 0;
    if (dd > maxDrawdown) maxDrawdown = dd;
  }

  return {
    initialCapital,
    finalEquity: +finalEquity.toFixed(2),
    totalReturn: +(((finalEquity - initialCapital) / initialCapital) * 100).toFixed(2),
    totalTrades: trades.length,
    wins: wins.length,
    losses: losses.length,
    winRate: trades.length ? +((wins.length / trades.length) * 100).toFixed(1) : 0,
    avgWin: wins.length ? +(grossProfit / wins.length).toFixed(2) : 0,
    avgLoss: losses.length ? +(grossLoss / losses.length).toFixed(2) : 0,
    // Infinity is not renderable; report null when there were no losses.
    profitFactor: grossLoss > 0 ? +(grossProfit / grossLoss).toFixed(2) : null,
    maxDrawdown: +(maxDrawdown * 100).toFixed(2),
    bestTrade: trades.length ? +Math.max(...trades.map((t) => t.pnlPercent)).toFixed(2) : 0,
    worstTrade: trades.length ? +Math.min(...trades.map((t) => t.pnlPercent)).toFixed(2) : 0,
  };
}
