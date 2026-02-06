import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { COLORS, SPACING } from '../constants/theme';
import AlertCard from '../components/AlertCard';

export default function AlertsScreen({ navigation }) {
  const { alerts, analyses, watchlist, dispatch } = useApp();
  const [tab, setTab] = useState('alerts'); // 'alerts' | 'signals'

  const unreadCount = alerts.filter((a) => !a.read).length;

  const handleAlertPress = (alert) => {
    dispatch({ type: 'MARK_ALERT_READ', payload: alert.id });
    navigation.navigate('Dashboard', {
      screen: 'DashboardMain',
    });
    // Navigate to stock detail after a small delay to let tab switch
    setTimeout(() => {
      navigation.navigate('Dashboard', {
        screen: 'StockDetail',
        params: { symbol: alert.symbol },
      });
    }, 100);
  };

  const handleClearAlerts = () => {
    Alert.alert(
      'Clear All Alerts',
      'Are you sure you want to clear all alerts?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Clear', style: 'destructive', onPress: () => dispatch({ type: 'CLEAR_ALERTS' }) },
      ]
    );
  };

  // Generate current signals overview from analyses
  const currentSignals = watchlist
    .map((symbol) => {
      const a = analyses[symbol];
      if (!a || a.error) return null;
      return { symbol, ...a };
    })
    .filter(Boolean)
    .sort((a, b) => b.signalStrength - a.signalStrength);

  const buySignals = currentSignals.filter((s) =>
    ['STRONG_BUY', 'BUY', 'NEAR_BREAKOUT'].includes(s.signal)
  );
  const sellSignals = currentSignals.filter((s) =>
    ['STRONG_SELL', 'SELL', 'NEAR_BREAKDOWN'].includes(s.signal)
  );
  const holdSignals = currentSignals.filter((s) => s.signal === 'HOLD');

  const renderSignalsTab = () => (
    <FlatList
      data={[{ key: 'header' }, ...currentSignals]}
      keyExtractor={(item, index) => item.key || `${item.symbol}-${index}`}
      renderItem={({ item }) => {
        if (item.key === 'header') {
          return (
            <View style={styles.signalSummary}>
              <View style={styles.summaryRow}>
                <SummaryBox
                  label="Buy Signals"
                  count={buySignals.length}
                  color={COLORS.success}
                  icon="trending-up"
                />
                <SummaryBox
                  label="Sell Signals"
                  count={sellSignals.length}
                  color={COLORS.danger}
                  icon="trending-down"
                />
                <SummaryBox
                  label="Hold"
                  count={holdSignals.length}
                  color={COLORS.textMuted}
                  icon="minus"
                />
              </View>
            </View>
          );
        }

        const isBuy = ['STRONG_BUY', 'BUY', 'NEAR_BREAKOUT'].includes(item.signal);
        const isSell = ['STRONG_SELL', 'SELL', 'NEAR_BREAKDOWN'].includes(item.signal);
        const signalColor = isBuy ? COLORS.success : isSell ? COLORS.danger : COLORS.textMuted;

        return (
          <TouchableOpacity
            style={styles.signalRow}
            onPress={() => navigation.navigate('Dashboard', {
              screen: 'StockDetail',
              params: { symbol: item.symbol },
            })}
            activeOpacity={0.7}
          >
            <View style={[styles.signalIcon, { backgroundColor: signalColor + '20' }]}>
              <Feather
                name={isBuy ? 'arrow-up-circle' : isSell ? 'arrow-down-circle' : 'minus-circle'}
                size={18}
                color={signalColor}
              />
            </View>
            <View style={styles.signalContent}>
              <View style={styles.signalTop}>
                <Text style={styles.signalSymbol}>{item.symbol}</Text>
                <Text style={[styles.signalType, { color: signalColor }]}>
                  {item.signal.replace('_', ' ')}
                </Text>
              </View>
              <Text style={styles.signalDetail} numberOfLines={1}>{item.signalDetails}</Text>
              <View style={styles.signalPrices}>
                <Text style={styles.priceTag}>
                  Buy: ${item.levels?.buyPrice}
                </Text>
                <Text style={styles.priceSep}>|</Text>
                <Text style={styles.priceTag}>
                  Sell: ${item.levels?.sellPrice}
                </Text>
                <Text style={styles.priceSep}>|</Text>
                <Text style={styles.priceTag}>
                  Stop: ${item.levels?.stopLoss}
                </Text>
              </View>
            </View>
            <Feather name="chevron-right" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        );
      }}
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        <EmptyState icon="bar-chart-2" text="No signals available. Pull to refresh." />
      }
    />
  );

  const renderAlertsTab = () => (
    <FlatList
      data={alerts}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <AlertCard alert={item} onPress={handleAlertPress} />
      )}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        alerts.length > 0 ? (
          <View style={styles.alertsHeader}>
            <Text style={styles.alertsCount}>
              {unreadCount > 0 ? `${unreadCount} unread` : 'All read'}
            </Text>
            <TouchableOpacity onPress={handleClearAlerts}>
              <Text style={styles.clearBtn}>Clear All</Text>
            </TouchableOpacity>
          </View>
        ) : null
      }
      ListEmptyComponent={
        <EmptyState
          icon="bell-off"
          text="No alerts yet"
          subtext="Alerts will appear when signals change for your watchlist stocks. The app checks periodically for breakouts and breakdowns."
        />
      }
    />
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Alerts & Signals</Text>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, tab === 'signals' && styles.tabActive]}
          onPress={() => setTab('signals')}
        >
          <Feather name="activity" size={16} color={tab === 'signals' ? COLORS.primary : COLORS.textMuted} />
          <Text style={[styles.tabText, tab === 'signals' && styles.tabTextActive]}>
            Live Signals
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, tab === 'alerts' && styles.tabActive]}
          onPress={() => setTab('alerts')}
        >
          <Feather name="bell" size={16} color={tab === 'alerts' ? COLORS.primary : COLORS.textMuted} />
          <Text style={[styles.tabText, tab === 'alerts' && styles.tabTextActive]}>
            Alerts {unreadCount > 0 ? `(${unreadCount})` : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'signals' ? renderSignalsTab() : renderAlertsTab()}
    </View>
  );
}

function SummaryBox({ label, count, color, icon }) {
  return (
    <View style={[summaryStyles.box, { borderColor: color + '30' }]}>
      <Feather name={icon} size={20} color={color} />
      <Text style={[summaryStyles.count, { color }]}>{count}</Text>
      <Text style={summaryStyles.label}>{label}</Text>
    </View>
  );
}

function EmptyState({ icon, text, subtext }) {
  return (
    <View style={styles.emptyContainer}>
      <Feather name={icon} size={48} color={COLORS.textMuted} />
      <Text style={styles.emptyText}>{text}</Text>
      {subtext && <Text style={styles.emptySubtext}>{subtext}</Text>}
    </View>
  );
}

const summaryStyles = StyleSheet.create({
  box: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    borderWidth: 1,
    gap: 4,
  },
  count: {
    fontSize: 24,
    fontWeight: '800',
  },
  label: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  tabActive: {
    backgroundColor: COLORS.primary + '15',
    borderColor: COLORS.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tabTextActive: {
    color: COLORS.primary,
  },
  list: {
    paddingBottom: 100,
  },
  signalSummary: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  signalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    marginHorizontal: SPACING.md,
    marginVertical: 3,
    padding: SPACING.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  signalIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signalContent: {
    flex: 1,
  },
  signalTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  signalSymbol: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  signalType: {
    fontSize: 11,
    fontWeight: '700',
  },
  signalDetail: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: 4,
  },
  signalPrices: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  priceTag: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  priceSep: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  alertsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  alertsCount: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  clearBtn: {
    fontSize: 13,
    color: COLORS.danger,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 80,
    paddingHorizontal: SPACING.xl,
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
