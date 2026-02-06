import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { COLORS, SPACING } from '../constants/theme';
import { formatPrice, formatNumber } from '../utils/format';

export default function PositionSizing({ positionSizing, atr, volatility, volatilityPercent }) {
  if (!positionSizing) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Position Sizing & Pyramiding</Text>

      {/* Volatility info */}
      <View style={styles.volRow}>
        <View style={styles.volItem}>
          <Text style={styles.volLabel}>ATR (20)</Text>
          <Text style={styles.volValue}>{formatPrice(atr)}</Text>
        </View>
        <View style={styles.volItem}>
          <Text style={styles.volLabel}>Volatility</Text>
          <Text style={[styles.volValue, { color: getVolColor(volatility) }]}>
            {volatility} ({volatilityPercent}%)
          </Text>
        </View>
      </View>

      {/* Unit info */}
      <View style={styles.unitInfo}>
        <View style={styles.unitRow}>
          <Text style={styles.unitLabel}>Shares per unit</Text>
          <Text style={styles.unitValue}>{formatNumber(positionSizing.unitSize)}</Text>
        </View>
        <View style={styles.unitRow}>
          <Text style={styles.unitLabel}>Max units</Text>
          <Text style={styles.unitValue}>{positionSizing.maxUnits}</Text>
        </View>
        <View style={styles.unitRow}>
          <Text style={styles.unitLabel}>Risk per unit</Text>
          <Text style={styles.unitValue}>{formatPrice(positionSizing.riskPerUnit)}</Text>
        </View>
        <View style={styles.unitRow}>
          <Text style={styles.unitLabel}>Total max risk</Text>
          <Text style={[styles.unitValue, { color: COLORS.warning }]}>
            {formatPrice(positionSizing.totalRisk)}
          </Text>
        </View>
      </View>

      {/* Pyramid levels */}
      {positionSizing.pyramidLevels?.length > 0 && (
        <View style={styles.pyramidSection}>
          <Text style={styles.pyramidTitle}>Pyramid Entry Levels</Text>
          {positionSizing.pyramidLevels.map((level, i) => (
            <View key={i} style={styles.pyramidRow}>
              <View style={styles.pyramidLeft}>
                <View style={[styles.pyramidIcon, {
                  backgroundColor: i === 0 ? COLORS.success + '20' : COLORS.primary + '20',
                }]}>
                  <Feather
                    name={i === 0 ? 'log-in' : 'plus'}
                    size={14}
                    color={i === 0 ? COLORS.success : COLORS.primary}
                  />
                </View>
                <View>
                  <Text style={styles.pyramidAction}>{level.action}</Text>
                  <Text style={styles.pyramidShares}>{level.shares} shares</Text>
                </View>
              </View>
              <Text style={styles.pyramidPrice}>{formatPrice(level.price)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function getVolColor(volatility) {
  switch (volatility) {
    case 'Very High': return COLORS.danger;
    case 'High': return COLORS.warning;
    case 'Low': return COLORS.primary;
    default: return COLORS.success;
  }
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
  volRow: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  volItem: {
    flex: 1,
    backgroundColor: COLORS.card,
    padding: SPACING.sm,
    borderRadius: 8,
  },
  volLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginBottom: 2,
  },
  volValue: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  unitInfo: {
    backgroundColor: COLORS.card,
    borderRadius: 8,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
  },
  unitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  unitLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  unitValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  pyramidSection: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.md,
  },
  pyramidTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  pyramidRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border + '40',
  },
  pyramidLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pyramidIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pyramidAction: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  pyramidShares: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  pyramidPrice: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
