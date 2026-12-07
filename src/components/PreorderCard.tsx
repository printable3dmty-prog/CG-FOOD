import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, fontSize, shadow } from '../theme/theme';
import Button from './Button';
import { useVendors } from '../context/VendorsContext';
import { cuandoLlega, opcionesDeLlegada } from '../lib/horas';

// Pre-orden: el vendedor avisa a qué hora llega al campus y los compradores le van apartando
// pedidos desde antes. Sirve cuando trae la comida contada y quiere venderla antes de llegar.
export default function PreorderCard() {
  const { myVendor, updateMyVendor } = useVendors();
  const activa = !!myVendor?.preorden && !!myVendor.llegadaEn && myVendor.llegadaEn > Date.now();
  const opciones = useMemo(() => opcionesDeLlegada(), [myVendor?.llegadaEn]);
  // Por defecto, ~1 hora después de ahora (la primera opción es en 30 min).
  const [indice, setIndice] = useState(() => Math.min(2, opciones.length - 1));
  const [editando, setEditando] = useState(false);
  const [guardando, setGuardando] = useState(false);

  if (!myVendor) return null;

  const elegida = opciones[Math.max(0, Math.min(indice, opciones.length - 1))];

  const guardar = async (llegadaEn: number | null) => {
    setGuardando(true);
    try {
      await updateMyVendor({ llegadaEn });
      setEditando(false);
    } catch (err: any) {
      Alert.alert('No se pudo guardar', err?.message ?? 'Intenta de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const mover = (delta: number) => setIndice((i) => Math.max(0, Math.min(opciones.length - 1, i + delta)));

  return (
    <View style={[styles.card, shadow.card]}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Ionicons name="time" size={20} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Pre-orden</Text>
          <Text style={styles.subtitle}>
            {activa
              ? `Recibes pedidos para cuando llegues ${cuandoLlega(myVendor.llegadaEn!)}`
              : '¿Traes la comida contada? Deja que te aparten pedidos antes de llegar al campus.'}
          </Text>
        </View>
      </View>

      {(editando || !activa) && (
        <>
          <Text style={styles.label}>¿A qué hora llegas?</Text>
          <View style={styles.picker}>
            <TouchableOpacity style={styles.stepBtn} onPress={() => mover(-1)} disabled={indice <= 0} accessibilityLabel="15 minutos antes">
              <Ionicons name="remove" size={20} color={indice <= 0 ? colors.textMuted : colors.textPrimary} />
            </TouchableOpacity>
            <Text style={styles.hora}>{elegida ? cuandoLlega(elegida) : '—'}</Text>
            <TouchableOpacity
              style={styles.stepBtn}
              onPress={() => mover(1)}
              disabled={indice >= opciones.length - 1}
              accessibilityLabel="15 minutos después"
            >
              <Ionicons name="add" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
          <View style={styles.atajos}>
            {[-4, 4, 8].map((d) => (
              <TouchableOpacity key={d} style={styles.atajo} onPress={() => mover(d)}>
                <Text style={styles.atajoText}>{d > 0 ? `+${d / 4} h` : `−${-d / 4} h`}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Button
            label={activa ? 'Guardar nueva hora' : 'Abrir pre-órdenes'}
            onPress={() => elegida && guardar(elegida)}
            loading={guardando}
            style={{ marginTop: spacing.md }}
          />
          {editando && (
            <Button label="Cancelar" variant="outline" onPress={() => setEditando(false)} style={{ marginTop: spacing.sm }} />
          )}
        </>
      )}

      {activa && !editando && (
        <View style={styles.acciones}>
          <Button label="Cambiar hora" variant="outline" onPress={() => setEditando(true)} fullWidth={false} style={{ flex: 1 }} />
          <Button
            label="Ya llegué"
            onPress={() => guardar(null)}
            loading={guardando}
            fullWidth={false}
            style={{ flex: 1 }}
          />
        </View>
      )}
      {activa && !editando && (
        <Text style={styles.nota}>
          "Ya llegué" quita la pre-orden y sigues abierto normal. Si llega la hora, pasa solo.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  header: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary + '15', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2, lineHeight: 17 },
  label: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textSecondary, marginTop: spacing.md, marginBottom: 6 },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 4,
  },
  stepBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  hora: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary, flex: 1, textAlign: 'center' },
  atajos: { flexDirection: 'row', gap: 8, marginTop: 8 },
  atajo: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.background },
  atajoText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textSecondary },
  acciones: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  nota: { fontSize: 11, color: colors.textMuted, marginTop: spacing.sm, lineHeight: 15 },
});
