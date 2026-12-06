import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { colors, radius, spacing, fontSize } from '../../theme/theme';
import { CATEGORIES } from '../../data/mockData';
import VendorCard from '../../components/VendorCard';
import { useAuth } from '../../context/AuthContext';
import { useVendors } from '../../context/VendorsContext';
import { BuyerStackParamList, BuyerTabParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<BuyerTabParamList, 'Home'>,
  NativeStackScreenProps<BuyerStackParamList>
>;

export default function HomeScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { vendors, loadingVendors, refreshVendors } = useVendors();
  const [query, setQuery] = useState('');
  const [categoria, setCategoria] = useState('Todos');

  const filteredVendors = useMemo(() => {
    return vendors.filter((v) => {
      const matchesCategoria = categoria === 'Todos' || v.categoria === categoria;
      const matchesQuery = v.nombre.toLowerCase().includes(query.toLowerCase());
      return matchesCategoria && matchesQuery;
    });
  }, [vendors, query, categoria]);

  const primerNombre = user?.nombre?.split(' ')[0] ?? 'estudiante';

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredVendors}
        keyExtractor={(v) => v.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}
        refreshControl={<RefreshControl refreshing={loadingVendors} onRefresh={refreshVendors} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View>
            <View style={styles.headerRow}>
              <View>
                <Text style={styles.greeting}>Hola, {primerNombre} 👋</Text>
                <View style={styles.locationRow}>
                  <Ionicons name="location" size={14} color={colors.primary} />
                  <Text style={styles.location}>Entrega dentro del campus</Text>
                </View>
              </View>
            </View>

            <View style={styles.searchBar}>
              <Ionicons name="search" size={18} color={colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Busca un vendedor..."
                placeholderTextColor={colors.textMuted}
                value={query}
                onChangeText={setQuery}
              />
            </View>

            <FlatList
              data={CATEGORIES}
              keyExtractor={(c) => c}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingVertical: spacing.md }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => setCategoria(item)}
                  style={[styles.chip, categoria === item && styles.chipActive]}
                >
                  <Text style={[styles.chipText, categoria === item && styles.chipTextActive]}>{item}</Text>
                </TouchableOpacity>
              )}
            />

            <Text style={styles.sectionTitle}>Vendedores cerca de ti</Text>
          </View>
        }
        renderItem={({ item }) => (
          <VendorCard vendor={item} onPress={() => navigation.navigate('VendorMenu', { vendorId: item.id })} />
        )}
        ListEmptyComponent={
          loadingVendors ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
          ) : (
            <Text style={styles.empty}>No encontramos vendedores con ese filtro.</Text>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greeting: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary },
  locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 4 },
  location: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    marginTop: spacing.lg,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: fontSize.xs, fontWeight: '700', color: colors.textSecondary },
  chipTextActive: { color: colors.white },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.sm, marginTop: spacing.xs },
  empty: { textAlign: 'center', color: colors.textMuted, marginTop: spacing.xl },
});
