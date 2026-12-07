import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
import { Product, Resena, Vendor } from '../../types';
import Stars, { RatingLabel } from '../../components/Stars';
import { cuandoLlega } from '../../lib/horas';
import { BuyerStackParamList } from '../../navigation/types';
import VendorLocationMap from '../../components/VendorLocationMap';
import { urlFoto } from '../../lib/fotos';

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
  const [resenas, setResenas] = useState<Resena[]>([]);
  const [verTodas, setVerTodas] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        // Siempre se pide fresco: la hora de pre-orden o si abrió pueden haber cambiado.
        const [vendorData, productsData] = await Promise.all([
          vendorsApi.getVendor(vendorId),
          productsApi.listProductsForVendor(vendorId),
        ]);
        if (cancelled) return;
        setVendor(vendorData);
        setProducts(productsData);
        vendorsApi.listResenas(vendorId).then((r) => !cancelled && setResenas(r)).catch(() => {});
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
            <View style={[styles.banner, { backgroundColor: vendor.colorFondo }, vendor.bannerUrl ? styles.bannerFoto : null]}>
              {vendor.bannerUrl ? (
                <Image source={{ uri: urlFoto(vendor.bannerUrl)! }} style={styles.bannerImg} resizeMode="cover" accessibilityIgnoresInvertColors />
              ) : (
                <Text style={styles.bannerEmoji}>{vendor.emoji}</Text>
              )}
            </View>
            <Text style={styles.nombre}>{vendor.nombre}</Text>
            <View style={styles.metaRow}>
              <RatingLabel calificacion={vendor.calificacion} total={vendor.totalCalificaciones} size={14} />
              <Text style={styles.dot}>·</Text>
              <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.metaText}>{vendor.tiempoEntregaMin}-{vendor.tiempoEntregaMax} min</Text>
              <Text style={styles.dot}>·</Text>
              <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
              <Text style={styles.metaText}>{vendor.ubicacion}</Text>
            </View>
            <View style={styles.entregaRow}>
              {(vendor.aceptaRecoger ?? true) && (
                <View style={styles.entregaChip}>
                  <Ionicons name="walk-outline" size={13} color={colors.textSecondary} />
                  <Text style={styles.entregaChipText}>Pasas por él</Text>
                </View>
              )}
              {vendor.aceptaDomicilio && (
                <View style={styles.entregaChip}>
                  <Ionicons name="bicycle-outline" size={13} color={colors.textSecondary} />
                  <Text style={styles.entregaChipText}>Te lo lleva (dentro de CU)</Text>
                </View>
              )}
            </View>
            {vendor.coordenadas && (
              <VendorLocationMap
                coordenadas={vendor.coordenadas}
                nombre={vendor.nombre}
                referencia={vendor.ubicacion}
                actualizadaEn={vendor.ubicacionActualizadaEn}
              />
            )}
            {vendor.preorden && vendor.llegadaEn ? (
              <View style={styles.preordenBanner}>
                <Ionicons name="time" size={18} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.preordenTitle}>Pre-orden · llega {cuandoLlega(vendor.llegadaEn)}</Text>
                  <Text style={styles.preordenText}>
                    Trae la comida contada: pide ahora para apartar la tuya y recógela cuando llegue.
                  </Text>
                </View>
              </View>
            ) : !vendor.abierto && (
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
          const puedePedir = vendor.abierto || !!vendor.preorden;
          return (
            <ProductRow
              product={item}
              cerrado={!puedePedir && enCarrito === 0}
              cantidadEnCarrito={enCarrito}
              onAdd={() => addItem(item, vendor)}
              onIncrease={() => addItem(item, vendor)}
              onDecrease={() => decreaseItem(item.id)}
            />
          );
        }}
        ListFooterComponent={
          resenas.length > 0 ? (
            <View style={{ marginTop: spacing.lg }}>
              <Text style={styles.sectionTitle}>Reseñas</Text>
              {(verTodas ? resenas : resenas.slice(0, 3)).map((r, i) => (
                <View key={i} style={[styles.resena, shadow.card]}>
                  <View style={styles.resenaHeader}>
                    <Text style={styles.resenaAutor}>{r.autor}</Text>
                    <Stars valor={r.estrellas} size={12} />
                  </View>
                  {r.comentario ? <Text style={styles.resenaTexto}>{r.comentario}</Text> : null}
                  <Text style={styles.resenaFecha}>
                    {new Date(r.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}
                  </Text>
                </View>
              ))}
              {resenas.length > 3 && (
                <TouchableOpacity onPress={() => setVerTodas((v) => !v)}>
                  <Text style={styles.verTodas}>{verTodas ? 'Ver menos' : `Ver las ${resenas.length} reseñas`}</Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null
        }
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
  bannerFoto: { height: undefined, aspectRatio: 16 / 9, overflow: 'hidden' },
  bannerImg: { width: '100%', height: '100%' },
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
  entregaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
  entregaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  entregaChipText: { fontSize: 11, fontWeight: '700', color: colors.textSecondary },
  preordenBanner: {
    flexDirection: 'row',
    gap: spacing.sm,
    backgroundColor: colors.primary + '12',
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  preordenTitle: { color: colors.primary, fontSize: fontSize.sm, fontWeight: '800' },
  preordenText: { color: colors.textSecondary, fontSize: fontSize.xs, marginTop: 2, lineHeight: 17 },
  resena: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm },
  resenaHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  resenaAutor: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  resenaTexto: { fontSize: fontSize.sm, color: colors.textPrimary, marginTop: 6, lineHeight: 19 },
  resenaFecha: { fontSize: 11, color: colors.textMuted, marginTop: 6 },
  verTodas: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.sm },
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
