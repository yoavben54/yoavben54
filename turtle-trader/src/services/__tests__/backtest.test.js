import { runBacktest } from '../backtest';

function bar(date, close, { high, low, open } = {}) {
  return {
    date,
    open: open ?? close,
    high: high ?? close + 1,
    low: low ?? close - 1,
    close,
    volume: 1_000_000,
    symbol: 'TEST',
  };
}

function series(n, close, startDay = 0) {
  return Array.from({ length: n }, (_, i) =>
    bar(`2024-01-${String(startDay + i + 1).padStart(3, '0')}`, close)
  );
}

describe('runBacktest', () => {
  it('rejects a series too short to warm up the indicators', () => {
    expect(runBacktest(series(10, 100)).error).toBeTruthy();
  });

  it('takes no trades when price never breaks the channel', () => {
    const r = runBacktest(series(200, 100));
    expect(r.error).toBeUndefined();
    expect(r.trades).toHaveLength(0);
    expect(r.metrics.totalTrades).toBe(0);
    // Never invested, so capital is untouched.
    expect(r.metrics.finalEquity).toBe(r.metrics.initialCapital);
    expect(r.metrics.totalReturn).toBe(0);
  });

  it('never reports a profit factor of Infinity when nothing lost', () => {
    const r = runBacktest(series(200, 100));
    expect(r.metrics.profitFactor).toBeNull();
  });

  it('enters on a breakout and exits when the channel breaks down', () => {
    const candles = [
      ...series(60, 100),
      ...Array.from({ length: 20 }, (_, i) => bar(`2024-02-${String(i + 1).padStart(2, '0')}`, 130)),
      ...Array.from({ length: 30 }, (_, i) => bar(`2024-03-${String(i + 1).padStart(2, '0')}`, 70)),
    ];

    const r = runBacktest(candles);
    expect(r.trades.length).toBeGreaterThan(0);

    const t = r.trades[0];
    expect(t.entryDate).toBeTruthy();
    expect(t.exitDate).toBeTruthy();
    expect(t.shares).toBeGreaterThan(0);
    expect(['STOP', 'CHANNEL_EXIT', 'OPEN_AT_END']).toContain(t.exitReason);
    // Bought the 130 breakout, dumped into the 70 collapse.
    expect(t.pnl).toBeLessThan(0);
  });

  it('keeps a rising trend profitable overall', () => {
    // The daily advance must exceed the intraday range, otherwise the prior
    // bar's high still caps today's close and no breakout can ever fire.
    const candles = Array.from({ length: 250 }, (_, i) =>
      bar(`d${i}`, 100 + i * 1.5)
    );
    const r = runBacktest(candles);

    expect(r.trades.length).toBeGreaterThan(0);
    expect(r.metrics.totalReturn).toBeGreaterThan(0);
    expect(r.metrics.finalEquity).toBeGreaterThan(r.metrics.initialCapital);
  });

  it('pyramids up to the unit cap and no further', () => {
    const candles = Array.from({ length: 250 }, (_, i) =>
      bar(`d${i}`, 100 + i * 1.5)
    );
    const r = runBacktest(candles, { maxPyramidUnits: 3 });
    for (const t of r.trades) {
      expect(t.units).toBeGreaterThanOrEqual(1);
      expect(t.units).toBeLessThanOrEqual(3);
    }
  });

  it('never lets the stop exit above the entry price', () => {
    const candles = [
      ...series(60, 100),
      ...Array.from({ length: 40 }, (_, i) => bar(`x${i}`, 140)),
      ...Array.from({ length: 40 }, (_, i) => bar(`y${i}`, 60)),
    ];
    const r = runBacktest(candles);
    for (const t of r.trades.filter((x) => x.exitReason === 'STOP')) {
      expect(t.exitPrice).toBeLessThan(t.entryPrice);
    }
  });

  it('closes any open position at the final bar', () => {
    const candles = Array.from({ length: 200 }, (_, i) => bar(`d${i}`, 100 + i * 2));
    const r = runBacktest(candles);
    // A permanent uptrend never triggers an exit rule, so the last trade
    // must be force-closed rather than silently dropped from the metrics.
    expect(r.trades.length).toBeGreaterThan(0);
    expect(r.trades[r.trades.length - 1].exitReason).toBe('OPEN_AT_END');
  });

  it('reports a drawdown between 0 and 100 percent', () => {
    const candles = [
      ...series(60, 100),
      ...Array.from({ length: 30 }, (_, i) => bar(`u${i}`, 150)),
      ...Array.from({ length: 30 }, (_, i) => bar(`d${i}`, 50)),
    ];
    const { maxDrawdown } = runBacktest(candles).metrics;
    expect(maxDrawdown).toBeGreaterThanOrEqual(0);
    expect(maxDrawdown).toBeLessThanOrEqual(100);
  });

  it('keeps wins, losses, and win rate mutually consistent', () => {
    const candles = [];
    for (let c = 0; c < 4; c++) {
      candles.push(...Array.from({ length: 30 }, (_, i) => bar(`a${c}_${i}`, 100)));
      candles.push(...Array.from({ length: 30 }, (_, i) => bar(`b${c}_${i}`, 160)));
      candles.push(...Array.from({ length: 30 }, (_, i) => bar(`c${c}_${i}`, 90)));
    }
    const m = runBacktest(candles).metrics;

    expect(m.wins + m.losses).toBe(m.totalTrades);
    if (m.totalTrades > 0) {
      expect(m.winRate).toBeCloseTo((m.wins / m.totalTrades) * 100, 1);
    }
  });

  it('produces an equity point for every evaluated bar', () => {
    const candles = Array.from({ length: 150 }, (_, i) => bar(`d${i}`, 100 + (i % 7)));
    const r = runBacktest(candles);
    expect(r.equityCurve.length).toBeGreaterThan(0);
    expect(r.equityCurve.every((p) => p.date && Number.isFinite(p.value))).toBe(true);
    // Equity can never go negative in a long-only cash model.
    expect(r.equityCurve.every((p) => p.value >= 0)).toBe(true);
  });

  it('never spends more cash than the account holds', () => {
    const candles = Array.from({ length: 250 }, (_, i) => bar(`d${i}`, 10 + i * 0.05));
    // A tiny account with a huge risk budget would oversize without the cap.
    const r = runBacktest(candles, { initialCapital: 1000, riskPercent: 50 });
    expect(r.equityCurve.every((p) => p.value >= 0)).toBe(true);
  });
});
