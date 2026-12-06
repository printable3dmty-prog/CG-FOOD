import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import Button from '../../components/Button';
import * as adminApi from '../../api/admin';
import { EstadoAprobacion } from '../../types';

const FILTROS: { estado: EstadoAprobacion; label: string }[] = [
  { estado: 'pendiente', label: 'Pendientes' },
  { estado: 'aprobado', label: 'Aprobados' },
  { estado: 'rechazado', label: 'Rechazados' },
];

function horasDesde(ms: number | null | undefined): string {
  if (!ms) return '';
  const horas = Math.floor((Date.now() - ms) / 3_600_000);
  return horas < 1 ? 'hace menos de 1 hora' : horas < 48 ? `hace ${horas} h` : `hace ${Math.floor(horas / 24)} días`;
}

// Pantalla de administración: revisar solicitudes de vendedores (24 a 48 horas hábiles).
// Solo se muestra a usuarios cuyo correo está en ADMIN_EMAILS del backend.
export default function AdminVendorsScreen() {
  const [estado, setEstado] = useState<EstadoAprobacion>('pendiente');
  const [solicitudes, setSolicitudes] = useState<adminApi.SolicitudVendedor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rechazando, setRechazando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSolicitudes(await adminApi.listSolicitudes(estado));
    } catch (err: any) {
      setError(err?.message ?? 'No se pudieron cargar las solicitudes.');
    } finally {
      setLoading(false);
    }
  }, [estado]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  const revisar = async (id: string, decision: 'aprobado' | 'rechazado') => {
    if (decision === 'rechazado' && !motivo.trim()) {
      setError('Escribe el motivo del rechazo; se le enviará al vendedor.');
      return;
    }
    setError('');
    setEnviando(id);
    try {
      await adminApi.revisarSolicitud(id, decision, decision === 'rechazado' ? motivo.trim() : undefined);
      setRechazando(null);
      setMotivo('');
      await cargar();
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo guardar la revisión.');
    } finally {
      setEnviando(null);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={cargar} />}
    >
      <View style={styles.filtros}>
        {FILTROS.map((f) => (
          <Text
            key={f.estado}
            onPress={() => setEstado(f.estado)}
            style={[styles.chip, estado === f.estado && styles.chipActive]}
          >
            {f.label}
          </Text>
        ))}
      </View>

      {error !== '' && <Text style={styles.error}>{error}</Text>}
      {loading && <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.lg }} />}
      {!loading && solicitudes.length === 0 && <Text style={styles.empty}>No hay solicitudes en esta lista.</Text>}

      {solicitudes.map((v) => (
        <View key={v.id} style={[styles.card, shadow.card]}>
          <View style={styles.headerRow}>
            <Text style={styles.emoji}>{v.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.nombre}>{v.nombre}</Text>
              <Text style={styles.meta}>
                {v.categoria} · {v.ubicacion}
              </Text>
            </View>
          </View>
          <Text style={styles.meta}>
            Solicitante: {v.ownerNombre ?? '—'} ({v.ownerCorreo ?? 'sin correo'})
          </Text>
          <Text style={styles.meta}>RFC: {v.rfc || 'no registrado'}</Text>
          <Text style={styles.meta}>
            Aceptó responsabilidad sanitaria: {v.responsabilidadAceptada ? 'sí' : 'no (app anterior)'}
          </Text>
          {v.solicitadoEn ? <Text style={styles.meta}>Solicitado {horasDesde(v.solicitadoEn)}</Text> : null}
          {v.motivoRechazo ? <Text style={styles.meta}>Motivo de rechazo: {v.motivoRechazo}</Text> : null}

          {estado !== 'aprobado' && (
            <View style={{ marginTop: spacing.md }}>
              {rechazando === v.id ? (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Motivo del rechazo (lo verá el vendedor)"
                    placeholderTextColor={colors.textMuted}
                    value={motivo}
                    onChangeText={setMotivo}
                    multiline
                  />
                  <View style={styles.actions}>
                    <Button
                      label="Confirmar rechazo"
                      onPress={() => revisar(v.id, 'rechazado')}
                      loading={enviando === v.id}
                      style={{ flex: 1 }}
                    />
                    <Button label="Cancelar" variant="ghost" onPress={() => setRechazando(null)} style={{ flex: 1 }} />
                  </View>
                </>
              ) : (
                <View style={styles.actions}>
                  <Button label="Aprobar" onPress={() => revisar(v.id, 'aprobado')} loading={enviando === v.id} style={{ flex: 1 }} />
                  {estado === 'pendiente' && (
                    <Button
                      label="Rechazar"
                      variant="outline"
                      onPress={() => {
                        setMotivo('');
                        setRechazando(v.id);
                      }}
                      style={{ flex: 1 }}
                    />
                  )}
                </View>
              )}
            </View>
          )}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  filtros: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.textSecondary,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  chipActive: { backgroundColor: colors.primary, color: colors.white, borderColor: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  emoji: { fontSize: 28 },
  nombre: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary },
  meta: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  input: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 60,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  error: { color: colors.danger, fontSize: fontSize.xs, fontWeight: '600', marginBottom: spacing.sm },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, marginTop: spacing.lg, textAlign: 'center' },
});
