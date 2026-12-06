import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing, fontSize } from '../theme/theme';
import { CalculoImpuestos, VendorStats } from '../types';
import Button from './Button';

interface Props {
  impuestos: VendorStats['impuestosMes'];
  rfc: string | null | undefined;
  onGuardarRfc: (rfc: string) => Promise<void>;
}

const money = (n: number) => `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (n: number) => `${(n * 100).toLocaleString('es-MX', { maximumFractionDigits: 1 })}%`;

function Desglose({ titulo, nota, calc, ivaLabel, isrLabel }: { titulo: string; nota: string; calc: CalculoImpuestos; ivaLabel: string; isrLabel: string }) {
  return (
    <View style={styles.block}>
      <Text style={styles.blockTitle}>{titulo}</Text>
      <Text style={styles.note}>{nota}</Text>
      <Fila label="Ventas (con IVA)" value={money(calc.total)} />
      <Fila label="Base sin IVA" value={money(calc.base)} />
      <Fila label={`${ivaLabel} (${pct(calc.tasaIva)} de la base)`} value={`− ${money(calc.iva)}`} />
      <Fila label={`${isrLabel} (${pct(calc.tasaIsr)} de la base)`} value={`− ${money(calc.isr)}`} />
      <View style={styles.divider} />
      <Fila label="Te queda" value={money(calc.neto)} fuerte />
    </View>
  );
}

function Fila({ label, value, fuerte }: { label: string; value: string; fuerte?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, fuerte && styles.strong]}>{label}</Text>
      <Text style={[styles.rowValue, fuerte && styles.strong]}>{value}</Text>
    </View>
  );
}

// Desglose de IVA e ISR del mes. Separa lo que retiene CG-FOOD (pagos en línea)
// de lo que el vendedor debe declarar por su cuenta (efectivo y transferencia directa).
export default function TaxCard({ impuestos, rfc, onGuardarRfc }: Props) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(rfc ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async () => {
    setError('');
    setGuardando(true);
    try {
      await onGuardarRfc(valor.trim().toUpperCase());
      setEditando(false);
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo guardar el RFC.');
    } finally {
      setGuardando(false);
    }
  };

  const { retenidoPorCgfood, aCargoDelVendedor, total, conRfc } = impuestos;
  const sinVentas = total.total === 0;

  return (
    <View>
      <View style={styles.rfcBox}>
        <Text style={styles.rfcText}>
          {conRfc
            ? `RFC registrado: ${rfc}. Retención: IVA ${pct(impuestos.tasas.iva)} e ISR ${pct(impuestos.tasas.isr)}.`
            : 'Sin RFC registrado: la ley exige retener IVA 16% e ISR 20%. Con RFC baja a IVA 8% e ISR 2.5%.'}
        </Text>
        {editando ? (
          <>
            <TextInput
              style={styles.input}
              placeholder="Tu RFC (12 o 13 caracteres)"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              maxLength={13}
              value={valor}
              onChangeText={setValor}
            />
            {error !== '' && <Text style={styles.error}>{error}</Text>}
            <View style={styles.actions}>
              <Button label="Guardar" onPress={guardar} loading={guardando} style={{ flex: 1 }} />
              <Button label="Cancelar" variant="ghost" onPress={() => setEditando(false)} style={{ flex: 1 }} />
            </View>
          </>
        ) : (
          <Text style={styles.link} onPress={() => setEditando(true)}>
            {conRfc ? 'Cambiar RFC' : 'Agregar mi RFC'}
          </Text>
        )}
      </View>

      {sinVentas ? (
        <Text style={styles.note}>Aún no tienes ventas entregadas este mes.</Text>
      ) : (
        <>
          {retenidoPorCgfood.total > 0 && (
            <Desglose
              titulo="Retenido por CG-FOOD"
              nota={`Pagos en línea: CG-FOOD retiene estos impuestos y te entrega la constancia (CFDI de retenciones).${conRfc ? " Con RFC solo se retiene la mitad del IVA (8%); el otro 8% lo declaras tú." : ""}`}
              calc={retenidoPorCgfood}
              ivaLabel="IVA retenido"
              isrLabel="ISR retenido"
            />
          )}
          {aCargoDelVendedor.total > 0 && (
            <Desglose
              titulo="A tu cargo (efectivo y transferencia)"
              nota="Este dinero no pasa por CG-FOOD, así que nadie te retiene: declaras y pagas tú al SAT el IVA completo que cobraste y tu ISR. El ISR real depende de tu régimen; aquí se estima con 2.5%."
              calc={aCargoDelVendedor}
              ivaLabel="IVA a pagar"
              isrLabel="ISR estimado"
            />
          )}
        </>
      )}
      <Text style={styles.disclaimer}>
        Estimación informativa sobre pedidos entregados del mes, suponiendo que tus precios ya incluyen IVA.
        Confírmalo con tu contador.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  rfcBox: { backgroundColor: colors.background, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  rfcText: { fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 18 },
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
  block: { marginBottom: spacing.md },
  blockTitle: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  note: { fontSize: 11, color: colors.textMuted, marginTop: 2, marginBottom: spacing.sm, lineHeight: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  rowLabel: { fontSize: fontSize.xs, color: colors.textSecondary },
  rowValue: { fontSize: fontSize.xs, color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  strong: { fontWeight: '800', color: colors.textPrimary, fontSize: fontSize.sm },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  disclaimer: { fontSize: 10, color: colors.textMuted, lineHeight: 14 },
});
