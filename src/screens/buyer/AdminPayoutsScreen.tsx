import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import Button from '../../components/Button';
import * as adminApi from '../../api/admin';

type Pestana = 'pendiente' | 'pagada' | 'reembolsos';

const PESTANAS: { id: Pestana; label: string }[] = [
  { id: 'pendiente', label: 'Por transferir' },
  { id: 'pagada', label: 'Transferidas' },
  { id: 'reembolsos', label: 'Reembolsos' },
];

const money = (n: number) => `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (ms: number) => new Date(ms).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const clabeLegible = (c: string) => c.replace(/(\d{3})(\d{3})(\d{11})(\d)/, '$1 $2 $3 $4');

// Administración: transferencias pendientes a vendedores (ventas pagadas con Mercado Pago)
// y devoluciones de pedidos pagados que se cancelaron. Se marcan a mano después de hacer
// la transferencia SPEI o el reembolso desde el panel de Mercado Pago.
export default function AdminPayoutsScreen() {
  const [pestana, setPestana] = useState<Pestana>('pendiente');
  const [liquidaciones, setLiquidaciones] = useState<adminApi.LiquidacionAdmin[]>([]);
  const [reembolsos, setReembolsos] = useState<adminApi.ReembolsoPendiente[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [pagando, setPagando] = useState<string | null>(null);
  const [referencia, setReferencia] = useState('');
  const [enviando, setEnviando] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (pestana === 'reembolsos') setReembolsos(await adminApi.listReembolsos());
      else setLiquidaciones(await adminApi.listLiquidaciones(pestana));
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo cargar la lista.');
    } finally {
      setLoading(false);
    }
  }, [pestana]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  const accion = async (id: string, fn: () => Promise<unknown>) => {
    setError('');
    setAviso('');
    setEnviando(id);
    try {
      await fn();
      setPagando(null);
      setReferencia('');
      await cargar();
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo guardar.');
    } finally {
      setEnviando(null);
    }
  };

  const generar = () =>
    accion('generar', async () => {
      const n = await adminApi.generarLiquidaciones();
      setAviso(n === 0 ? 'No hay saldos nuevos por liquidar.' : `${n} transferencia(s) nueva(s) por hacer.`);
    });

  const totalPendiente = liquidaciones.reduce((s, l) => s + l.monto, 0);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={cargar} />}
    >
      <View style={styles.filtros}>
        {PESTANAS.map((p) => (
          <Text key={p.id} onPress={() => setPestana(p.id)} style={[styles.chip, pestana === p.id && styles.chipActive]}>
            {p.label}
          </Text>
        ))}
      </View>

      {pestana === 'pendiente' && (
        <View style={[styles.card, shadow.card]}>
          <Text style={styles.meta}>
            Se generan solas cada 15 minutos: cuando un vendedor junta $300 o, cada lunes, por lo entregado la semana anterior.
            Haz la transferencia SPEI desde tu cuenta de Mercado Pago y márcala aquí con su clave de rastreo.
          </Text>
          {liquidaciones.length > 0 && <Text style={styles.total}>Total por transferir: {money(totalPendiente)}</Text>}
          <Button label="Revisar saldos ahora" variant="outline" onPress={generar} loading={enviando === 'generar'} style={{ marginTop: spacing.sm }} />
        </View>
      )}

      {aviso !== '' && <Text style={styles.aviso}>{aviso}</Text>}
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      {loading && <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.lg }} />}

      {!loading && pestana !== 'reembolsos' && liquidaciones.length === 0 && (
        <Text style={styles.empty}>No hay transferencias en esta lista.</Text>
      )}
      {!loading && pestana === 'reembolsos' && reembolsos.length === 0 && (
        <Text style={styles.empty}>No hay reembolsos pendientes.</Text>
      )}

      {pestana !== 'reembolsos' &&
        liquidaciones.map((l) => (
          <View key={l.id} style={[styles.card, shadow.card]}>
            <View style={styles.headerRow}>
              <Text style={styles.nombre}>{l.vendorNombre}</Text>
              <Text style={styles.monto}>{money(l.monto)}</Text>
            </View>
            <Text style={styles.meta}>
              {l.motivo === 'umbral' ? 'Juntó el mínimo' : 'Corte semanal'} · {l.pedidos} pedido{l.pedidos === 1 ? '' : 's'} · {fecha(l.creadaEn)}
            </Text>
            <Text style={styles.dato} selectable>
              CLABE: {clabeLegible(l.clabe)}
            </Text>
            <Text style={styles.dato} selectable>
              Titular: {l.titular ?? '—'}
            </Text>
            {l.ownerCorreo && <Text style={styles.meta}>{l.ownerCorreo}</Text>}
            {l.referencia && <Text style={styles.meta}>Referencia: {l.referencia}{l.pagadaEn ? ` · ${fecha(l.pagadaEn)}` : ''}</Text>}

            {l.estado === 'pendiente' &&
              (pagando === l.id ? (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Clave de rastreo o referencia"
                    placeholderTextColor={colors.textMuted}
                    value={referencia}
                    onChangeText={setReferencia}
                    autoCapitalize="characters"
                  />
                  <View style={styles.actions}>
                    <Button
                      label="Confirmar pagada"
                      onPress={() => accion(l.id, () => adminApi.marcarLiquidacion(l.id, 'pagada', referencia.trim()))}
                      loading={enviando === l.id}
                      disabled={!referencia.trim()}
                      style={{ flex: 1 }}
                    />
                    <Button label="Cancelar" variant="ghost" onPress={() => setPagando(null)} style={{ flex: 1 }} />
                  </View>
                </>
              ) : (
                <View style={styles.actions}>
                  <Button
                    label="Transferida"
                    onPress={() => {
                      setReferencia('');
                      setPagando(l.id);
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Falló"
                    variant="outline"
                    onPress={() => accion(l.id, () => adminApi.marcarLiquidacion(l.id, 'fallida'))}
                    loading={enviando === l.id}
                    style={{ flex: 1 }}
                  />
                </View>
              ))}
          </View>
        ))}

      {pestana === 'reembolsos' &&
        reembolsos.map((r) => (
          <View key={r.orderId} style={[styles.card, shadow.card]}>
            <View style={styles.headerRow}>
              <Text style={styles.nombre}>{r.buyerNombre}</Text>
              <Text style={styles.monto}>{money(r.total)}</Text>
            </View>
            <Text style={styles.meta}>
              {r.buyerCorreo} · pedido a {r.vendorNombre} · {fecha(r.creadoEn)}
            </Text>
            <Text style={styles.dato} selectable>
              Pago de Mercado Pago: {r.mpPaymentId ?? '—'}
            </Text>
            <Text style={styles.meta}>Devuélvelo desde el panel de Mercado Pago (Actividad → el pago → Devolver) y márcalo aquí.</Text>
            <Button
              label="Ya lo reembolsé"
              onPress={() => accion(r.orderId, () => adminApi.marcarReembolsado(r.orderId))}
              loading={enviando === r.orderId}
              style={{ marginTop: spacing.sm }}
            />
          </View>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  filtros: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md, flexWrap: 'wrap' },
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
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  nombre: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  monto: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  total: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.sm },
  meta: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2, lineHeight: 17 },
  dato: { fontSize: fontSize.sm, color: colors.textPrimary, marginTop: 4, fontVariant: ['tabular-nums'] },
  input: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  aviso: { color: colors.textPrimary, fontSize: fontSize.xs, fontWeight: '600', marginBottom: spacing.sm },
  error: { color: colors.danger, fontSize: fontSize.xs, fontWeight: '600', marginBottom: spacing.sm },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, marginTop: spacing.lg, textAlign: 'center' },
});
