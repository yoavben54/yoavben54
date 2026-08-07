import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, SPACING } from '../constants/theme';
import { STOCK_INFO } from '../constants/stocks';
import { formatPrice, formatChange } from '../utils/format';
import SignalBadge from './SignalBadge';

export default function StockCard({ symbol, quote, analysis, onPress }) {
  const info = STOCK_INFO[symbol] || { name: symbol, sector: 'Unknown' };
  const price = quote?.price ?? analysis?.currentPrice;
  const change = quote?.change;
  const changePercent = quote?.changePercent;
  const isPositive = (change ?? 0) >= 0;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={() => onPress?.(symbol)}
      activeOpacity={0.7}
    >
      <View style={styles.leftSection}>
        <View style={styles.symbolRow}>
          <Text style={styles.symbol}>{symbol}</Text>
          {analysis?.signal && <SignalBadge signal={analysis.signal} size="small" />}
        </View>
        <Text style={styles.name} numberOfLines={1}>{info.name}</Text>
        <Text style={styles.sector}>{info.sector}</Text>
      </View>

      <View style={styles.rightSection}>
        <Text style={styles.price}>{formatPrice(price)}</Text>
        {change != null && (
          <View style={[styles.changeRow, { backgroundColor: isPositive ? COLORS.success + '20' : COLORS.danger + '20' }]}>
            <Feather
              name={isPositive ? 'arrow-up-right' : 'arrow-down-right'}
              size={14}
              color={isPositive ? COLORS.success : COLORS.danger}
            />
            <Text style={[styles.change, { color: isPositive ? COLORS.success : COLORS.danger }]}>
              {formatChange(change, changePercent)}
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginHorizontal: SPACING.md,
    marginVertical: SPACING.xs,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  leftSection: {
    flex: 1,
    marginRight: SPACING.md,
  },
  symbolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  symbol: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  name: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 1,
  },
  sector: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  rightSection: {
    alignItems: 'flex-end',
  },
  price: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 2,
  },
  change: {
    fontSize: 12,
    fontWeight: '600',
  },
});
