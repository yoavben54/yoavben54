import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, SPACING } from '../constants/theme';
import { formatPrice } from '../utils/format';

function LevelRow({ icon, iconColor, label, price, sublabel }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowLeft}>
        <Feather name={icon} size={18} color={iconColor} />
        <View>
          <Text style={styles.label}>{label}</Text>
          {sublabel && <Text style={styles.sublabel}>{sublabel}</Text>}
        </View>
      </View>
      <Text style={[styles.price, { color: iconColor }]}>{formatPrice(price)}</Text>
    </View>
  );
}

export default function PriceLevels({ levels, currentPrice }) {
  if (!levels) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Key Price Levels</Text>

      <View style={styles.currentPriceRow}>
        <Text style={styles.currentLabel}>Current Price</Text>
        <Text style={styles.currentPrice}>{formatPrice(currentPrice)}</Text>
      </View>

      <View style={styles.divider} />

      <LevelRow
        icon="arrow-up-circle"
        iconColor={COLORS.success}
        label="Buy (20-day breakout)"
        price={levels.buyPrice}
        sublabel="System 1 Entry"
      />

      <LevelRow
        icon="trending-up"
        iconColor="#3FB950"
        label="Strong Buy (55-day breakout)"
        price={levels.strongBuyPrice}
        sublabel="System 2 Entry"
      />

      <LevelRow
        icon="plus-circle"
        iconColor={COLORS.primary}
        label="Accumulate Above"
        price={levels.accumulateAbove}
        sublabel="Add units (pyramid)"
      />

      <View style={styles.divider} />

      <LevelRow
        icon="arrow-down-circle"
        iconColor={COLORS.danger}
        label="Sell (10-day low)"
        price={levels.sellPrice}
        sublabel="System 1 Exit"
      />

      <LevelRow
        icon="trending-down"
        iconColor="#F85149"
        label="Strong Sell (20-day low)"
        price={levels.strongSellPrice}
        sublabel="System 2 Exit"
      />

      <LevelRow
        icon="shield"
        iconColor={COLORS.warning}
        label="Stop Loss (2x ATR)"
        price={levels.stopLoss}
        sublabel="Risk management"
      />

      {/* Visual price ladder */}
      <View style={styles.ladder}>
        <Text style={styles.ladderTitle}>Price Ladder</Text>
        {renderLadder(levels, currentPrice)}
      </View>
    </View>
  );
}

function renderLadder(levels, currentPrice) {
  const items = [
    { label: 'Strong Buy', price: levels.strongBuyPrice, color: COLORS.success },
    { label: 'Buy', price: levels.buyPrice, color: COLORS.success },
    { label: 'Accumulate', price: levels.accumulateAbove, color: COLORS.primary },
    { label: 'Current', price: currentPrice, color: COLORS.text },
    { label: 'Sell', price: levels.sellPrice, color: COLORS.danger },
    { label: 'Strong Sell', price: levels.strongSellPrice, color: COLORS.danger },
    { label: 'Stop Loss', price: levels.stopLoss, color: COLORS.warning },
  ].sort((a, b) => b.price - a.price);

  return items.map((item, i) => (
    <View key={i} style={styles.ladderRow}>
      <View style={[styles.ladderDot, { backgroundColor: item.color }]} />
      <View style={[
        styles.ladderBar,
        { backgroundColor: item.color + '30' },
        item.label === 'Current' && styles.ladderBarCurrent,
      ]}>
        <Text style={[styles.ladderLabel, { color: item.color }]}>{item.label}</Text>
        <Text style={[styles.ladderPrice, { color: item.color }]}>{formatPrice(item.price)}</Text>
      </View>
    </View>
  ));
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: SPACING.md,
  },
  currentPriceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.primary + '15',
    padding: SPACING.sm,
    borderRadius: 8,
    marginBottom: SPACING.sm,
  },
  currentLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
  },
  currentPrice: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  sublabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
  },
  ladder: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  ladderTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  ladderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  ladderDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  ladderBar: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  ladderBarCurrent: {
    borderWidth: 1,
    borderColor: COLORS.primary + '60',
  },
  ladderLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  ladderPrice: {
    fontSize: 12,
    fontWeight: '700',
  },
});
