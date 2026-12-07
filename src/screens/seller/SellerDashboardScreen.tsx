import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import PreorderCard from '../../components/PreorderCard';
import { RatingLabel } from '../../components/Stars';
import StatusBadge from '../../components/StatusBadge';
import { useVendors } from '../../context/VendorsContext';
import * as ordersApi from '../../api/orders';
import * as productsApi from '../../api/products';
import * as vendorsApi from '../../api/vendors';
import ApprovalBanner from '../../components/ApprovalBanner';
import TaxCard from '../../components/TaxCard';
import PayoutsCard from '../../components/PayoutsCard';
import ColumnChart, { ColumnDatum } from '../../components/charts/ColumnChart';
import RankedBars from '../../components/charts/RankedBars';
import { Order, Product, VendorStats } from '../../types';
import { SellerStackParamList, SellerTabParamList } from '../../navigation/types';

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const money = (n: number) => `$${Math.round(n).toLocaleString('es-MX')}`;

// 'YYYY-MM-DD' -> etiquetas para la gráfica (sin depender de la zona horaria del teléfono).
function porDiaToColumns(porDia: VendorStats['porDia']): ColumnDatum[] {
  return porDia.slice(-14).map((d) => {
    const [y, m, day] = d.fecha.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, day)).getUTCDay();
    return {
      key: d.fecha,
      axisLabel: String(day),
      detail: `${DIAS[dow]} ${day} ${MESES[m - 1]} · ${d.pedidos} pedido${d.pedidos === 1 ? '' : 's'}`,
      value: d.total,
    };
  });
}

function semanaToColumns(semana: VendorStats['porDiaSemana']): ColumnDatum[] {
  // Lunes primero, como se lee la semana en México.
  return [1, 2, 3, 4, 5, 6, 0].map((dia) => {
    const d = semana.find((x) => x.dia === dia)!;
    return {
      key: String(dia),
      axisLabel: DIAS_CORTOS[dia],
      detail: `${DIAS[dia]} · ${d.pedidos} pedido${d.pedidos === 1 ? '' : 's'}`,
      value: d.total,
    };
  });
}

type Props = CompositeScreenProps<
  BottomTabScreenProps<SellerTabParamList, 'Panel'>,
  NativeStackScreenProps<SellerStackParamList>
>;

export default function SellerDashboardScreen({ navigation }: Props) {
  const { myVendor, updateMyVendor, reenviarSolicitud } = useVendors();
  const [orders, setOrders] = useState<Order[]>([]);
  const [productos, setProductos] = useState<Product[]>([]);
  const [stats, setStats] = useState<VendorStats | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (!myVendor) return;
      let cancelled = false;
      setLoading(true);
      Promise.all([
        ordersApi.listVendorOrders(),
        productsApi.listProductsForVendor(myVendor.id),
        vendorsApi.getMyStats().catch(() => null),
      ])
        .then(([o, p, st]) => {
          if (cancelled) return;
          setOrders(o);
          setProductos(p);
          setStats(st);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }, [myVendor?.id, myVendor?.rfc, myVendor?.clabe])
  );

  const pendientes = orders.filter((o) => o.estado === 'pendiente' || o.estado === 'confirmado' || o.estado === 'preparando');
  const activos = productos.filter((p) => p.disponible).length;

  if (loading && orders.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const vendor = myVendor;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.greeting}>{vendor?.nombre ?? 'Mi negocio'}</Text>
          <Text style={styles.subtitle}>Panel de vendedor</Text>
          {vendor && vendor.estadoAprobacion === 'aprobado' && (
            <View style={{ marginTop: 4 }}>
              <RatingLabel calificacion={vendor.calificacion} total={vendor.totalCalificaciones} />
            </View>
          )}
        </View>
        {(() => {
          const color = vendor?.preorden ? colors.primary : vendor?.abierto ? colors.accent : colors.textMuted;
          return (
            <View style={[styles.statusPill, { backgroundColor: color + '20' }]}>
              <View style={[styles.statusDot, { backgroundColor: color }]} />
              <Text style={[styles.statusPillText, { color }]}>
                {vendor?.preorden ? 'Pre-orden' : vendor?.abierto ? 'Abierto' : 'Cerrado'}
              </Text>
            </View>
          );
        })()}
      </View>

      {vendor && <ApprovalBanner vendor={vendor} onReenviar={reenviarSolicitud} />}

      {vendor?.estadoAprobacion === 'aprobado' && <PreorderCard />}

      <TouchableOpacity style={[styles.locCard, shadow.card]} activeOpacity={0.85} onPress={() => navigation.navigate('SellerLocation')}>
        <Ionicons name={vendor?.coordenadas ? 'location' : 'location-outline'} size={20} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={styles.locTitle}>{vendor?.coordenadas ? 'Tu ubicación en el mapa' : 'Pon tu ubicación en el mapa'}</Text>
          <Text style={styles.locText} numberOfLines={1}>
            {vendor?.coordenadas ? `${vendor.ubicacion} · toca para cambiarla` : 'Así los compradores pueden llegar contigo con Google Maps'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </TouchableOpacity>

      <View style={styles.statsRow}>
        <View style={[styles.statCard, shadow.card]}>
          <Text style={styles.statValue}>{pendientes.length}</Text>
          <Text style={styles.statLabel}>Pedidos activos</Text>
        </View>
        <View style={[styles.statCard, shadow.card]}>
          <Text style={styles.statValue}>{money(stats?.ventasMes.total ?? 0)}</Text>
          <Text style={styles.statLabel}>Ventas del mes</Text>
        </View>
        <View style={[styles.statCard, shadow.card]}>
          <Text style={styles.statValue}>{activos}</Text>
          <Text style={styles.statLabel}>Productos activos</Text>
        </View>
      </View>

      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Pedidos recientes</Text>
        <TouchableOpacity onPress={() => navigation.navigate('PedidosVendedor')}>
          <Text style={styles.verTodos}>Ver todos</Text>
        </TouchableOpacity>
      </View>

      {orders.length === 0 && (
        <Text style={styles.empty}>Aún no tienes pedidos.</Text>
      )}

      {orders.slice(0, 4).map((order) => (
        <TouchableOpacity
          key={order.id}
          style={[styles.orderCard, shadow.card]}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('OrderDetail', { orderId: order.id })}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.orderBuyer}>{order.buyerNombre}</Text>
            <Text style={styles.orderItems} numberOfLines={1}>
              {order.items.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ')}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 6 }}>
            <Text style={styles.orderTotal}>${order.total.toFixed(0)}</Text>
            <StatusBadge estado={order.estado} />
          </View>
        </TouchableOpacity>
      ))}

      {stats && (
        <>
          <View style={[styles.card, shadow.card]}>
            <Text style={styles.cardTitle}>Ventas de los últimos 14 días</Text>
            <Text style={styles.cardSubtitle}>
              {stats.ventasMes.pedidos} pedidos entregados este mes · ticket promedio {money(stats.ventasMes.ticketPromedio)}
            </Text>
            <ColumnChart
              data={porDiaToColumns(stats.porDia)}
              formatValue={money}
              emptyText="Aún no tienes ventas entregadas en estos días."
            />
          </View>

          <View style={[styles.card, shadow.card]}>
            <Text style={styles.cardTitle}>Días que más vendes</Text>
            <Text style={styles.cardSubtitle}>Ventas por día de la semana, últimos 90 días</Text>
            <ColumnChart
              data={semanaToColumns(stats.porDiaSemana)}
              formatValue={money}
              height={110}
              emptyText="Cuando tengas ventas, aquí verás tus mejores días."
            />
          </View>

          <View style={[styles.card, shadow.card]}>
            <Text style={styles.cardTitle}>Mejores compradores</Text>
            <Text style={styles.cardSubtitle}>Por monto comprado, últimos 90 días</Text>
            <RankedBars
              items={stats.mejoresCompradores.map((c, i) => ({
                key: `${i}-${c.nombre}`,
                label: c.nombre,
                sublabel: `${c.pedidos} pedido${c.pedidos === 1 ? '' : 's'}`,
                value: c.total,
              }))}
              formatValue={money}
              emptyText="Aún no hay compradores con pedidos entregados."
            />
          </View>

          <View style={[styles.card, shadow.card]}>
            <Text style={styles.cardTitle}>Tus pagos en línea</Text>
            <Text style={styles.cardSubtitle}>Lo que cobra CG-FOOD por ti con Mercado Pago</Text>
            <PayoutsCard
              pagos={stats.pagos}
              clabe={vendor?.clabe}
              titular={vendor?.titularCuenta}
              onGuardarCuenta={(clabe, titularCuenta) => updateMyVendor({ clabe, titularCuenta })}
            />
          </View>

          <View style={[styles.card, shadow.card]}>
            <Text style={styles.cardTitle}>Impuestos del mes (IVA e ISR)</Text>
            <TaxCard
              impuestos={stats.impuestosMes}
              rfc={vendor?.rfc}
              onGuardarRfc={(rfc) => updateMyVendor({ rfc })}
            />
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  greeting: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, paddingVertical: 6, borderRadius: radius.pill },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusPillText: { fontSize: 11, fontWeight: '800' },
  locCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.md },
  locTitle: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  locText: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  statCard: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, alignItems: 'center' },
  statValue: { fontSize: fontSize.lg, fontWeight: '800', color: colors.primary },
  statLabel: { fontSize: 10, color: colors.textSecondary, marginTop: 4, textAlign: 'center' },
  sectionHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.sm },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary },
  verTodos: { fontSize: fontSize.xs, fontWeight: '700', color: colors.primary },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  orderCard: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.sm },
  orderBuyer: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  orderItems: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  orderTotal: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.lg },
  cardTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary },
  cardSubtitle: { fontSize: 11, color: colors.textMuted, marginTop: 2, marginBottom: spacing.md },
  deliveredCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md },
  deliveredText: { fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },
});
