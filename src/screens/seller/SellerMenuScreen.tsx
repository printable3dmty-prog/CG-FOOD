import React, { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import { useVendors } from '../../context/VendorsContext';
import * as productsApi from '../../api/products';
import { Product } from '../../types';
import { SellerStackParamList, SellerTabParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<SellerTabParamList, 'Menu'>,
  NativeStackScreenProps<SellerStackParamList>
>;

export default function SellerMenuScreen({ navigation }: Props) {
  const { myVendor } = useVendors();
  const [productos, setProductos] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!myVendor) return;
    setLoading(true);
    try {
      const data = await productsApi.listProductsForVendor(myVendor.id);
      setProductos(data);
    } finally {
      setLoading(false);
    }
  }, [myVendor?.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const toggleAvailability = async (product: Product) => {
    setProductos((prev) => prev.map((p) => (p.id === product.id ? { ...p, disponible: !p.disponible } : p)));
    try {
      await productsApi.updateProduct(product.id, { disponible: !product.disponible });
    } catch {
      load(); // si falló, recarga para reflejar el estado real
    }
  };

  const removeProduct = async (productId: string) => {
    setProductos((prev) => prev.filter((p) => p.id !== productId));
    try {
      await productsApi.deleteProduct(productId);
    } catch {
      load();
    }
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={productos}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View style={styles.headerRow}>
            <Text style={styles.title}>Mi menú</Text>
            <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('AddProduct')}>
              <Ionicons name="add" size={18} color={colors.white} />
              <Text style={styles.addBtnText}>Agregar</Text>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[styles.card, shadow.card]}>
            <Text style={styles.emoji}>{item.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.nombre}>{item.nombre}</Text>
              <Text style={styles.precio}>${item.precio.toFixed(0)}</Text>
            </View>
            <View style={styles.rightCol}>
              <Switch
                value={item.disponible}
                onValueChange={() => toggleAvailability(item)}
                trackColor={{ false: colors.border, true: colors.accent }}
                thumbColor={colors.white}
              />
              <TouchableOpacity onPress={() => removeProduct(item.id)} style={{ marginTop: 6 }}>
                <Ionicons name="trash-outline" size={16} color={colors.danger} />
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
          ) : (
            <Text style={styles.empty}>Aún no tienes productos. Agrega el primero.</Text>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  addBtnText: { color: colors.white, fontWeight: '700', fontSize: fontSize.xs },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.sm, marginBottom: spacing.sm, gap: spacing.sm },
  emoji: { fontSize: 30 },
  nombre: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  precio: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  rightCol: { alignItems: 'center' },
  empty: { color: colors.textMuted, textAlign: 'center', marginTop: spacing.xl },
});
