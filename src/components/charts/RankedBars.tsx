import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../theme/theme';

export interface RankedItem {
  key: string;
  label: string;
  sublabel?: string;
  value: number;
}

interface Props {
  items: RankedItem[];
  formatValue: (n: number) => string;
  emptyText?: string;
}

// Ranking con barras horizontales de una sola serie; el valor va al final de cada fila.
export default function RankedBars({ items, formatValue, emptyText = 'Sin datos todavía.' }: Props) {
  if (items.length === 0) return <Text style={styles.empty}>{emptyText}</Text>;
  const max = Math.max(...items.map((i) => i.value));

  return (
    <View style={{ gap: spacing.sm + 4 }}>
      {items.map((item, idx) => (
        <View key={item.key}>
          <View style={styles.row}>
            <Text style={styles.label} numberOfLines={1}>
              {idx + 1}. {item.label}
            </Text>
            <Text style={styles.value}>{formatValue(item.value)}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.bar, { width: `${Math.max((item.value / max) * 100, 2)}%` }]} />
          </View>
          {item.sublabel ? <Text style={styles.sublabel}>{item.sublabel}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 },
  label: { flex: 1, fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary, marginRight: spacing.sm },
  value: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  track: { height: 10, borderRadius: 4, backgroundColor: colors.background },
  bar: { height: 10, borderRadius: 4, backgroundColor: colors.primary },
  sublabel: { fontSize: 11, color: colors.textMuted, marginTop: 3 },
  empty: { fontSize: fontSize.xs, color: colors.textMuted },
});
