import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, SPACING } from '../constants/theme';
import { formatPrice, formatDateTime, getSignalColor, getSignalLabel } from '../utils/format';

export default function AlertCard({ alert, onPress }) {
  const color = getSignalColor(alert.type);
  const isBuy = ['STRONG_BUY', 'BUY', 'NEAR_BREAKOUT'].includes(alert.type);

  return (
    <TouchableOpacity
      style={[styles.card, !alert.read && styles.unread]}
      onPress={() => onPress?.(alert)}
      activeOpacity={0.7}
    >
      <View style={[styles.iconWrapper, { backgroundColor: color + '20' }]}>
        <Feather
          name={isBuy ? 'trending-up' : 'trending-down'}
          size={20}
          color={color}
        />
      </View>

      <View style={styles.content}>
        <View style={styles.headerRow}>
          <Text style={styles.symbol}>{alert.symbol}</Text>
          <View style={[styles.badge, { backgroundColor: color + '20', borderColor: color }]}>
            <Text style={[styles.badgeText, { color }]}>{getSignalLabel(alert.type)}</Text>
          </View>
        </View>

        <Text style={styles.message} numberOfLines={2}>{alert.message}</Text>

        <View style={styles.priceRow}>
          <Text style={styles.priceLabel}>Price: </Text>
          <Text style={[styles.priceValue, { color }]}>{formatPrice(alert.price)}</Text>

          {alert.levels && (
            <>
              <Text style={styles.separator}>|</Text>
              {isBuy ? (
                <>
                  <Text style={styles.priceLabel}>Target: </Text>
                  <Text style={styles.priceTarget}>{formatPrice(alert.levels.strongBuyPrice)}</Text>
                </>
              ) : (
                <>
                  <Text style={styles.priceLabel}>Stop: </Text>
                  <Text style={styles.priceStop}>{formatPrice(alert.levels.stopLoss)}</Text>
                </>
              )}
            </>
          )}
        </View>

        <Text style={styles.time}>{formatDateTime(alert.timestamp)}</Text>
      </View>

      {!alert.read && <View style={styles.unreadDot} />}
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
    alignItems: 'flex-start',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  unread: {
    borderColor: COLORS.primary + '40',
    backgroundColor: COLORS.surfaceLight,
  },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  symbol: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  message: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 6,
    lineHeight: 18,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  priceLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  priceValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  separator: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginHorizontal: 6,
  },
  priceTarget: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.success,
  },
  priceStop: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.danger,
  },
  time: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    marginTop: 4,
  },
});
