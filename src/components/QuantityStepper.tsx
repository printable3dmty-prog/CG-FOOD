import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, fontSize } from '../theme/theme';

interface Props {
  cantidad: number;
  onIncrease: () => void;
  onDecrease: () => void;
  size?: 'sm' | 'md';
}

export default function QuantityStepper({ cantidad, onIncrease, onDecrease, size = 'md' }: Props) {
  const dim = size === 'sm' ? 28 : 34;
  return (
    <View style={styles.row}>
      <TouchableOpacity
        onPress={onDecrease}
        style={[styles.btn, { width: dim, height: dim, borderRadius: dim / 2 }]}
      >
        <Ionicons name="remove" size={16} color={colors.primary} />
      </TouchableOpacity>
      <Text style={styles.count}>{cantidad}</Text>
      <TouchableOpacity
        onPress={onIncrease}
        style={[styles.btn, styles.btnFilled, { width: dim, height: dim, borderRadius: dim / 2 }]}
      >
        <Ionicons name="add" size={16} color={colors.white} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  btnFilled: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  count: {
    minWidth: 20,
    textAlign: 'center',
    fontSize: fontSize.md,
    fontWeight: '700',
    color: colors.textPrimary,
  },
});
