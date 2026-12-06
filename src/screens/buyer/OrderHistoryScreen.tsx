import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import StatusBadge from '../../components/StatusBadge';
import * as ordersApi from '../../api/orders';
import { Order } from '../../types';
import { BuyerStackParamList, BuyerTabParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<BuyerTabParamList, 'Pedidos'>,
  NativeStackScreenProps<BuyerStackParamList>
>;

export default function OrderHistoryScreen({ navigation }: Props) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ordersApi.listMyOrders();
      setOrders(data.sort((a, b) => b.creadoEn - a.creadoEn));
    } catch {
      // si falla, se queda con lo que ya tenía en pantalla
    } finally {
      setLoading(false);
    }
  }, []);

  // Recarga cada vez que el estudiante vuelve a esta pestaña, por si hizo un pedido nuevo.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={orders}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        ListHeaderComponent={<Text style={styles.title}>Mis pedidos</Text>}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyEmoji}>📦</Text>
              <Text style={styles.emptyText}>Aún no has hecho ningún pedido.</Text>
            </View>
          )
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.card, shadow.card]}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('OrderTracking', { orderId: item.id })}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.vendorNombre}>{item.vendorNombre}</Text>
              <StatusBadge estado={item.estado} />
            </View>
            <Text style={styles.itemsSummary} numberOfLines={1}>
              {item.items.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ')}
            </Text>
            <View style={styles.cardFooter}>
              <Text style={styles.fecha}>{new Date(item.creadoEn).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
              <Text style={styles.total}>${item.total.toFixed(0)}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  vendorNombre: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  itemsSummary: { fontSize: 12, color: colors.textSecondary },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.sm },
  fecha: { fontSize: 11, color: colors.textMuted },
  total: { fontSize: fontSize.sm, fontWeight: '800', color: colors.primary },
  empty: { alignItems: 'center', marginTop: spacing.xxl },
  emptyEmoji: { fontSize: 48, marginBottom: spacing.sm },
  emptyText: { color: colors.textMuted, fontSize: fontSize.sm },
});
