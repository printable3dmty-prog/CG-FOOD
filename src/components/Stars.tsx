import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fontSize } from '../theme/theme';

interface Props {
  valor: number; // 0 a 5 (acepta medios en modo lectura)
  size?: number;
  onCambiar?: (estrellas: number) => void; // si viene, se puede tocar para calificar
}

// Fila de 5 estrellas: de solo lectura o para que el comprador elija su calificación.
export default function Stars({ valor, size = 16, onCambiar }: Props) {
  return (
    <View style={styles.row} accessibilityRole={onCambiar ? 'adjustable' : 'text'} accessibilityLabel={`${valor} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icono = valor >= n ? 'star' : valor >= n - 0.5 ? 'star-half' : 'star-outline';
        const estrella = <Ionicons name={icono} size={size} color={colors.warning} />;
        if (!onCambiar) return <View key={n}>{estrella}</View>;
        return (
          <TouchableOpacity
            key={n}
            onPress={() => onCambiar(n)}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            accessibilityLabel={`${n} estrella${n > 1 ? 's' : ''}`}
          >
            {estrella}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// "4.8 (12)" o "Nuevo" si el negocio aún no tiene calificaciones.
export function RatingLabel({ calificacion, total, size = 13 }: { calificacion: number; total?: number; size?: number }) {
  const nuevo = !total;
  return (
    <View style={styles.label}>
      <Ionicons name={nuevo ? 'sparkles' : 'star'} size={size} color={colors.warning} />
      <Text style={[styles.labelText, { fontSize: size - 1 }]}>
        {nuevo ? 'Nuevo' : `${calificacion.toFixed(1)} (${total})`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 4 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  labelText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
});
