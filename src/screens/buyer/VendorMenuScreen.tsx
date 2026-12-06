import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import ProductRow from '../../components/ProductRow';
import Button from '../../components/Button';
import { useCart } from '../../context/CartContext';
import { useVendors } from '../../context/VendorsContext';
import * as vendorsApi from '../../api/vendors';
import * as productsApi from '../../api/products';
import { Product, Vendor } from '../../types';
import { BuyerStackParamList } from '../../navigation/types';
import VendorLocationMap from '../../components/VendorLocationMap';

type Props = NativeStackScreenProps<BuyerStackParamList, 'VendorMenu'>;

export default function VendorMenuScreen({ route, navigation }: Props) {
  const { vendorId } = route.params;
  const { vendors } = useVendors();
  const { items, addItem, decreaseItem, total, totalUnidades } = useCart();
  const insets = useSafeAreaInsets();

  const [vendor, setVendor] = useState<Vendor | null>(vendors.find((v) => v.id === vendorId) ?? null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [vendorData, productsData] = await Promise.all([
          vendor ?? vendorsApi.getVendor(vendorId),
          productsApi.listProductsForVendor(vendorId),
        ]);
        if (cancelled) return;
        setVendor(vendorData);
        setProducts(productsData);
      } catch (err: any) {
        if (!cancelled) setErrorMsg(err?.message ?? 'No se pudo cargar el menú.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendorId]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (errorMsg || !vendor) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{errorMsg ?? 'Vendedor no encontrado.'}</Text>
        <Button label="Volver" variant="outline" onPress={() => navigation.goBack()} style={{ marginTop: spacing.md }} fullWidth={false} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={products}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
        ListHeaderComponent={
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
              <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={[styles.banner, { backgroundColor: vendor.colorFondo }]}>
              <Text style={styles.bannerEmoji}>{vendor.emoji}</Text>
            </View>
            <Text style={styles.nombre}>{vendor.nombre}</Text>
            <View style={styles.metaRow}>
              <Ionicons name="star" size={14} color={colors.warning} />
              <Text style={styles.metaText}>{vendor.calificacion.toFixed(1)}</Text>
              <Text style={styles.dot}>·</Text>
              <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.metaText}>{vendor.tiempoEntregaMin}-{vendor.tiempoEntregaMax} min</Text>
              <Text style={styles.dot}>·</Text>
              <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.metaText}>{vendor.ubicacion}</Text>
            </View>
            {vendor.coordenadas && (
              <VendorLocationMap
                coordenadas={vendor.coordenadas}
                nombre={vendor.nombre}
                referencia={vendor.ubicacion}
                actualizadaEn={vendor.ubicacionActualizadaEn}
              />
            )}
            {!vendor.abierto && (
              <View style={styles.closedBanner}>
                <Text style={styles.closedBannerText}>Este vendedor está cerrado en este momento</Text>
              </View>
            )}
            <Text style={styles.sectionTitle}>Menú</Text>
            {products.length === 0 && <Text style={styles.empty}>Este vendedor todavía no tiene productos.</Text>}
          </View>
        }
        renderItem={({ item }) => {
          const enCarrito = items.find((i) => i.product.id === item.id)?.cantidad ?? 0;
          return (
            <ProductRow
              product={item}
              cantidadEnCarrito={enCarrito}
              onAdd={() => addItem(item, vendor)}
              onIncrease={() => addItem(item, vendor)}
              onDecrease={() => decreaseItem(item.id)}
            />
          );
        }}
      />

      {totalUnidades > 0 && (
        <View style={[styles.cartBar, shadow.floating, { bottom: spacing.lg + insets.bottom }]}>
          <View>
            <Text style={styles.cartBarUnits}>{totalUnidades} producto(s)</Text>
            <Text style={styles.cartBarTotal}>${total.toFixed(0)}</Text>
          </View>
          <Button label="Ver carrito" onPress={() => navigation.navigate('Cart')} fullWidth={false} style={{ paddingHorizontal: spacing.xl }} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  errorText: { color: colors.textSecondary, textAlign: 'center' },
  header: { marginBottom: spacing.sm },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
    ...shadow.card,
  },
  banner: {
    height: 120,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  bannerEmoji: { fontSize: 56 },
  nombre: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, flexWrap: 'wrap' },
  metaText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  dot: { color: colors.textMuted, marginHorizontal: 2 },
  closedBanner: {
    backgroundColor: colors.danger + '15',
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.md,
  },
  closedBannerText: { color: colors.danger, fontSize: fontSize.xs, fontWeight: '700', textAlign: 'center' },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.lg, marginBottom: spacing.sm },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  cartBar: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    backgroundColor: colors.secondary,
    borderRadius: radius.xl,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cartBarUnits: { color: colors.white, fontSize: 11, opacity: 0.8 },
  cartBarTotal: { color: colors.white, fontSize: fontSize.lg, fontWeight: '800' },
});
