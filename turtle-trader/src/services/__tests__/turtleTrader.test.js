import {
  calculateATR,
  calculateDonchianChannel,
  calculatePositionSize,
  analyzeTurtleSignals,
} from '../turtleTrader';

/**
 * Build a candle series. `spec` entries may be partial; missing OHLC
 * fields default to a flat bar around `close`.
 */
function makeCandles(specs) {
  return specs.map((s, i) => ({
    date: `2024-01-${String((i % 28) + 1).padStart(2, '0')}`,
    open: s.open ?? s.close,
    high: s.high ?? s.close,
    low: s.low ?? s.close,
    close: s.close,
    volume: s.volume ?? 1_000_000,
    symbol: 'TEST',
  }));
}

/** N bars with a constant 2-point range around `close`. TR is exactly 2. */
function flatSeries(n, close = 100) {
  return makeCandles(
    Array.from({ length: n }, () => ({ close, high: close + 1, low: close - 1 }))
  );
}

describe('calculateATR', () => {
  it('returns NaN until it has period+1 bars', () => {
    const atr = calculateATR(flatSeries(10), 20);
    expect(atr.every((v) => Number.isNaN(v))).toBe(true);
  });

  it('computes a constant ATR for a constant true range', () => {
    // Each bar: H-L = 2, |H-prevC| = 1, |L-prevC| = 1  =>  TR = 2
    const atr = calculateATR(flatSeries(40), 20);
    expect(atr[20]).toBeCloseTo(2, 10);
    expect(atr[39]).toBeCloseTo(2, 10);
  });

  it('uses gap distance when a gap exceeds the intraday range', () => {
    // Bar 1 gaps far above bar 0's close: |H - prevC| dominates H-L.
    const candles = makeCandles([
      { close: 100, high: 100, low: 100 },
      { close: 120, high: 121, low: 119 },
    ]);
    const atr = calculateATR(candles, 1);
    // TR = max(121-119=2, |121-100|=21, |119-100|=19) = 21
    expect(atr[1]).toBeCloseTo(21, 10);
  });

  it('smooths toward a new true range rather than jumping to it', () => {
    const candles = [...flatSeries(30)];
    // One violent bar at the end: TR = 20
    candles.push({
      date: '2024-02-01', open: 100, high: 110, low: 90, close: 100,
      volume: 1e6, symbol: 'TEST',
    });
    const atr = calculateATR(candles, 20);
    const prev = atr[candles.length - 2]; // 2
    const last = atr[candles.length - 1];
    // Wilder smoothing: (2*19 + 20)/20 = 2.9
    expect(last).toBeCloseTo(2.9, 10);
    expect(last).toBeGreaterThan(prev);
    expect(last).toBeLessThan(20);
  });
});

describe('calculateDonchianChannel', () => {
  it('tracks the highest high and lowest low over the window', () => {
    const candles = makeCandles([
      { close: 1, high: 1, low: 1 },
      { close: 2, high: 2, low: 2 },
      { close: 3, high: 3, low: 3 },
      { close: 4, high: 4, low: 4 },
      { close: 5, high: 5, low: 5 },
    ]);
    const { upper, lower, middle } = calculateDonchianChannel(candles, 3);

    expect(Number.isNaN(upper[0])).toBe(true);
    expect(Number.isNaN(upper[1])).toBe(true);
    expect(upper[2]).toBe(3); // max(1,2,3)
    expect(upper[3]).toBe(4); // max(2,3,4)
    expect(upper[4]).toBe(5); // max(3,4,5)

    expect(lower[2]).toBe(1);
    expect(lower[4]).toBe(3);
    expect(middle[4]).toBe(4); // (5+3)/2
  });

  it('keeps a stale extreme until it leaves the window', () => {
    const candles = makeCandles([
      { close: 50, high: 50, low: 50 },
      { close: 10, high: 10, low: 10 },
      { close: 10, high: 10, low: 10 },
      { close: 10, high: 10, low: 10 },
    ]);
    const { upper } = calculateDonchianChannel(candles, 3);
    expect(upper[2]).toBe(50); // 50 still inside the 3-bar window
    expect(upper[3]).toBe(10); // 50 has now aged out
  });
});

describe('calculatePositionSize', () => {
  it('sizes off the 2-ATR risk budget', () => {
    // risk = 100000 * 1% = 1000; 1000 / (2 * 2) = 250 shares
    expect(calculatePositionSize(100000, 1, 2, 100)).toBe(250);
  });

  it('shrinks the position as volatility rises', () => {
    const calm = calculatePositionSize(100000, 1, 2, 100);
    const wild = calculatePositionSize(100000, 1, 10, 100);
    expect(wild).toBeLessThan(calm);
    expect(wild).toBe(50); // 1000 / (2 * 10)
  });

  it('caps exposure at 25% of the account even when risk allows more', () => {
    // Risk budget alone would allow 50,000 shares; capital cap binds first.
    const shares = calculatePositionSize(10000, 10, 0.01, 100);
    expect(shares).toBe(25); // floor(10000 * 0.25 / 100)
  });

  it('returns 0 for a degenerate ATR or price instead of Infinity', () => {
    expect(calculatePositionSize(100000, 1, 0, 100)).toBe(0);
    expect(calculatePositionSize(100000, 1, 2, 0)).toBe(0);
  });
});

describe('analyzeTurtleSignals', () => {
  it('refuses to analyze a series shorter than the long entry window', () => {
    const result = analyzeTurtleSignals(flatSeries(30));
    expect(result.error).toBeTruthy();
  });

  it('flags a 55-day breakout as STRONG_BUY', () => {
    const candles = [...flatSeries(60)]; // 55-day high = 101
    candles.push({
      date: '2024-03-01', open: 101, high: 110, low: 101, close: 110,
      volume: 1e6, symbol: 'TEST',
    });

    const r = analyzeTurtleSignals(candles);
    expect(r.signal).toBe('STRONG_BUY');
    expect(r.signalStrength).toBeGreaterThan(0);
    expect(r.currentPrice).toBe(110);
  });

  it('flags a breakdown below the 20-day low as STRONG_SELL', () => {
    const candles = [...flatSeries(60)]; // 20-day low = 99
    candles.push({
      date: '2024-03-01', open: 99, high: 99, low: 90, close: 90,
      volume: 1e6, symbol: 'TEST',
    });

    const r = analyzeTurtleSignals(candles);
    expect(r.signal).toBe('STRONG_SELL');
    expect(r.signalStrength).toBeLessThan(0);
  });

  it('holds when price sits mid-channel', () => {
    // Rising then settling series so price lands between the extremes.
    const specs = [];
    for (let i = 0; i < 60; i++) {
      const c = 100 + (i % 20); // oscillates 100..119
      specs.push({ close: c, high: c + 1, low: c - 1 });
    }
    const candles = makeCandles(specs);
    // Final bar mid-range, not breaking either boundary.
    candles.push({
      date: '2024-03-01', open: 110, high: 110, low: 110, close: 110,
      volume: 1e6, symbol: 'TEST',
    });

    const r = analyzeTurtleSignals(candles);
    expect(['HOLD', 'NEAR_BREAKOUT', 'NEAR_BREAKDOWN']).toContain(r.signal);
  });

  it('places the stop exactly 2 ATR below price', () => {
    const candles = [...flatSeries(60)];
    const r = analyzeTurtleSignals(candles);
    expect(r.levels.stopLoss).toBeCloseTo(r.currentPrice - 2 * r.atr, 2);
    expect(r.levels.stopLoss).toBeLessThan(r.currentPrice);
  });

  it('spaces pyramid entries 0.5 ATR apart and never exceeds maxUnits', () => {
    const candles = [...flatSeries(60)];
    candles.push({
      date: '2024-03-01', open: 101, high: 110, low: 101, close: 110,
      volume: 1e6, symbol: 'TEST',
    });

    const r = analyzeTurtleSignals(candles, { maxPyramidUnits: 4 });
    const levels = r.positionSizing.pyramidLevels;

    expect(levels).toHaveLength(4);
    const step = 0.5 * r.atr;
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i].price - levels[i - 1].price).toBeCloseTo(step, 1);
    }
    // Each rung is strictly higher: you only add into strength.
    expect(levels[3].price).toBeGreaterThan(levels[0].price);
  });

  it('orders the advertised levels coherently around price', () => {
    const candles = [...flatSeries(60)];
    const r = analyzeTurtleSignals(candles);
    const { buyPrice, sellPrice, stopLoss, accumulateAbove } = r.levels;

    // You buy on strength above the channel and sell on weakness below it.
    expect(buyPrice).toBeGreaterThan(sellPrice);
    expect(stopLoss).toBeLessThan(r.currentPrice);
    expect(accumulateAbove).toBeGreaterThan(r.currentPrice);
  });

  it('reports realized P&L on completed historical round trips', () => {
    // Flat base, breakout up, then collapse to force entry then exit.
    const candles = [...flatSeries(60)];
    for (let i = 0; i < 5; i++) {
      candles.push({
        date: `2024-03-0${i + 1}`, open: 110, high: 112, low: 108, close: 110,
        volume: 1e6, symbol: 'TEST',
      });
    }
    for (let i = 0; i < 15; i++) {
      candles.push({
        date: `2024-04-${String(i + 1).padStart(2, '0')}`,
        open: 80, high: 81, low: 79, close: 80, volume: 1e6, symbol: 'TEST',
      });
    }

    const r = analyzeTurtleSignals(candles);
    const sells = r.historicalSignals.filter((s) => s.type === 'SELL');
    expect(r.historicalSignals.some((s) => s.type === 'BUY')).toBe(true);
    expect(sells.length).toBeGreaterThan(0);
    // Bought the breakout near 110, exited near 80 => a losing trade.
    expect(sells[0].pnl).toBeLessThan(0);
  });

  it('alternates BUY and SELL rather than stacking duplicate entries', () => {
    const candles = [...flatSeries(60)];
    for (let cycle = 0; cycle < 3; cycle++) {
      for (let i = 0; i < 12; i++) {
        candles.push({
          date: `2024-0${cycle + 3}-${String(i + 1).padStart(2, '0')}`,
          open: 130, high: 131, low: 129, close: 130, volume: 1e6, symbol: 'TEST',
        });
      }
      for (let i = 0; i < 12; i++) {
        candles.push({
          date: `2024-0${cycle + 3}-${String(i + 13).padStart(2, '0')}`,
          open: 70, high: 71, low: 69, close: 70, volume: 1e6, symbol: 'TEST',
        });
      }
    }

    const types = analyzeTurtleSignals(candles).historicalSignals.map((s) => s.type);
    expect(types.length).toBeGreaterThan(1);
    for (let i = 1; i < types.length; i++) {
      expect(types[i]).not.toBe(types[i - 1]);
    }
    expect(types[0]).toBe('BUY'); // never opens with a sell
  });

  it('builds chart data without holes for a series shorter than the 60-bar window', () => {
    // 56 bars: long enough to analyze, shorter than the chart window.
    const r = analyzeTurtleSignals(flatSeries(56));
    expect(r.error).toBeUndefined();

    const { prices, upperChannel, lowerChannel } = r.chartData;
    expect(prices.length).toBe(upperChannel.length);
    expect(prices.length).toBe(lowerChannel.length);
    expect(prices.every((p) => p && p.date && Number.isFinite(p.value))).toBe(true);
    // Channel points must line up with the price points they annotate.
    upperChannel.forEach((pt, i) => {
      expect(pt).toBeDefined();
      expect(pt.date).toBe(prices[i].date);
    });
  });

  it('honors a custom entry period', () => {
    const candles = [...flatSeries(60)];
    candles.push({
      date: '2024-03-01', open: 101, high: 110, low: 101, close: 110,
      volume: 1e6, symbol: 'TEST',
    });
    const r = analyzeTurtleSignals(candles, { entryPeriod: 10, exitPeriod: 5 });
    expect(r.channels.entry.upper).toBeGreaterThan(0);
    expect(r.error).toBeUndefined();
  });
});
