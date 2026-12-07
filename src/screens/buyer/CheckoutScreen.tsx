import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import Button from '../../components/Button';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useVendors } from '../../context/VendorsContext';
import { cuandoLlega } from '../../lib/horas';
import * as ordersApi from '../../api/orders';
import * as vendorsApi from '../../api/vendors';
import { dentroDelCampus } from '../../lib/mapas';
import { BuyerStackParamList } from '../../navigation/types';
import { MetodoPago, ModoEntrega, Vendor } from '../../types';

const METODOS: { id: MetodoPago; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'mercadopago', label: 'Pagar en línea', icon: 'shield-checkmark-outline' },
  { id: 'efectivo', label: 'Efectivo al recibir', icon: 'cash-outline' },
  { id: 'transferencia', label: 'Transferencia', icon: 'card-outline' },
];

type Props = NativeStackScreenProps<BuyerStackParamList, 'Checkout'>;

// Atajos para escribir dónde te lo llevan (siempre dentro de Ciudad Universitaria).
const LUGARES_CU = ['Explanada Central', 'Biblioteca Central', 'Facultad de Ingeniería', 'Edificio A'];

export default function CheckoutScreen({ navigation }: Props) {
  const { items, vendorId, total, clearCart } = useCart();
  const { user } = useAuth();
  const { vendors } = useVendors();
  // Se consulta fresco: el vendedor pudo cambiar cómo entrega o su pre-orden.
  const [vendor, setVendor] = useState<Vendor | undefined>(vendors.find((v) => v.id === vendorId));
  useEffect(() => {
    if (vendorId) vendorsApi.getVendor(vendorId).then(setVendor).catch(() => {});
  }, [vendorId]);
  const aceptaRecoger = vendor?.aceptaRecoger ?? true;
  const aceptaDomicilio = vendor?.aceptaDomicilio ?? false;
  const preorden = vendor?.preorden && vendor.llegadaEn && vendor.llegadaEn > Date.now() ? vendor : null;

  const [modoElegido, setModoElegido] = useState<ModoEntrega | null>(null);
  const modoEntrega: ModoEntrega = modoElegido ?? (aceptaRecoger ? 'recoger' : 'domicilio');
  const [lugar, setLugar] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [avisoGps, setAvisoGps] = useState('');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('efectivo');
  const [notas, setNotas] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const usarMiUbicacion = async () => {
    setAvisoGps('');
    setBuscandoGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return setAvisoGps('Sin permiso de ubicación; basta con escribir dónde estás.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (!dentroDelCampus(c)) {
        setCoords(null);
        return setAvisoGps('Estás fuera de Ciudad Universitaria. Solo se entrega dentro de CU.');
      }
      setCoords(c);
    } catch {
      setAvisoGps('No se pudo leer tu ubicación. Escribe dónde estás.');
    } finally {
      setBuscandoGps(false);
    }
  };

  const confirmar = async () => {
    if (!vendorId || !user) return;
    if (modoEntrega === 'domicilio' && !lugar.trim()) {
      setErrorMsg('Escribe dónde te lo entregan dentro de Ciudad Universitaria.');
      return;
    }
    setEnviando(true);
    setErrorMsg(null);
    try {
      const order = await ordersApi.createOrder({
        vendorId,
        items: items.map((i) => ({ productId: i.product.id, cantidad: i.cantidad })),
        modoEntrega,
        puntoEntrega: modoEntrega === 'domicilio' ? lugar.trim() : undefined,
        entregaCoordenadas: modoEntrega === 'domicilio' ? coords : null,
        metodoPago,
        notas: notas.trim() || undefined,
      });
      clearCart();
      navigation.replace('OrderTracking', { orderId: order.id });
      // Pago en línea: abrimos el checkout de Mercado Pago. Al volver a la app,
      // la pantalla de seguimiento detecta el pago sola (o deja reabrir el link).
      if (order.metodoPago === 'mercadopago' && order.checkoutUrl) {
        Linking.openURL(order.checkoutUrl).catch(() => {});
      }
    } catch (err: any) {
      setErrorMsg(err?.message ?? 'No se pudo enviar el pedido. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
    >
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
      {preorden && (
        <View style={styles.preordenNote}>
          <Ionicons name="time" size={16} color={colors.primary} />
          <Text style={styles.preordenText}>
            Es una pre-orden: {preorden.nombre} llega {cuandoLlega(preorden.llegadaEn!)}; tu pedido queda apartado y lo recoges a partir de esa hora.
          </Text>
        </View>
      )}
      <Text style={styles.title}>Confirmar pedido</Text>

      <Text style={styles.sectionLabel}>¿Cómo lo recibes?</Text>
      {aceptaRecoger && aceptaDomicilio && (
        <View style={styles.payRow}>
          {([
            { id: 'recoger', label: 'Paso por él', icon: 'walk-outline' },
            { id: 'domicilio', label: 'Que me lo lleven', icon: 'bicycle-outline' },
          ] as const).map((op) => (
            <TouchableOpacity
              key={op.id}
              onPress={() => setModoElegido(op.id)}
              style={[styles.payOption, modoEntrega === op.id && styles.payOptionActive]}
            >
              <Ionicons name={op.icon} size={20} color={modoEntrega === op.id ? colors.primary : colors.textSecondary} />
              <Text style={[styles.payOptionText, modoEntrega === op.id && { color: colors.primary }]}>{op.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {modoEntrega === 'recoger' ? (
        <View style={styles.entregaCard}>
          <Ionicons name="location" size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.entregaTitulo}>Recoges con {vendor?.nombre ?? 'el vendedor'}</Text>
            <Text style={styles.entregaTexto}>{vendor?.ubicacion ?? 'En su punto de venta'}</Text>
            {!aceptaDomicilio && <Text style={styles.entregaNota}>Este vendedor solo entrega en su punto.</Text>}
          </View>
        </View>
      ) : (
        <View>
          {!aceptaRecoger && (
            <Text style={styles.entregaNota}>{vendor?.nombre ?? 'El vendedor'} te lo lleva (solo dentro de Ciudad Universitaria).</Text>
          )}
          <View style={[styles.optionsWrap, { marginTop: spacing.sm }]}>
            {LUGARES_CU.map((l) => (
              <TouchableOpacity key={l} onPress={() => setLugar(l)} style={[styles.optionChip, lugar === l && styles.optionChipActive]}>
                <Ionicons name="location-outline" size={14} color={lugar === l ? colors.white : colors.textSecondary} />
                <Text style={[styles.optionChipText, lugar === l && styles.optionChipTextActive]}>{l}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            style={[styles.notesInput, { minHeight: 0, marginTop: spacing.sm }]}
            placeholder="¿Dónde exactamente? Ej. Edificio A, salón 204"
            placeholderTextColor={colors.textMuted}
            value={lugar}
            onChangeText={setLugar}
            maxLength={160}
          />
          <TouchableOpacity style={styles.gpsBtn} onPress={usarMiUbicacion} disabled={buscandoGps}>
            {buscandoGps ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Ionicons name={coords ? 'checkmark-circle' : 'navigate-outline'} size={16} color={coords ? colors.accent : colors.primary} />
            )}
            <Text style={[styles.gpsText, coords && { color: colors.accent }]}>
              {coords ? 'Tu ubicación va con el pedido (dentro de CU)' : 'Mandar mi ubicación al vendedor (opcional)'}
            </Text>
          </TouchableOpacity>
          {avisoGps !== '' && <Text style={styles.entregaNota}>{avisoGps}</Text>}
        </View>
      )}

      <Text style={styles.sectionLabel}>Método de pago</Text>
      <View style={styles.payRow}>
        {METODOS.map((metodo) => (
          <TouchableOpacity
            key={metodo.id}
            onPress={() => setMetodoPago(metodo.id)}
            style={[styles.payOption, metodoPago === metodo.id && styles.payOptionActive]}
          >
            <Ionicons
              name={metodo.icon}
              size={20}
              color={metodoPago === metodo.id ? colors.primary : colors.textSecondary}
            />
            <Text style={[styles.payOptionText, metodoPago === metodo.id && { color: colors.primary }]}>
              {metodo.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {metodoPago === 'mercadopago' && (
        <Text style={styles.payHint}>
          Pagas con tarjeta, OXXO o saldo a través de Mercado Pago. El vendedor recibe tu pedido en cuanto se confirme el pago.
        </Text>
      )}

      <Text style={styles.sectionLabel}>Notas para el vendedor (opcional)</Text>
      <TextInput
        style={styles.notesInput}
        placeholder="Ej. sin cebolla, por favor"
        placeholderTextColor={colors.textMuted}
        value={notas}
        onChangeText={setNotas}
        multiline
      />

      <View style={[styles.summaryCard, shadow.card]}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{items.length} producto(s)</Text>
          <Text style={styles.summaryValue}>${total.toFixed(0)}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryRow}>
          <Text style={styles.summaryTotalLabel}>Total a pagar</Text>
          <Text style={styles.summaryTotalValue}>${total.toFixed(0)}</Text>
        </View>
      </View>

      {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

      <Button label={metodoPago === 'mercadopago' ? 'Ir a pagar' : 'Confirmar pedido'} onPress={confirmar} loading={enviando} style={{ marginTop: spacing.lg }} />
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  preordenNote: { flexDirection: 'row', gap: 8, backgroundColor: colors.primary + '12', borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  preordenText: { flex: 1, fontSize: fontSize.xs, color: colors.textPrimary, lineHeight: 17, fontWeight: '600' },
  container: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.lg },
  sectionLabel: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.lg, marginBottom: spacing.sm },
  optionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionChipText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textSecondary },
  optionChipTextActive: { color: colors.white },
  payRow: { flexDirection: 'row', gap: spacing.sm },
  payOption: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 6,
  },
  // Color sólido (no transparente): en Android un fondo semitransparente con sombra se veía con un recuadro gris.
  payOptionActive: { borderColor: colors.primary, backgroundColor: '#FFEFEB' },
  entregaCard: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: spacing.sm,
  },
  entregaTitulo: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  entregaTexto: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  entregaNota: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 6, lineHeight: 17 },
  gpsBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm, paddingVertical: 6 },
  gpsText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.primary },
  payOptionText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textSecondary, textAlign: 'center' },
  payHint: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: spacing.sm, lineHeight: 17 },
  notesInput: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    minHeight: 70,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.xl,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: fontSize.sm, color: colors.textSecondary },
  summaryValue: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  summaryTotalLabel: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary },
  summaryTotalValue: { fontSize: fontSize.lg, fontWeight: '800', color: colors.primary },
  errorText: { color: colors.danger, fontSize: fontSize.xs, fontWeight: '600', marginTop: spacing.md, textAlign: 'center' },
});
