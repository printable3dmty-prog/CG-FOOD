import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { OrderStatus } from '../types';
import { statusColors, statusLabels, radius, spacing, fontSize } from '../theme/theme';

export default function StatusBadge({ estado }: { estado: OrderStatus }) {
  const color = statusColors[estado] ?? '#999';
  return (
    <View style={[styles.badge, { backgroundColor: color + '20' }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={[styles.text, { color }]}>{statusLabels[estado] ?? estado}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  text: {
    fontSize: fontSize.xs,
    fontWeight: '700',
  },
});
