import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { COLORS, SPACING } from '../constants/theme';
import { STOCK_INFO } from '../constants/stocks';
import { formatPrice, formatChange, formatVolume, getSignalColor } from '../utils/format';
import SignalBadge from '../components/SignalBadge';
import PriceChart from '../components/PriceChart';
import PriceLevels from '../components/PriceLevels';
import PositionSizing from '../components/PositionSizing';

export default function StockDetailScreen({ route, navigation }) {
  const { symbol } = route.params;
  const { quotes, analyses, loadStockData, refreshing, refreshData, dispatch, watchlist } = useApp();
  const [detailLoading, setDetailLoading] = useState(false);

  const quote = quotes[symbol];
  const analysis = analyses[symbol];
  const info = STOCK_INFO[symbol] || { name: symbol, sector: 'Unknown' };
  const isInWatchlist = watchlist.includes(symbol);

  useEffect(() => {
    if (!analysis) {
      setDetailLoading(true);
      loadStockData(symbol).finally(() => setDetailLoading(false));
    }
  }, [symbol]);

  const handleToggleWatchlist = () => {
    dispatch({
      type: isInWatchlist ? 'REMOVE_FROM_WATCHLIST' : 'ADD_TO_WATCHLIST',
      payload: symbol,
    });
  };

  if (detailLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Analyzing {symbol}...</Text>
      </View>
    );
  }

  const price = quote?.price ?? analysis?.currentPrice;
  const change = quote?.change;
  const changePercent = quote?.changePercent;
  const isPositive = (change ?? 0) >= 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refreshData}
          tintColor={COLORS.primary}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.symbolRow}>
            <Text style={styles.symbol}>{symbol}</Text>
            <TouchableOpacity onPress={handleToggleWatchlist}>
              <Feather
                name={isInWatchlist ? 'star' : 'star'}
                size={22}
                color={isInWatchlist ? COLORS.warning : COLORS.textMuted}
              />
            </TouchableOpacity>
          </View>
          <Text style={styles.name}>{info.name}</Text>
          <Text style={styles.sector}>{info.sector}</Text>
        </View>
        <View style={styles.headerRight}>
          <Text style={styles.price}>{formatPrice(price)}</Text>
          {change != null && (
            <View style={[styles.changeRow, { backgroundColor: isPositive ? COLORS.success + '15' : COLORS.danger + '15' }]}>
              <Feather
                name={isPositive ? 'arrow-up-right' : 'arrow-down-right'}
                size={16}
                color={isPositive ? COLORS.success : COLORS.danger}
              />
              <Text style={{ color: isPositive ? COLORS.success : COLORS.danger, fontWeight: '600', fontSize: 14 }}>
                {formatChange(change, changePercent)}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Signal Summary */}
      {analysis && (
        <View style={styles.signalCard}>
          <View style={styles.signalHeader}>
            <SignalBadge signal={analysis.signal} />
            <View style={styles.signalMeta}>
              <Text style={styles.signalStrengthLabel}>Strength</Text>
              <View style={styles.strengthBar}>
                <View style={[
                  styles.strengthFill,
                  {
                    width: `${Math.abs(analysis.signalStrength)}%`,
                    backgroundColor: getSignalColor(analysis.signal),
                  },
                ]} />
              </View>
            </View>
          </View>
          <Text style={styles.signalDetails}>{analysis.signalDetails}</Text>
          <View style={styles.trendRow}>
            <View style={styles.trendItem}>
              <Text style={styles.trendLabel}>Trend</Text>
              <Text style={styles.trendValue}>{analysis.trend}</Text>
            </View>
            <View style={styles.trendItem}>
              <Text style={styles.trendLabel}>Momentum</Text>
              <Text style={[styles.trendValue, {
                color: analysis.momentum > 0 ? COLORS.success : analysis.momentum < 0 ? COLORS.danger : COLORS.text,
              }]}>
                {analysis.momentum > 0 ? '+' : ''}{analysis.momentum}%
              </Text>
            </View>
            {analysis.sma50 && (
              <View style={styles.trendItem}>
                <Text style={styles.trendLabel}>SMA 50</Text>
                <Text style={styles.trendValue}>{formatPrice(analysis.sma50)}</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Chart */}
      {analysis && (
        <View style={styles.section}>
          <PriceChart analysis={analysis} />
        </View>
      )}

      {/* Price Levels */}
      {analysis && (
        <View style={styles.section}>
          <PriceLevels levels={analysis.levels} currentPrice={analysis.currentPrice} />
        </View>
      )}

      {/* Position Sizing */}
      {analysis && (
        <View style={styles.section}>
          <PositionSizing
            positionSizing={analysis.positionSizing}
            atr={analysis.atr}
            volatility={analysis.volatility}
            volatilityPercent={analysis.volatilityPercent}
          />
        </View>
      )}

      {/* Donchian Channel Details */}
      {analysis?.channels && (
        <View style={[styles.section, styles.channelCard]}>
          <Text style={styles.sectionTitle}>Donchian Channels</Text>
          <View style={styles.channelGrid}>
            <ChannelBox label="Entry Channel (20d)" upper={analysis.channels.entry.upper} lower={analysis.channels.entry.lower} />
            <ChannelBox label="Exit Channel (10d)" upper="--" lower={analysis.channels.exit.lower} />
            <ChannelBox label="Long Entry (55d)" upper={analysis.channels.longEntry.upper} lower={analysis.channels.longEntry.lower} />
            <ChannelBox label="Long Exit (20d)" upper="--" lower={analysis.channels.longExit.lower} />
          </View>
        </View>
      )}

      {/* Strategy explanation */}
      <View style={[styles.section, styles.infoCard]}>
        <Feather name="info" size={16} color={COLORS.primary} />
        <View style={styles.infoContent}>
          <Text style={styles.infoTitle}>Turtle Trader Strategy</Text>
          <Text style={styles.infoText}>
            Buy when price breaks above the 20-day high. Add positions at every 0.5 ATR above entry
            (max 4 units). Exit when price falls below the 10-day low. Stop loss at 2x ATR below entry.
          </Text>
        </View>
      </View>

      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

function ChannelBox({ label, upper, lower }) {
  return (
    <View style={channelStyles.box}>
      <Text style={channelStyles.label}>{label}</Text>
      <View style={channelStyles.row}>
        <Text style={channelStyles.tag}>H</Text>
        <Text style={channelStyles.value}>{typeof upper === 'number' ? formatPrice(upper) : upper}</Text>
      </View>
      <View style={channelStyles.row}>
        <Text style={channelStyles.tag}>L</Text>
        <Text style={channelStyles.value}>{typeof lower === 'number' ? formatPrice(lower) : lower}</Text>
      </View>
    </View>
  );
}

const channelStyles = StyleSheet.create({
  box: {
    backgroundColor: COLORS.card,
    borderRadius: 8,
    padding: SPACING.sm,
    width: '48%',
    marginBottom: SPACING.sm,
  },
  label: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  tag: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textMuted,
    width: 14,
  },
  value: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: SPACING.md,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  headerLeft: {
    flex: 1,
  },
  symbolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  symbol: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
  },
  name: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  sector: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  price: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.text,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    gap: 4,
    marginTop: 4,
  },
  signalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  signalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  signalMeta: {
    alignItems: 'flex-end',
    gap: 4,
  },
  signalStrengthLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  strengthBar: {
    width: 80,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.card,
    overflow: 'hidden',
  },
  strengthFill: {
    height: '100%',
    borderRadius: 3,
  },
  signalDetails: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  trendRow: {
    flexDirection: 'row',
    marginTop: SPACING.md,
    gap: SPACING.md,
  },
  trendItem: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 8,
    padding: SPACING.sm,
  },
  trendLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  trendValue: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  section: {
    marginTop: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SPACING.md,
  },
  channelCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  channelGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary + '10',
    borderRadius: 12,
    padding: SPACING.md,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.primary + '20',
  },
  infoContent: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
    marginBottom: 4,
  },
  infoText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
});
