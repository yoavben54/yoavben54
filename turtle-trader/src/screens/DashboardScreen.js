import React, { useEffect, useCallback, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { COLORS, SPACING } from '../constants/theme';
import { STOCK_INFO } from '../constants/stocks';
import { formatDateTime } from '../utils/format';
import StockCard from '../components/StockCard';

export default function DashboardScreen({ navigation }) {
  const {
    watchlist,
    quotes,
    analyses,
    opportunities,
    loading,
    refreshing,
    hydrated,
    lastUpdate,
    initialLoad,
    refreshData,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterSignal, setFilterSignal] = useState('ALL');
  const didLoad = useRef(false);

  // Wait for stored settings and watchlist before the first fetch, so the
  // opening scan reflects the user's saved list rather than the defaults.
  useEffect(() => {
    if (!hydrated || didLoad.current) return;
    didLoad.current = true;
    initialLoad();
  }, [hydrated, initialLoad]);

  const onRefresh = useCallback(() => {
    refreshData();
  }, [refreshData]);

  const filteredWatchlist = watchlist.filter((symbol) => {
    const matchesSearch =
      !searchQuery ||
      symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
      STOCK_INFO[symbol]?.name.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesFilter =
      filterSignal === 'ALL' ||
      (filterSignal === 'BUY' && ['STRONG_BUY', 'BUY', 'NEAR_BREAKOUT'].includes(analyses[symbol]?.signal)) ||
      (filterSignal === 'SELL' && ['STRONG_SELL', 'SELL', 'NEAR_BREAKDOWN'].includes(analyses[symbol]?.signal)) ||
      (filterSignal === 'HOLD' && analyses[symbol]?.signal === 'HOLD');

    return matchesSearch && matchesFilter;
  });

  const renderHeader = () => (
    <View>
      {/* Title */}
      <View style={styles.titleRow}>
        <View>
          <Text style={styles.title}>Turtle Trader</Text>
          <Text style={styles.subtitle}>Breakout Trading System</Text>
        </View>
        {lastUpdate && (
          <Text style={styles.lastUpdate}>
            Updated {formatDateTime(lastUpdate)}
          </Text>
        )}
      </View>

      {/* Opportunities Banner */}
      {opportunities.length > 0 && (
        <View style={styles.oppBanner}>
          <Feather name="zap" size={18} color={COLORS.warning} />
          <View style={styles.oppContent}>
            <Text style={styles.oppTitle}>
              {opportunities.length} Active {opportunities.length === 1 ? 'Opportunity' : 'Opportunities'}
            </Text>
            <Text style={styles.oppDesc}>
              Top: {opportunities[0].symbol} — {opportunities[0].signalDetails}
            </Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('StockDetail', { symbol: opportunities[0].symbol })}>
            <Feather name="chevron-right" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
      )}

      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.searchBar}>
          <Feather name="search" size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search stocks..."
            placeholderTextColor={COLORS.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Feather name="x" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filterRow}>
        {['ALL', 'BUY', 'SELL', 'HOLD'].map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterBtn, filterSignal === f && styles.filterBtnActive]}
            onPress={() => setFilterSignal(f)}
          >
            <Text
              style={[styles.filterText, filterSignal === f && styles.filterTextActive]}
            >
              {f}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.sectionTitle}>
        Watchlist ({filteredWatchlist.length})
      </Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Analyzing markets...</Text>
        <Text style={styles.loadingSubtext}>Running Turtle Trader strategy on {watchlist.length} stocks</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredWatchlist}
        keyExtractor={(item) => item}
        renderItem={({ item: symbol }) => (
          <StockCard
            symbol={symbol}
            quote={quotes[symbol]}
            analysis={analyses[symbol]}
            onPress={(s) => navigation.navigate('StockDetail', { symbol: s })}
          />
        )}
        ListHeaderComponent={renderHeader}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        }
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Feather name="inbox" size={48} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>No stocks match your filter</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
  },
  loadingSubtext: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  list: {
    paddingBottom: 100,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  lastUpdate: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  oppBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warning + '15',
    marginHorizontal: SPACING.md,
    marginVertical: SPACING.sm,
    padding: SPACING.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.warning + '30',
    gap: 12,
  },
  oppContent: {
    flex: 1,
  },
  oppTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.warning,
  },
  oppDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  searchRow: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    padding: 0,
  },
  filterRow: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    gap: 8,
  },
  filterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterBtnActive: {
    backgroundColor: COLORS.primary + '20',
    borderColor: COLORS.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  filterTextActive: {
    color: COLORS.primary,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    color: COLORS.textMuted,
  },
});
