import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { getSignalColor, getSignalLabel, getSignalIcon } from '../utils/format';

export default function SignalBadge({ signal, size = 'medium' }) {
  const color = getSignalColor(signal);
  const label = getSignalLabel(signal);
  const icon = getSignalIcon(signal);

  const isSmall = size === 'small';

  return (
    <View style={[styles.badge, { backgroundColor: color + '20', borderColor: color }, isSmall && styles.badgeSmall]}>
      <Feather name={icon} size={isSmall ? 12 : 16} color={color} />
      <Text style={[styles.text, { color }, isSmall && styles.textSmall]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    gap: 5,
  },
  badgeSmall: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 3,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
  },
  textSmall: {
    fontSize: 11,
  },
});
