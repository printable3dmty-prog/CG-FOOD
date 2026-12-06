import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../theme/theme';

export interface ColumnDatum {
  key: string;
  axisLabel: string; // texto corto bajo la barra
  detail: string; // texto completo al tocar la barra (equivale al tooltip)
  value: number;
}

interface Props {
  data: ColumnDatum[];
  formatValue: (n: number) => string;
  height?: number;
  emptyText?: string;
}

// Gráfica de columnas de una sola serie (sin leyenda: el título de la tarjeta dice qué se grafica).
// Specs: barras de máx. 24px con punta redondeada de 4px, línea base fina, solo se etiqueta
// el valor máximo; al tocar una barra se muestra su detalle debajo.
export default function ColumnChart({ data, formatValue, height = 140, emptyText = 'Sin datos todavía.' }: Props) {
  const max = Math.max(0, ...data.map((d) => d.value));
  const maxIndex = data.findIndex((d) => d.value === max);
  const [selected, setSelected] = useState<number | null>(null);

  if (max === 0) {
    return (
      <View style={[styles.empty, { height }]}>
        <Text style={styles.emptyText}>{emptyText}</Text>
      </View>
    );
  }

  const active = selected ?? maxIndex;
  const labelSpace = 18; // espacio para la etiqueta del máximo

  return (
    <View>
      <View style={[styles.plot, { height: height + labelSpace }]}>
        {data.map((d, i) => {
          const barHeight = (d.value / max) * height;
          const isActive = i === active;
          return (
            <Pressable
              key={d.key}
              style={styles.slot}
              onPress={() => setSelected(i)}
              accessibilityRole="button"
              accessibilityLabel={`${d.detail}: ${formatValue(d.value)}`}
            >
              {i === maxIndex && <Text style={styles.maxLabel} numberOfLines={1}>{formatValue(d.value)}</Text>}
              <View
                style={[
                  styles.bar,
                  {
                    height: d.value > 0 ? Math.max(barHeight, 3) : 0,
                    backgroundColor: isActive ? colors.primaryDark : colors.primary,
                    opacity: selected === null || isActive ? 1 : 0.55,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.baseline} />
      <View style={styles.axis}>
        {data.map((d) => (
          <Text key={d.key} style={styles.axisLabel} numberOfLines={1}>
            {d.axisLabel}
          </Text>
        ))}
      </View>
      <Text style={styles.detail}>
        {data[active].detail}: <Text style={styles.detailValue}>{formatValue(data[active].value)}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { flexDirection: 'row', alignItems: 'flex-end' },
  slot: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 1 },
  bar: { width: '70%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  maxLabel: { fontSize: 10, fontWeight: '700', color: colors.textSecondary, marginBottom: 2, minWidth: 40, textAlign: 'center' },
  baseline: { height: 1, backgroundColor: colors.border },
  axis: { flexDirection: 'row', marginTop: 4 },
  axisLabel: { flex: 1, textAlign: 'center', fontSize: 10, color: colors.textMuted },
  detail: { marginTop: spacing.sm, fontSize: fontSize.xs, color: colors.textSecondary },
  detailValue: { fontWeight: '800', color: colors.textPrimary },
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: fontSize.xs, color: colors.textMuted },
});
