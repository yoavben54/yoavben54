import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { COLORS, SPACING } from '../constants/theme';
import { formatPrice, formatDate } from '../utils/format';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function PriceChart({ analysis, height = 260 }) {
  const chartConfig = useMemo(() => ({
    backgroundColor: COLORS.surface,
    backgroundGradientFrom: COLORS.surface,
    backgroundGradientTo: COLORS.surface,
    decimalPlaces: 2,
    color: (opacity = 1) => `rgba(88, 166, 255, ${opacity})`,
    labelColor: () => COLORS.textMuted,
    propsForDots: { r: '0' },
    propsForBackgroundLines: {
      stroke: COLORS.border,
      strokeDasharray: '4,4',
    },
    fillShadowGradientFrom: COLORS.primary,
    fillShadowGradientFromOpacity: 0.2,
    fillShadowGradientTo: COLORS.primary,
    fillShadowGradientToOpacity: 0,
    strokeWidth: 2,
  }), []);

  if (!analysis?.chartData?.prices) {
    return (
      <View style={[styles.container, { height }]}>
        <Text style={styles.noData}>No chart data available</Text>
      </View>
    );
  }

  const prices = analysis.chartData.prices.filter((p) => p.value != null);
  const upperChannel = analysis.chartData.upperChannel.filter((p) => p.value != null);
  const lowerChannel = analysis.chartData.lowerChannel.filter((p) => p.value != null);

  if (prices.length < 5) {
    return (
      <View style={[styles.container, { height }]}>
        <Text style={styles.noData}>Insufficient data for chart</Text>
      </View>
    );
  }

  // Sample labels (show every ~10th date)
  const step = Math.max(1, Math.floor(prices.length / 6));
  const labels = prices.map((p, i) => (i % step === 0 ? formatDate(p.date) : ''));

  const priceValues = prices.map((p) => p.value);

  // Build datasets
  const datasets = [
    { data: priceValues, color: () => COLORS.primary, strokeWidth: 2 },
  ];

  // Overlay Donchian channels if we have enough data
  if (upperChannel.length >= prices.length * 0.8) {
    // Align channel data to price data length
    const upperAligned = prices.map((_, i) => {
      const val = upperChannel[i]?.value;
      return val != null && !isNaN(val) ? val : priceValues[i];
    });
    const lowerAligned = prices.map((_, i) => {
      const val = lowerChannel[i]?.value;
      return val != null && !isNaN(val) ? val : priceValues[i];
    });

    datasets.push(
      { data: upperAligned, color: () => COLORS.success + '80', strokeWidth: 1, withDots: false },
      { data: lowerAligned, color: () => COLORS.danger + '80', strokeWidth: 1, withDots: false }
    );
  }

  const chartWidth = SCREEN_WIDTH - SPACING.md * 2;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Price & Donchian Channel (20-day)</Text>
        <View style={styles.legend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.primary }]} />
            <Text style={styles.legendText}>Price</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.success }]} />
            <Text style={styles.legendText}>Upper</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.danger }]} />
            <Text style={styles.legendText}>Lower</Text>
          </View>
        </View>
      </View>

      <LineChart
        data={{
          labels,
          datasets,
        }}
        width={chartWidth}
        height={height}
        chartConfig={chartConfig}
        bezier
        withInnerLines
        withOuterLines={false}
        withVerticalLabels
        withHorizontalLabels
        withShadow={false}
        style={styles.chart}
        formatYLabel={(val) => `$${parseFloat(val).toFixed(0)}`}
      />

      {/* Signal markers */}
      {analysis.historicalSignals && analysis.historicalSignals.length > 0 && (
        <View style={styles.signalSummary}>
          <Text style={styles.signalSummaryTitle}>Recent Signals</Text>
          {analysis.historicalSignals.slice(-5).map((sig, i) => (
            <View key={i} style={styles.signalRow}>
              <View style={[
                styles.signalDot,
                { backgroundColor: sig.type === 'BUY' ? COLORS.success : COLORS.danger },
              ]} />
              <Text style={styles.signalText}>
                {sig.type} at {formatPrice(sig.price)} on {formatDate(sig.date)}
                {sig.pnl != null ? ` (${sig.pnl > 0 ? '+' : ''}${sig.pnl}%)` : ''}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.sm,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    paddingBottom: SPACING.sm,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  legend: {
    flexDirection: 'row',
    gap: 10,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  chart: {
    borderRadius: 8,
    marginLeft: -16,
  },
  noData: {
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: 40,
  },
  signalSummary: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: SPACING.sm,
  },
  signalSummaryTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  signalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  signalDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  signalText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});
