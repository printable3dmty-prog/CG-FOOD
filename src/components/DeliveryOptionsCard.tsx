import React, { useState } from 'react';
import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, fontSize, shadow } from '../theme/theme';
import { useVendors } from '../context/VendorsContext';

// El vendedor decide cómo entrega: en su punto, llevándolo (solo dentro de CU) o ambas.
export default function DeliveryOptionsCard() {
  const { myVendor, updateMyVendor } = useVendors();
  const [guardando, setGuardando] = useState(false);
  if (!myVendor) return null;

  const recoger = myVendor.aceptaRecoger ?? true;
  const domicilio = myVendor.aceptaDomicilio ?? false;

  const cambiar = async (campo: 'aceptaRecoger' | 'aceptaDomicilio', valor: boolean) => {
    const otro = campo === 'aceptaRecoger' ? domicilio : recoger;
    if (!valor && !otro) {
      Alert.alert('Elige al menos una', 'Los compradores necesitan al menos una forma de recibir su pedido.');
      return;
    }
    setGuardando(true);
    try {
      await updateMyVendor({ [campo]: valor });
    } catch (err: any) {
      Alert.alert('No se pudo guardar', err?.message ?? 'Intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const fila = (icono: keyof typeof Ionicons.glyphMap, titulo: string, sub: string, valor: boolean, campo: 'aceptaRecoger' | 'aceptaDomicilio') => (
    <View style={styles.fila}>
      <Ionicons name={icono} size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.titulo}>{titulo}</Text>
        <Text style={styles.sub}>{sub}</Text>
      </View>
      <Switch
        value={valor}
        onValueChange={(v) => cambiar(campo, v)}
        disabled={guardando}
        trackColor={{ false: colors.border, true: colors.accent }}
        thumbColor={colors.white}
      />
    </View>
  );

  return (
    <View style={[styles.card, shadow.card]}>
      <Text style={styles.cardTitle}>¿Cómo entregas?</Text>
      {fila('location-outline', 'Pasan por él a mi punto', myVendor.ubicacion || 'Tu punto de venta', recoger, 'aceptaRecoger')}
      <View style={styles.sep} />
      {fila('bicycle-outline', 'Lo llevo a donde me digan', 'Solo dentro de Ciudad Universitaria', domicilio, 'aceptaDomicilio')}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  cardTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6 },
  titulo: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  sub: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  sep: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
});
