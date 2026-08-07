import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { useApp } from '../context/AppContext';
import { fetchStockData } from '../services/stockApi';
import { runBacktest } from '../services/backtest';
import { COLORS, SPACING } from '../constants/theme';
import { formatPrice, formatDate, formatNumber } from '../utils/format';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function BacktestScreen() {
  const { watchlist, candles, settings } = useApp();
  const [symbol, setSymbol] = useState(watchlist[0] || 'AAPL');
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(null);

  const run = useCallback(async (target) => {
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      // Reuse candles already fetched for the dashboard when available.
      const series = candles[target]?.length
        ? candles[target]
        : await fetchStockData(target, '2y');

      const r = runBacktest(series, {
        ...settings,
        initialCapital: settings.accountSize,
      });

      if (r.error) setError(r.error);
      else setResult({ ...r, symbol: target });
    } catch (err) {
      setError(err?.message || 'Backtest failed');
    } finally {
      setRunning(false);
    }
  }, [candles, settings]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Backtest</Text>
      <Text style={styles.subtitle}>
        Replay the Turtle rules over historical data to see how the strategy
        would have performed.
      </Text>

      {/* Symbol picker */}
      <Text style={styles.sectionLabel}>Symbol</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {watchlist.map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.chip, symbol === s && styles.chipActive]}
            onPress={() => setSymbol(s)}
          >
            <Text style={[styles.chipText, symbol === s && styles.chipTextActive]}>{s}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <TouchableOpacity
        style={[styles.runBtn, running && styles.runBtnDisabled]}
        onPress={() => run(symbol)}
        disabled={running}
      >
        {running ? (
          <ActivityIndicator color={COLORS.text} size="small" />
        ) : (
          <Feather name="play" size={18} color={COLORS.text} />
        )}
        <Text style={styles.runBtnText}>
          {running ? 'Running…' : `Run Backtest on ${symbol}`}
        </Text>
      </TouchableOpacity>

      {error && (
        <View style={styles.errorBox}>
          <Feather name="alert-triangle" size={16} color={COLORS.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {result && <Results result={result} />}

      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

function Results({ result }) {
  const { metrics, trades, equityCurve, symbol } = result;
  const positive = metrics.totalReturn >= 0;

  return (
    <View>
      {/* Headline */}
      <View style={styles.headline}>
        <Text style={styles.headlineLabel}>{symbol} · Total Return</Text>
        <Text style={[styles.headlineValue, { color: positive ? COLORS.success : COLORS.danger }]}>
          {positive ? '+' : ''}{metrics.totalReturn}%
        </Text>
        <Text style={styles.headlineSub}>
          {formatPrice(metrics.initialCapital)} → {formatPrice(metrics.finalEquity)}
        </Text>
      </View>

      {/* Equity curve */}
      {equityCurve.length > 2 && <EquityChart equityCurve={equityCurve} positive={positive} />}

      {/* Metric grid */}
      <View style={styles.grid}>
        <Metric label="Trades" value={formatNumber(metrics.totalTrades)} />
        <Metric
          label="Win Rate"
          value={`${metrics.winRate}%`}
          color={metrics.winRate >= 50 ? COLORS.success : COLORS.warning}
        />
        <Metric label="Wins" value={formatNumber(metrics.wins)} color={COLORS.success} />
        <Metric label="Losses" value={formatNumber(metrics.losses)} color={COLORS.danger} />
        <Metric label="Avg Win" value={formatPrice(metrics.avgWin)} color={COLORS.success} />
        <Metric label="Avg Loss" value={formatPrice(metrics.avgLoss)} color={COLORS.danger} />
        <Metric
          label="Profit Factor"
          value={metrics.profitFactor == null ? '—' : String(metrics.profitFactor)}
          color={
            metrics.profitFactor == null
              ? COLORS.textMuted
              : metrics.profitFactor >= 1
                ? COLORS.success
                : COLORS.danger
          }
        />
        <Metric
          label="Max Drawdown"
          value={`-${metrics.maxDrawdown}%`}
          color={COLORS.danger}
        />
        <Metric label="Best Trade" value={`${metrics.bestTrade}%`} color={COLORS.success} />
        <Metric label="Worst Trade" value={`${metrics.worstTrade}%`} color={COLORS.danger} />
      </View>

      {/* Trade log */}
      {trades.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Trade Log ({trades.length})</Text>
          {trades.slice(-15).reverse().map((t, i) => (
            <View key={i} style={styles.tradeRow}>
              <View style={[
                styles.tradeDot,
                { backgroundColor: t.pnl > 0 ? COLORS.success : COLORS.danger },
              ]} />
              <View style={styles.tradeBody}>
                <Text style={styles.tradeDates}>
                  {formatDate(t.entryDate)} → {formatDate(t.exitDate)}
                </Text>
                <Text style={styles.tradeDetail}>
                  {t.shares} sh · {t.units}u · {formatPrice(t.entryPrice)} → {formatPrice(t.exitPrice)}
                </Text>
                <Text style={styles.tradeReason}>{labelReason(t.exitReason)}</Text>
              </View>
              <Text style={[
                styles.tradePnl,
                { color: t.pnl > 0 ? COLORS.success : COLORS.danger },
              ]}>
                {t.pnlPercent > 0 ? '+' : ''}{t.pnlPercent}%
              </Text>
            </View>
          ))}
          {trades.length > 15 && (
            <Text style={styles.truncated}>Showing the 15 most recent trades</Text>
          )}
        </View>
      )}

      <View style={styles.disclaimer}>
        <Feather name="info" size={14} color={COLORS.textMuted} />
        <Text style={styles.disclaimerText}>
          Results exclude commissions, slippage, and taxes, and assume every
          fill is available at the modeled price. Past performance does not
          predict future returns.
        </Text>
      </View>
    </View>
  );
}

function EquityChart({ equityCurve, positive }) {
  // Downsample so the x-axis stays readable on a phone.
  const maxPoints = 40;
  const stride = Math.max(1, Math.ceil(equityCurve.length / maxPoints));
  const sampled = equityCurve.filter((_, i) => i % stride === 0);
  const values = sampled.map((p) => p.value);
  const labelStep = Math.max(1, Math.floor(sampled.length / 4));

  const color = positive ? COLORS.success : COLORS.danger;

  return (
    <View style={styles.chartCard}>
      <Text style={styles.cardTitle}>Equity Curve</Text>
      <LineChart
        data={{
          labels: sampled.map((p, i) => (i % labelStep === 0 ? formatDate(p.date) : '')),
          datasets: [{ data: values, color: () => color, strokeWidth: 2 }],
        }}
        width={SCREEN_WIDTH - SPACING.md * 2 - SPACING.sm * 2}
        height={200}
        chartConfig={{
          backgroundGradientFrom: COLORS.surface,
          backgroundGradientTo: COLORS.surface,
          decimalPlaces: 0,
          color: () => color,
          labelColor: () => COLORS.textMuted,
          propsForDots: { r: '0' },
          propsForBackgroundLines: { stroke: COLORS.border, strokeDasharray: '4,4' },
        }}
        bezier
        withOuterLines={false}
        withShadow={false}
        style={styles.chart}
        formatYLabel={(v) => `${Math.round(parseFloat(v) / 1000)}k`}
      />
    </View>
  );
}

function Metric({ label, value, color }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, color && { color }]}>{value}</Text>
    </View>
  );
}

function labelReason(reason) {
  switch (reason) {
    case 'STOP': return 'Stopped out (2× ATR)';
    case 'CHANNEL_EXIT': return 'Channel exit';
    case 'OPEN_AT_END': return 'Still open at end of data';
    default: return reason;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { paddingHorizontal: SPACING.md },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
    paddingTop: SPACING.lg,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 4,
    marginBottom: SPACING.md,
    lineHeight: 19,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  chipRow: { flexGrow: 0, marginBottom: SPACING.md },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: SPACING.sm,
  },
  chipActive: { backgroundColor: COLORS.primary + '20', borderColor: COLORS.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  chipTextActive: { color: COLORS.primary },
  runBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryDark,
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
  },
  runBtnDisabled: { opacity: 0.6 },
  runBtnText: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.danger + '15',
    borderRadius: 10,
    padding: SPACING.md,
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.danger + '30',
  },
  errorText: { color: COLORS.danger, fontSize: 13, flex: 1 },
  headline: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.lg,
    alignItems: 'center',
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headlineLabel: { fontSize: 12, color: COLORS.textMuted },
  headlineValue: { fontSize: 40, fontWeight: '800', marginVertical: 4 },
  headlineSub: { fontSize: 13, color: COLORS.textSecondary },
  chartCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.sm,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chart: { borderRadius: 8, marginLeft: -8 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
  },
  metric: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metricLabel: { fontSize: 11, color: COLORS.textMuted, marginBottom: 2 },
  metricValue: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  tradeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border + '40',
  },
  tradeDot: { width: 8, height: 8, borderRadius: 4 },
  tradeBody: { flex: 1 },
  tradeDates: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  tradeDetail: { fontSize: 11, color: COLORS.textSecondary, marginTop: 1 },
  tradeReason: { fontSize: 10, color: COLORS.textMuted, marginTop: 1 },
  tradePnl: { fontSize: 14, fontWeight: '700' },
  truncated: {
    fontSize: 11,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingTop: SPACING.sm,
  },
  disclaimer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: SPACING.md,
    padding: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 11,
    color: COLORS.textMuted,
    lineHeight: 16,
  },
});
