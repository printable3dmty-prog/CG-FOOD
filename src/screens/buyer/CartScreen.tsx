import React from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import QuantityStepper from '../../components/QuantityStepper';
import Button from '../../components/Button';
import { useCart } from '../../context/CartContext';
import { BuyerStackParamList } from '../../navigation/types';
import ProductImage from '../../components/ProductImage';

type Props = NativeStackScreenProps<BuyerStackParamList, 'Cart'>;

export default function CartScreen({ navigation }: Props) {
  const { items, vendorInfo: vendor, total, addItem, decreaseItem, removeItem } = useCart();
  const insets = useSafeAreaInsets();

  if (items.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyEmoji}>🛒</Text>
        <Text style={styles.emptyTitle}>Tu carrito está vacío</Text>
        <Text style={styles.emptyText}>Explora los vendedores del campus y agrega tus platillos favoritos.</Text>
        <Button label="Ver vendedores" onPress={() => navigation.navigate('BuyerTabs')} style={{ marginTop: spacing.lg }} fullWidth={false} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={items}
        keyExtractor={(i) => i.product.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 160 }}
        ListHeaderComponent={
          vendor ? (
            <View style={styles.vendorRow}>
              <Text style={styles.vendorEmoji}>{vendor.emoji}</Text>
              <View>
                <Text style={styles.vendorNombre}>{vendor.nombre}</Text>
                <Text style={styles.vendorUbicacion}>{vendor.ubicacion}</Text>
              </View>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={[styles.itemCard, shadow.card]}>
            <ProductImage emoji={item.product.emoji} fotoUrl={item.product.fotoUrl} size={44} />
            <View style={{ flex: 1 }}>
              <Text style={styles.itemNombre}>{item.product.nombre}</Text>
              <Text style={styles.itemPrecio}>${item.product.precio.toFixed(0)} c/u</Text>
            </View>
            <QuantityStepper
              cantidad={item.cantidad}
              onIncrease={() => addItem(item.product)}
              onDecrease={() => decreaseItem(item.product.id)}
              size="sm"
            />
            <TouchableOpacity onPress={() => removeItem(item.product.id)} style={styles.removeBtn}>
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
            </TouchableOpacity>
          </View>
        )}
      />

      <View style={[styles.summary, shadow.floating, { bottom: spacing.lg + insets.bottom }]}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total</Text>
          <Text style={styles.summaryTotal}>${total.toFixed(0)}</Text>
        </View>
        <Button label="Continuar al pago" onPress={() => navigation.navigate('Checkout')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  emptyContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.background },
  emptyEmoji: { fontSize: 56, marginBottom: spacing.md },
  emptyTitle: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary },
  emptyText: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
  vendorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  vendorEmoji: { fontSize: 32 },
  vendorNombre: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary },
  vendorUbicacion: { fontSize: fontSize.xs, color: colors.textSecondary },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    gap: spacing.sm,
  },
  itemEmoji: { fontSize: 28 },
  itemNombre: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  itemPrecio: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  removeBtn: { padding: 6, marginLeft: 4 },
  summary: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  summaryLabel: { fontSize: fontSize.sm, color: colors.textSecondary, fontWeight: '700' },
  summaryTotal: { fontSize: fontSize.xl, color: colors.textPrimary, fontWeight: '800' },
});
