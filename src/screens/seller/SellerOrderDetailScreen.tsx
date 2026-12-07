import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import Stars from '../../components/Stars';
import ChatButton from '../../components/ChatButton';
import { abrirComoLlegar } from '../../lib/mapas';
import { cuandoLlega } from '../../lib/horas';
import * as ordersApi from '../../api/orders';
import { Order, OrderStatus } from '../../types';
import { SellerStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<SellerStackParamList, 'OrderDetail'>;

const NEXT_STATUS: Partial<Record<OrderStatus, { estado: OrderStatus; label: string }>> = {
  pendiente: { estado: 'confirmado', label: 'Confirmar pedido' },
  confirmado: { estado: 'preparando', label: 'Empezar a preparar' },
  preparando: { estado: 'listo', label: 'Marcar como listo' },
  listo: { estado: 'entregado', label: 'Marcar como entregado' },
};

export default function SellerOrderDetailScreen({ route, navigation }: Props) {
  const { orderId } = route.params;
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  // Se recarga al volver a esta pantalla (por ejemplo, después del chat).
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      ordersApi
        .getOrder(orderId)
        .then((data) => {
          if (!cancelled) setOrder(data);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }, [orderId])
  );

  const cambiarEstado = async (estado: OrderStatus) => {
    setUpdating(true);
    try {
      const updated = await ordersApi.updateOrderStatus(orderId, estado);
      setOrder(updated);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.center}>
        <Text>Pedido no encontrado.</Text>
      </View>
    );
  }

  const next = NEXT_STATUS[order.estado];

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Pedido de {order.buyerNombre}</Text>
        <StatusBadge estado={order.estado} />
      </View>
      <Text style={styles.subtitle}>#{order.id.slice(-6).toUpperCase()} · {new Date(order.creadoEn).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</Text>

      <View style={[styles.card, shadow.card]}>
        <Text style={styles.cardTitle}>Productos</Text>
        {order.items.map((item) => (
          <View key={item.productId} style={styles.itemRow}>
            <Text style={styles.itemText}>{item.cantidad}x {item.nombre}</Text>
            <Text style={styles.itemPrice}>${(item.precio * item.cantidad).toFixed(0)}</Text>
          </View>
        ))}
        <View style={styles.divider} />
        <View style={styles.itemRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalValue}>${order.total.toFixed(0)}</Text>
        </View>
      </View>

      <View style={[styles.card, shadow.card]}>
        <Text style={styles.cardTitle}>Entrega</Text>
        {order.esPreorden && order.llegadaEn && (
          <Text style={[styles.meta, { color: colors.primary, fontWeight: '700' }]}>
            ⏰ Pre-orden: lo apartaron para cuando llegues {cuandoLlega(order.llegadaEn)}
          </Text>
        )}
        <Text style={styles.meta}>
          {order.modoEntrega === 'domicilio' ? `🛵 Llévalo a: ${order.puntoEntrega}` : `📍 Pasa a recogerlo a: ${order.puntoEntrega}`}
        </Text>
        {order.modoEntrega === 'domicilio' && order.entregaCoordenadas && (
          <Text style={[styles.meta, { color: colors.primary, fontWeight: '700' }]} onPress={() => abrirComoLlegar(order.entregaCoordenadas!)}>
            🧭 Ver en Google Maps dónde está el cliente
          </Text>
        )}
        <Text style={styles.meta}>{order.metodoPago === 'efectivo' ? '💵 Pago en efectivo' : order.metodoPago === 'mercadopago' ? '✅ Pagado en línea (Mercado Pago)' : '🏦 Pago por transferencia'}</Text>
        {order.notas && <Text style={styles.meta}>📝 {order.notas}</Text>}
      </View>

      <ChatButton order={order} con={order.buyerNombre || 'el cliente'} onPress={() => navigation.navigate('Chat', { orderId: order.id })} />

      {order.calificacion && (
        <View style={[styles.card, shadow.card]}>
          <Text style={styles.cardTitle}>Calificación del cliente</Text>
          <Stars valor={order.calificacion.estrellas} size={20} />
          {order.calificacion.comentario ? <Text style={styles.meta}>"{order.calificacion.comentario}"</Text> : null}
        </View>
      )}

      {next && (
        <Button label={next.label} onPress={() => cambiarEstado(next.estado)} loading={updating} style={{ marginTop: spacing.lg }} />
      )}
      {order.estado !== 'entregado' && order.estado !== 'cancelado' && (
        <Button
          label="Cancelar pedido"
          variant="ghost"
          onPress={() => cambiarEstado('cancelado')}
          disabled={updating}
          style={{ marginTop: spacing.sm }}
        />
      )}
      {(order.estado === 'entregado' || order.estado === 'cancelado') && (
        <Button label="Volver a pedidos" variant="outline" onPress={() => navigation.goBack()} style={{ marginTop: spacing.lg }} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  title: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary, flex: 1 },
  subtitle: { fontSize: 12, color: colors.textMuted, marginTop: 4, marginBottom: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  cardTitle: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.sm },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  itemText: { fontSize: fontSize.sm, color: colors.textPrimary },
  itemPrice: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: spacing.sm },
  totalLabel: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  totalValue: { fontSize: fontSize.md, fontWeight: '800', color: colors.primary },
  meta: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 4 },
});
