import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize, shadow, statusColors, statusLabels } from '../../theme/theme';
import Button from '../../components/Button';
import * as ordersApi from '../../api/orders';
import * as vendorsApi from '../../api/vendors';
import { abrirComoLlegar } from '../../lib/mapas';
import { cuandoLlega } from '../../lib/horas';
import RateOrderCard from '../../components/RateOrderCard';
import ChatButton from '../../components/ChatButton';
import { Order, OrderStatus, Vendor } from '../../types';
import { BuyerStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<BuyerStackParamList, 'OrderTracking'>;

const STEPS: OrderStatus[] = ['pendiente', 'confirmado', 'preparando', 'listo', 'entregado'];
const POLL_INTERVAL_MS = 5000;

export default function OrderTrackingScreen({ route, navigation }: Props) {
  const { orderId } = route.params;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [vendor, setVendor] = useState<Vendor | null>(null);

  // Ubicación del vendedor para el botón "Cómo llegar" (puede cambiarla en cualquier momento).
  useEffect(() => {
    if (!order?.vendorId) return;
    vendorsApi.getVendor(order.vendorId).then(setVendor).catch(() => {});
  }, [order?.vendorId, order?.estado]);

  // El vendedor avanza el estado desde su propia app; aquí solo lo consultamos
  // cada pocos segundos para reflejarlo sin que el comprador tenga que refrescar.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval>;

    const fetchOrder = async () => {
      try {
        const data = await ordersApi.getOrder(orderId);
        if (!cancelled) setOrder(data);
      } catch {
        // si falla un intento de polling, no pasa nada, se vuelve a intentar en el siguiente ciclo
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchOrder();
    timer = setInterval(fetchOrder, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [orderId]);

  if (loading && !order) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.center}>
        <Text>No encontramos este pedido.</Text>
      </View>
    );
  }

  const stepIndex = STEPS.indexOf(order.estado);
  const esperandoPago = order.pagoEstado === 'pendiente';
  const pagoRechazado = order.pagoEstado === 'rechazado';

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
      {esperandoPago ? (
        <View style={[styles.payCard, shadow.card]}>
          <Ionicons name="time-outline" size={36} color={colors.primary} />
          <Text style={styles.successTitle}>Esperando tu pago</Text>
          <Text style={styles.payCardText}>
            Termina el pago en Mercado Pago. En cuanto se confirme, {order.vendorNombre} recibirá tu pedido. Esta pantalla se actualiza sola.
          </Text>
          {order.checkoutUrl && (
            <Button
              label="Ir a pagar"
              onPress={() => Linking.openURL(order.checkoutUrl!).catch(() => {})}
              style={{ marginTop: spacing.md, alignSelf: 'stretch' }}
            />
          )}
        </View>
      ) : pagoRechazado ? (
        <View style={[styles.payCard, shadow.card]}>
          <Ionicons name="close-circle" size={36} color={colors.danger} />
          <Text style={styles.successTitle}>El pago no se completó</Text>
          <Text style={styles.payCardText}>No se hizo ningún cargo y el pedido se canceló. Puedes volver a pedir y elegir otro método de pago.</Text>
        </View>
      ) : (
        <View style={styles.successBanner}>
          <Ionicons name="checkmark-circle" size={40} color={colors.accent} />
          <Text style={styles.successTitle}>
            {order.estado === 'entregado' ? '¡Pedido entregado!' : order.estado === 'cancelado' ? 'Pedido cancelado' : '¡Pedido enviado!'}
          </Text>
          {order.estado !== 'entregado' && order.estado !== 'cancelado' && (
            <Text style={styles.successSubtitle}>
              {order.esPreorden ? `${order.vendorNombre} te lo aparta` : `${order.vendorNombre} está preparando tu pedido`}
            </Text>
          )}
        </View>
      )}

      {order.esPreorden && order.llegadaEn && order.estado !== 'entregado' && order.estado !== 'cancelado' && (
        <View style={styles.preordenNote}>
          <Ionicons name="time" size={16} color={colors.primary} />
          <Text style={styles.preordenText}>
            Pre-orden: {order.vendorNombre} llega {cuandoLlega(order.llegadaEn)}; recoge tu pedido a partir de esa hora.
          </Text>
        </View>
      )}

      {(order.pagoEstado === 'reembolso_pendiente' || order.pagoEstado === 'reembolsado') && (
        <View style={styles.refundNote}>
          <Ionicons name="return-down-back-outline" size={16} color={colors.textPrimary} />
          <Text style={styles.refundText}>
            {order.pagoEstado === 'reembolsado'
              ? 'Te devolvimos el pago a tu método de Mercado Pago.'
              : 'El pedido se canceló. Estamos procesando la devolución de tu pago en Mercado Pago.'}
          </Text>
        </View>
      )}

      <View style={[styles.stepsCard, shadow.card]}>
        {STEPS.map((step, index) => {
          const isDone = index <= stepIndex && order.estado !== 'cancelado';
          const isCurrent = index === stepIndex;
          return (
            <View key={step} style={styles.stepRow}>
              <View style={styles.stepIconCol}>
                <View
                  style={[
                    styles.stepDot,
                    isDone && { backgroundColor: statusColors[step], borderColor: statusColors[step] },
                  ]}
                >
                  {isDone && <Ionicons name="checkmark" size={12} color={colors.white} />}
                </View>
                {index < STEPS.length - 1 && (
                  <View style={[styles.stepLine, isDone && index < stepIndex && { backgroundColor: statusColors[step] }]} />
                )}
              </View>
              <View style={{ paddingBottom: spacing.lg }}>
                <Text style={[styles.stepLabel, isCurrent && { color: colors.textPrimary, fontWeight: '800' }]}>
                  {statusLabels[step]}
                </Text>
                {isCurrent && <Text style={styles.stepHint}>En este paso ahora</Text>}
              </View>
            </View>
          );
        })}
      </View>

      <View style={[styles.detailsCard, shadow.card]}>
        <Text style={styles.detailsTitle}>Detalle del pedido</Text>
        {order.items.map((item) => (
          <View key={item.productId} style={styles.detailRow}>
            <Text style={styles.detailItem}>{item.cantidad}x {item.nombre}</Text>
            <Text style={styles.detailPrice}>${(item.precio * item.cantidad).toFixed(0)}</Text>
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.detailRow}>
          <Text style={styles.detailTotalLabel}>Total</Text>
          <Text style={styles.detailTotalValue}>${order.total.toFixed(0)}</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
          <Text style={styles.detailMeta}>
            {order.modoEntrega === 'domicilio' ? `Te lo llevan a ${order.puntoEntrega}` : `Recoger en ${order.puntoEntrega}`}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons
            name={order.metodoPago === 'efectivo' ? 'cash-outline' : order.metodoPago === 'mercadopago' ? 'shield-checkmark-outline' : 'card-outline'}
            size={14}
            color={colors.textSecondary}
          />
          <Text style={styles.detailMeta}>
            {order.metodoPago === 'efectivo'
              ? 'Pago en efectivo'
              : order.metodoPago === 'mercadopago'
                ? order.pagoEstado === 'aprobado' ? 'Pagado en línea (Mercado Pago)' : 'Pago en línea (Mercado Pago)'
                : 'Pago por transferencia'}
          </Text>
        </View>
      </View>

      <ChatButton
        order={order}
        con={order.vendorNombre || 'el vendedor'}
        onPress={() => navigation.navigate('Chat', { orderId: order.id })}
      />

      {order.estado === 'entregado' && (
        <RateOrderCard order={order} onCalificado={(c) => setOrder({ ...order, calificacion: c })} />
      )}

      {vendor?.coordenadas && order.modoEntrega !== 'domicilio' && order.estado !== 'entregado' && order.estado !== 'cancelado' && (
        <Button
          label={`Cómo llegar con ${order.vendorNombre}`}
          onPress={() => abrirComoLlegar(vendor.coordenadas!)}
          style={{ marginTop: spacing.lg }}
        />
      )}

      <Button
        label="Volver al inicio"
        variant="outline"
        onPress={() => navigation.navigate('BuyerTabs')}
        style={{ marginTop: spacing.lg }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  successBanner: { alignItems: 'center', marginBottom: spacing.lg },
  payCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, alignItems: 'center', marginBottom: spacing.lg },
  payCardText: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', marginTop: 4, lineHeight: 20 },
  preordenNote: { flexDirection: 'row', gap: 8, backgroundColor: colors.primary + '12', borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md },
  preordenText: { flex: 1, fontSize: fontSize.xs, color: colors.textPrimary, lineHeight: 17, fontWeight: '600' },
  refundNote: { flexDirection: 'row', gap: 8, backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.md, borderWidth: 1, borderColor: colors.border },
  refundText: { flex: 1, fontSize: fontSize.xs, color: colors.textPrimary, lineHeight: 17 },
  successTitle: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.sm },
  successSubtitle: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  stepsCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  stepRow: { flexDirection: 'row' },
  stepIconCol: { alignItems: 'center', marginRight: spacing.md },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: { width: 2, flex: 1, backgroundColor: colors.border, marginTop: 2 },
  stepLabel: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '600' },
  stepHint: { fontSize: 11, color: colors.primary, fontWeight: '700', marginTop: 2 },
  detailsCard: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg },
  detailsTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.sm },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, gap: 6 },
  detailItem: { fontSize: fontSize.sm, color: colors.textPrimary, flex: 1 },
  detailPrice: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  detailTotalLabel: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  detailTotalValue: { fontSize: fontSize.md, fontWeight: '800', color: colors.primary },
  detailMeta: { fontSize: fontSize.xs, color: colors.textSecondary },
});
