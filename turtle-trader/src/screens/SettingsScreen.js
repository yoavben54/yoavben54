import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Switch,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { COLORS, SPACING } from '../constants/theme';
import { formatNumber } from '../utils/format';

export default function SettingsScreen() {
  const { settings, dispatch, watchlist, hydrated } = useApp();
  const [localSettings, setLocalSettings] = useState({ ...settings });
  const [newSymbol, setNewSymbol] = useState('');
  const [hasChanges, setHasChanges] = useState(false);

  // Stored settings can arrive after this screen mounts. Adopt them unless
  // the user has already started editing, which would discard their input.
  useEffect(() => {
    if (hydrated && !hasChanges) setLocalSettings({ ...settings });
  }, [hydrated, settings, hasChanges]);

  const updateLocal = (key, value) => {
    setLocalSettings((prev) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const handleSave = () => {
    dispatch({ type: 'UPDATE_SETTINGS', payload: localSettings });
    setHasChanges(false);
    Alert.alert('Settings Saved', 'Your strategy parameters have been updated. Data will re-analyze on next refresh.');
  };

  const handleAddSymbol = () => {
    const sym = newSymbol.trim().toUpperCase();
    if (!sym) return;
    if (watchlist.includes(sym)) {
      Alert.alert('Duplicate', `${sym} is already in your watchlist.`);
      return;
    }
    dispatch({ type: 'ADD_TO_WATCHLIST', payload: sym });
    setNewSymbol('');
  };

  const handleRemoveSymbol = (symbol) => {
    Alert.alert('Remove Stock', `Remove ${symbol} from watchlist?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => dispatch({ type: 'REMOVE_FROM_WATCHLIST', payload: symbol }),
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Settings</Text>

      {/* Strategy Parameters */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Feather name="sliders" size={18} color={COLORS.primary} />
          <Text style={styles.sectionTitle}>Strategy Parameters</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardSubtitle}>System 1 (Short-term)</Text>
          <SettingRow
            label="Entry Period (days)"
            value={localSettings.entryPeriod}
            onChange={(v) => updateLocal('entryPeriod', parseInt(v) || 20)}
          />
          <SettingRow
            label="Exit Period (days)"
            value={localSettings.exitPeriod}
            onChange={(v) => updateLocal('exitPeriod', parseInt(v) || 10)}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardSubtitle}>System 2 (Long-term)</Text>
          <SettingRow
            label="Entry Period (days)"
            value={localSettings.longEntryPeriod}
            onChange={(v) => updateLocal('longEntryPeriod', parseInt(v) || 55)}
          />
          <SettingRow
            label="Exit Period (days)"
            value={localSettings.longExitPeriod}
            onChange={(v) => updateLocal('longExitPeriod', parseInt(v) || 20)}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardSubtitle}>Risk Management</Text>
          <SettingRow
            label="ATR Period (days)"
            value={localSettings.atrPeriod}
            onChange={(v) => updateLocal('atrPeriod', parseInt(v) || 20)}
          />
          <SettingRow
            label="Max Pyramid Units"
            value={localSettings.maxPyramidUnits}
            onChange={(v) => updateLocal('maxPyramidUnits', parseInt(v) || 4)}
          />
        </View>
      </View>

      {/* Account Settings */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Feather name="dollar-sign" size={18} color={COLORS.success} />
          <Text style={styles.sectionTitle}>Account</Text>
        </View>

        <View style={styles.card}>
          <SettingRow
            label="Account Size ($)"
            value={localSettings.accountSize}
            onChange={(v) => updateLocal('accountSize', parseInt(v) || 100000)}
          />
          <SettingRow
            label="Risk Per Trade (%)"
            value={localSettings.riskPercent}
            onChange={(v) => updateLocal('riskPercent', parseFloat(v) || 1)}
          />
        </View>
      </View>

      {/* App Settings */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Feather name="settings" size={18} color={COLORS.accent} />
          <Text style={styles.sectionTitle}>App Settings</Text>
        </View>

        <View style={styles.card}>
          <SettingRow
            label="Price Refresh (sec)"
            value={localSettings.quoteInterval}
            onChange={(v) => updateLocal('quoteInterval', parseInt(v) || 60)}
          />
          <SettingRow
            label="Signal Scan (sec)"
            value={localSettings.scanInterval}
            onChange={(v) => updateLocal('scanInterval', parseInt(v) || 300)}
          />
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Enable Alerts</Text>
            <Switch
              value={localSettings.alertsEnabled}
              onValueChange={(v) => updateLocal('alertsEnabled', v)}
              trackColor={{ true: COLORS.primary, false: COLORS.card }}
              thumbColor={COLORS.text}
            />
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Push Notifications</Text>
            <Switch
              value={localSettings.notificationsEnabled}
              onValueChange={(v) => updateLocal('notificationsEnabled', v)}
              trackColor={{ true: COLORS.primary, false: COLORS.card }}
              thumbColor={COLORS.text}
            />
          </View>
        </View>
      </View>

      {/* Save Button */}
      {hasChanges && (
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Feather name="check" size={18} color={COLORS.text} />
          <Text style={styles.saveBtnText}>Save Changes</Text>
        </TouchableOpacity>
      )}

      {/* Watchlist Management */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Feather name="list" size={18} color={COLORS.warning} />
          <Text style={styles.sectionTitle}>Watchlist ({watchlist.length})</Text>
        </View>

        <View style={styles.addRow}>
          <TextInput
            style={styles.addInput}
            placeholder="Add symbol (e.g. AAPL)"
            placeholderTextColor={COLORS.textMuted}
            value={newSymbol}
            onChangeText={setNewSymbol}
            autoCapitalize="characters"
            returnKeyType="done"
            onSubmitEditing={handleAddSymbol}
          />
          <TouchableOpacity style={styles.addBtn} onPress={handleAddSymbol}>
            <Feather name="plus" size={18} color={COLORS.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          {watchlist.map((symbol) => (
            <View key={symbol} style={styles.watchlistItem}>
              <Text style={styles.watchlistSymbol}>{symbol}</Text>
              <TouchableOpacity onPress={() => handleRemoveSymbol(symbol)}>
                <Feather name="x" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </View>

      {/* Strategy Info */}
      <View style={[styles.section, styles.infoBox]}>
        <Text style={styles.infoTitle}>About Turtle Trader Strategy</Text>
        <Text style={styles.infoText}>
          The Turtle Trading system was developed by Richard Dennis and William Eckhardt in 1983.
          It uses Donchian Channel breakouts to identify trends and ATR-based position sizing
          to manage risk.{'\n\n'}
          <Text style={styles.infoBold}>System 1:</Text> 20-day breakout entry, 10-day low exit{'\n'}
          <Text style={styles.infoBold}>System 2:</Text> 55-day breakout entry, 20-day low exit{'\n'}
          <Text style={styles.infoBold}>Position Size:</Text> Based on account risk / (2 x ATR){'\n'}
          <Text style={styles.infoBold}>Pyramiding:</Text> Add units at 0.5 ATR intervals (max 4){'\n'}
          <Text style={styles.infoBold}>Stop Loss:</Text> 2 x ATR below entry price
        </Text>
      </View>

      <View style={{ height: 100 }} />
    </ScrollView>
  );
}

function SettingRow({ label, value, onChange }) {
  return (
    <View style={styles.settingRow}>
      <Text style={styles.settingLabel}>{label}</Text>
      <TextInput
        style={styles.settingInput}
        value={String(value)}
        onChangeText={onChange}
        keyboardType="numeric"
        selectTextOnFocus
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: SPACING.md,
    paddingBottom: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  section: {
    marginBottom: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
  },
  cardSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border + '40',
  },
  settingLabel: {
    fontSize: 14,
    color: COLORS.text,
    flex: 1,
  },
  settingInput: {
    backgroundColor: COLORS.card,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
    minWidth: 80,
    textAlign: 'right',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  switchLabel: {
    fontSize: 14,
    color: COLORS.text,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primaryDark,
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: SPACING.lg,
    gap: 8,
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  addRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  addInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  addBtn: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 10,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  watchlistItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border + '40',
  },
  watchlistSymbol: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  infoBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primary,
    marginBottom: SPACING.sm,
  },
  infoText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  infoBold: {
    fontWeight: '700',
    color: COLORS.text,
  },
});
