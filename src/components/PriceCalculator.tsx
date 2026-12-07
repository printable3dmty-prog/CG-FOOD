import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors, radius, spacing, fontSize } from '../theme/theme';
import { desglosar, getTarifas, precioParaGanar, Tarifas, TARIFAS_DEFAULT } from '../lib/precios';

interface Props {
  conRfc: boolean;
  onChangePrecio: (precio: number | null) => void; // precio al público que se guardará
  precioInicial?: number; // al editar: arranca mostrando el precio al público actual
}

type Modo = 'ganar' | 'publico';

const money = (n: number) => `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (n: number) => `${(n * 100).toLocaleString('es-MX', { maximumFractionDigits: 1 })}%`;

// "Pones lo que quieres ganar y se suma": calcula el precio al público con comisión e impuestos
// encima y muestra el desglose de lo que pasa con cada venta.
export default function PriceCalculator({ conRfc, onChangePrecio, precioInicial }: Props) {
  const [tarifas, setTarifas] = useState<Tarifas>(TARIFAS_DEFAULT);
  const [modo, setModo] = useState<Modo>(precioInicial ? 'publico' : 'ganar');
  const [valor, setValor] = useState(precioInicial ? String(precioInicial) : '');

  useEffect(() => {
    getTarifas().then(setTarifas);
  }, []);

  const numero = parseFloat(valor.replace(',', '.'));
  const valido = !isNaN(numero) && numero > 0;
  const precio = valido ? (modo === 'ganar' ? precioParaGanar(numero, tarifas, conRfc) : numero) : null;
  const d = useMemo(() => (precio ? desglosar(precio, tarifas, conRfc) : null), [precio, tarifas, conRfc]);
  const precioConRfc = valido && modo === 'ganar' && !conRfc ? precioParaGanar(numero, tarifas, true) : null;

  useEffect(() => {
    onChangePrecio(precio);
  }, [precio]);

  const cambiarModo = (m: Modo) => {
    if (m === modo) return;
    // Al cambiar de modo, conserva el precio que ya se tenía calculado.
    if (m === 'publico' && precio) setValor(String(precio));
    if (m === 'ganar') setValor(d ? String(Math.floor(d.enLinea.ganancia)) : '');
    setModo(m);
  };

  return (
    <View>
      <View style={styles.toggle}>
        {(
          [
            ['ganar', 'Lo que quiero ganar'],
            ['publico', 'Precio al público'],
          ] as const
        ).map(([m, label]) => (
          <TouchableOpacity
            key={m}
            style={[styles.toggleOpt, modo === m && styles.toggleOptActive]}
            onPress={() => cambiarModo(m)}
            accessibilityRole="button"
            accessibilityState={{ selected: modo === m }}
          >
            <Text style={[styles.toggleText, modo === m && styles.toggleTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={styles.input}
        placeholder={modo === 'ganar' ? 'Ej. 40 (lo que te quieres llevar)' : 'Ej. 50 (lo que paga el comprador)'}
        placeholderTextColor={colors.textMuted}
        keyboardType="decimal-pad"
        value={valor}
        onChangeText={setValor}
      />

      {d && (
        <View style={styles.card}>
          {modo === 'ganar' && (
            <>
              <Text style={styles.heroLabel}>El comprador verá</Text>
              <Text style={styles.hero}>${d.precio.toLocaleString('es-MX')}</Text>
            </>
          )}

          <Text style={styles.blockTitle}>Si te pagan en línea (Mercado Pago)</Text>
          <Fila label="Paga el comprador" value={money(d.precio)} />
          <Fila label={`Comisión CG-FOOD (${pct(tarifas.comision)})`} value={`− ${money(d.enLinea.comision)}`} />
          <Fila label={`IVA retenido (${pct(d.tasaRetIva)})`} value={`− ${money(d.enLinea.ivaRetenido)}`} />
          <Fila label={`ISR retenido (${pct(d.tasaRetIsr)})`} value={`− ${money(d.enLinea.isrRetenido)}`} />
          <View style={styles.divider} />
          <Fila label="Te depositamos" value={money(d.enLinea.deposito)} fuerte />
          {d.enLinea.ivaPorDeclarar > 0 && (
            <Fila label="IVA que declaras tú (resto del 16%)" value={`− ${money(d.enLinea.ivaPorDeclarar)}`} />
          )}
          <Fila label="Te queda" value={money(d.enLinea.ganancia)} fuerte acento />

          <Text style={[styles.blockTitle, { marginTop: spacing.md }]}>Si te pagan en efectivo o transferencia</Text>
          <Fila label="Recibes en mano" value={money(d.precio)} />
          <Fila label="IVA que declaras (16%)" value={`− ${money(d.directo.iva)}`} />
          <Fila label={`ISR estimado (${pct(tarifas.isrDirecto)})`} value={`− ${money(d.directo.isrEstimado)}`} />
          <View style={styles.divider} />
          <Fila label="Te queda aprox." value={money(d.directo.ganancia)} fuerte />

          {precioConRfc !== null && (
            <Text style={styles.warn}>
              Sin RFC la ley obliga a retener IVA 16% e ISR 20%, por eso el precio sube tanto. Con RFC registrado este
              producto costaría ${precioConRfc.toLocaleString('es-MX')} al público. Agrégalo en tu panel, en "Impuestos del mes".
            </Text>
          )}
          <Text style={styles.disclaimer}>
            El precio se redondea al peso hacia arriba. Precio con IVA incluido. Cálculo informativo; el ISR real depende de tu
            régimen, confírmalo con tu contador.
          </Text>
        </View>
      )}
    </View>
  );
}

function Fila({ label, value, fuerte, acento }: { label: string; value: string; fuerte?: boolean; acento?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, fuerte && styles.strong]}>{label}</Text>
      <Text style={[styles.rowValue, fuerte && styles.strong, acento && { color: colors.primary }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.pill, padding: 4, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.sm },
  toggleOpt: { flex: 1, paddingVertical: 8, borderRadius: radius.pill, alignItems: 'center' },
  toggleOptActive: { backgroundColor: colors.primary },
  toggleText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textSecondary },
  toggleTextActive: { color: colors.white },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, marginTop: spacing.sm, borderWidth: 1, borderColor: colors.border },
  heroLabel: { fontSize: fontSize.xs, color: colors.textSecondary },
  hero: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.sm, fontVariant: ['tabular-nums'] },
  blockTitle: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, gap: spacing.sm },
  rowLabel: { fontSize: fontSize.xs, color: colors.textSecondary, flex: 1 },
  rowValue: { fontSize: fontSize.xs, color: colors.textPrimary, fontVariant: ['tabular-nums'] },
  strong: { fontWeight: '800', color: colors.textPrimary, fontSize: fontSize.sm },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  warn: { fontSize: 11, color: colors.danger, lineHeight: 16, marginTop: spacing.md, fontWeight: '600' },
  disclaimer: { fontSize: 10, color: colors.textMuted, lineHeight: 14, marginTop: spacing.sm },
});
