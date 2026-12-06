import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize } from '../theme/theme';
import { aplicarActualizacion, buscarActualizacion, versionInstalada } from '../lib/actualizaciones';

// Renglón del perfil: "Buscar actualizaciones" con la versión instalada.
export default function UpdateMenuItem() {
  const [buscando, setBuscando] = useState(false);
  const { apk, update } = versionInstalada();

  const buscar = async () => {
    setBuscando(true);
    const r = await buscarActualizacion();
    setBuscando(false);
    if (r === 'descargada') {
      Alert.alert('Actualización lista', 'Se descargó una nueva versión. La app se reiniciará para aplicarla.', [
        { text: 'Más tarde', style: 'cancel' },
        { text: 'Actualizar ahora', onPress: () => aplicarActualizacion() },
      ]);
    } else if (r === 'al_dia') {
      Alert.alert('Todo al día', 'Ya tienes la versión más reciente.');
    } else if (r === 'no_disponible') {
      Alert.alert('No disponible', 'Las actualizaciones solo funcionan en la app instalada (APK).');
    } else {
      Alert.alert('Sin conexión', 'No se pudo buscar la actualización. Revisa tu internet e intenta de nuevo.');
    }
  };

  return (
    <TouchableOpacity style={styles.item} onPress={buscar} disabled={buscando} accessibilityRole="button">
      <Ionicons name="refresh-outline" size={20} color={colors.textSecondary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>Buscar actualizaciones</Text>
        <Text style={styles.meta}>
          Versión {apk} · actualización: {update}
        </Text>
      </View>
      {buscando ? <ActivityIndicator color={colors.primary} /> : <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
  },
  label: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },
  meta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
