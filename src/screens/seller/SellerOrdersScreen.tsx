import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import StatusBadge from '../../components/StatusBadge';
import { cuandoLlega } from '../../lib/horas';
import { ChatBadge } from '../../components/ChatButton';
import * as ordersApi from '../../api/orders';
import { Order, OrderStatus } from '../../types';
import { SellerStackParamList, SellerTabParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<SellerTabParamList, 'PedidosVendedor'>,
  NativeStackScreenProps<SellerStackParamList>
>;

const FILTROS: { key: 'activos' | 'todos'; label: string }[] = [
  { key: 'activos', label: 'Activos' },
  { key: 'todos', label: 'Todos' },
];

const ACTIVE_STATUSES: OrderStatus[] = ['pendiente', 'confirmado', 'preparando', 'listo'];

export default function SellerOrdersScreen({ navigation }: Props) {
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<'activos' | 'todos'>('activos');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ordersApi.listVendorOrders();
      setAllOrders(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const orders = allOrders
    .filter((o) => (filtro === 'activos' ? ACTIVE_STATUSES.includes(o.estado) : true))
    .sort((a, b) => b.creadoEn - a.creadoEn);

  return (
    <View style={styles.container}>
      <FlatList
        data={orders}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View>
            <Text style={styles.title}>Pedidos</Text>
            <View style={styles.filterRow}>
              {FILTROS.map((f) => (
                <TouchableOpacity
                  key={f.key}
                  onPress={() => setFiltro(f.key)}
                  style={[styles.filterChip, filtro === f.key && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, filtro === f.key && styles.filterTextActive]}>{f.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
          ) : (
            <Text style={styles.empty}>No hay pedidos en esta vista.</Text>
          )
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, shadow.card]}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('OrderDetail', { orderId: item.id })}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.buyer}>{item.buyerNombre}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ChatBadge n={item.mensajesSinLeer} />
                <StatusBadge estado={item.estado} />
              </View>
            </View>
            {item.esPreorden && item.llegadaEn && (
              <Text style={styles.preorden}>⏰ Pre-orden · para tu llegada {cuandoLlega(item.llegadaEn)}</Text>
            )}
            <Text style={styles.items} numberOfLines={1}>
              {item.items.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ')}
            </Text>
            <View style={styles.footer}>
              <Text style={styles.punto}>{item.modoEntrega === 'domicilio' ? '🛵' : '📍'} {item.puntoEntrega}</Text>
              <Text style={styles.total}>${item.total.toFixed(0)}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  preorden: { fontSize: fontSize.xs, fontWeight: '700', color: colors.primary, marginTop: 4 },
  container: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.md },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: spacing.lg },
  filterChip: { paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  filterChipActive: { backgroundColor: colors.secondary, borderColor: colors.secondary },
  filterText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textSecondary },
  filterTextActive: { color: colors.white },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  buyer: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  items: { fontSize: 12, color: colors.textSecondary },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
  punto: { fontSize: 11, color: colors.textMuted },
  total: { fontSize: fontSize.sm, fontWeight: '800', color: colors.primary },
});
