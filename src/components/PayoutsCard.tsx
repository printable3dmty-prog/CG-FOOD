import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, fontSize } from '../theme/theme';
import { Liquidacion, VendorStats } from '../types';
import Button from './Button';

interface Props {
  pagos: VendorStats['pagos'];
  clabe: string | null | undefined; // enmascarada
  titular: string | null | undefined;
  onGuardarCuenta: (clabe: string, titular: string) => Promise<void>;
}

const money = (n: number) => `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fecha = (ms: number) => new Date(ms).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });

const ESTADO_LIQ: Record<Liquidacion['estado'], { label: string; icon: keyof typeof Ionicons.glyphMap; color: string }> = {
  pendiente: { label: 'En proceso', icon: 'time-outline', color: colors.textSecondary },
  pagada: { label: 'Transferida', icon: 'checkmark-circle', color: colors.accent },
  fallida: { label: 'No se pudo transferir', icon: 'alert-circle', color: colors.danger },
};

// Saldo de ventas en línea (Mercado Pago) por cobrar, regla de liquidación y CLABE del vendedor.
export default function PayoutsCard({ pagos, clabe, titular, onGuardarCuenta }: Props) {
  const [editando, setEditando] = useState(!pagos.tieneClabe);
  const [clabeInput, setClabeInput] = useState('');
  const [titularInput, setTitularInput] = useState(titular ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async () => {
    setError('');
    const limpia = clabeInput.replace(/\s/g, '');
    if (!/^\d{18}$/.test(limpia)) return setError('La CLABE debe tener 18 dígitos.');
    if (titularInput.trim().length < 3) return setError('Escribe el nombre del titular de la cuenta.');
    setGuardando(true);
    try {
      await onGuardarCuenta(limpia, titularInput.trim());
      setClabeInput('');
      setEditando(false);
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo guardar la cuenta.');
    } finally {
      setGuardando(false);
    }
  };

  const progreso = Math.min(1, pagos.saldoPorLiquidar / pagos.umbral);

  return (
    <View>
      <Text style={styles.saldoLabel}>Saldo por transferirte</Text>
      <Text style={styles.saldo}>{money(pagos.saldoPorLiquidar)}</Text>
      <Text style={styles.note}>
        {pagos.pedidosPorLiquidar} pedido{pagos.pedidosPorLiquidar === 1 ? '' : 's'} pagado{pagos.pedidosPorLiquidar === 1 ? '' : 's'} en línea y entregado{pagos.pedidosPorLiquidar === 1 ? '' : 's'}
      </Text>

      <View
        style={styles.meterTrack}
        accessibilityRole="progressbar"
        accessibilityLabel={`Llevas ${money(pagos.saldoPorLiquidar)} de ${money(pagos.umbral)}`}
      >
        <View style={[styles.meterFill, { width: `${progreso * 100}%` }]} />
      </View>
      <Text style={styles.meterText}>
        {progreso >= 1
          ? 'Ya juntaste el mínimo: tu transferencia se genera en los próximos minutos.'
          : `Te transferimos al juntar ${money(pagos.umbral)}, o el lunes por todo lo de la semana anterior, lo que pase primero.`}
      </Text>

      <View style={styles.box}>
        <Text style={styles.boxTitle}>Cuenta para recibir tus pagos</Text>
        {editando ? (
          <>
            <Text style={styles.boxText}>
              CLABE interbancaria de 18 dígitos a tu nombre (puede ser la de tu cuenta Mercado Pago o la de cualquier banco).
            </Text>
            <TextInput
              style={styles.input}
              placeholder="CLABE (18 dígitos)"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              maxLength={18}
              value={clabeInput}
              onChangeText={(t) => setClabeInput(t.replace(/\D/g, ''))}
            />
            <TextInput
              style={styles.input}
              placeholder="Nombre del titular"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="words"
              value={titularInput}
              onChangeText={setTitularInput}
            />
            {error !== '' && <Text style={styles.error}>{error}</Text>}
            <View style={styles.actions}>
              <Button label="Guardar cuenta" onPress={guardar} loading={guardando} style={{ flex: 1 }} />
              {pagos.tieneClabe && (
                <Button label="Cancelar" variant="ghost" onPress={() => setEditando(false)} style={{ flex: 1 }} />
              )}
            </View>
          </>
        ) : (
          <>
            <Text style={styles.boxText}>
              CLABE {clabe} · {titular}
            </Text>
            <Text style={styles.link} onPress={() => setEditando(true)}>
              Cambiar cuenta
            </Text>
          </>
        )}
      </View>

      {!pagos.tieneClabe && pagos.saldoPorLiquidar > 0 && (
        <Text style={styles.warn}>Registra tu CLABE para que podamos transferirte tu saldo.</Text>
      )}

      {pagos.liquidaciones.length > 0 && (
        <>
          <Text style={styles.subTitle}>Transferencias recientes</Text>
          {pagos.liquidaciones.map((l) => {
            const e = ESTADO_LIQ[l.estado];
            return (
              <View key={l.id} style={styles.liqRow}>
                <Ionicons name={e.icon} size={16} color={e.color} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.liqLabel}>
                    {e.label} · {fecha(l.pagadaEn ?? l.creadaEn)}
                  </Text>
                  <Text style={styles.liqMeta}>
                    {l.motivo === 'umbral' ? `Al juntar ${money(pagos.umbral)}` : 'Corte semanal'}
                    {l.referencia ? ` · Ref. ${l.referencia}` : ''}
                  </Text>
                </View>
                <Text style={styles.liqMonto}>{money(l.monto)}</Text>
              </View>
            );
          })}
        </>
      )}

      <Text style={styles.disclaimer}>
        Solo los pedidos pagados en línea pasan por CG-FOOD. Del total de cada uno se descuenta la comisión de CG-FOOD
        ({pagos.comisionPorcentaje}%) y el IVA e ISR que la ley obliga a retener. Efectivo y transferencia directa los cobras tú.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  saldoLabel: { fontSize: fontSize.xs, color: colors.textSecondary },
  saldo: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  note: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  meterTrack: { height: 8, borderRadius: 4, backgroundColor: colors.border, marginTop: spacing.md, overflow: 'hidden' },
  meterFill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  meterText: { fontSize: 11, color: colors.textSecondary, marginTop: 6, lineHeight: 16 },
  box: { backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.md },
  boxTitle: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  boxText: { fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 18, marginTop: 4 },
  link: { color: colors.primary, fontWeight: '700', fontSize: fontSize.xs, marginTop: spacing.sm },
  input: {
    backgroundColor: colors.surface,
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
  error: { color: colors.danger, fontSize: fontSize.xs, marginTop: 6, fontWeight: '600' },
  warn: { color: colors.danger, fontSize: fontSize.xs, marginTop: spacing.sm, fontWeight: '600' },
  subTitle: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.md, marginBottom: 4 },
  liqRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6 },
  liqLabel: { fontSize: fontSize.xs, color: colors.textPrimary, fontWeight: '700' },
  liqMeta: { fontSize: 11, color: colors.textMuted },
  liqMonto: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  disclaimer: { fontSize: 10, color: colors.textMuted, lineHeight: 14, marginTop: spacing.md },
});
