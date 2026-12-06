import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize } from '../../theme/theme';
import Button from '../../components/Button';
import { useVendors } from '../../context/VendorsContext';
import * as productsApi from '../../api/products';
import { CATEGORIES } from '../../data/mockData';
import { SellerStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<SellerStackParamList, 'AddProduct'>;

const EMOJIS = ['🍛', '🌮', '🍜', '🥗', '🍰', '🥤', '☕', '🍟', '🍕', '🍔'];

export default function AddProductScreen({ navigation }: Props) {
  const { myVendor } = useVendors();
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIES[1]);
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    const precioNum = parseFloat(precio);
    if (!myVendor) return setError('No se encontró tu negocio.');
    if (!nombre.trim()) return setError('Escribe el nombre del producto.');
    if (isNaN(precioNum) || precioNum <= 0) return setError('Escribe un precio válido.');

    setError('');
    setGuardando(true);
    try {
      await productsApi.createProduct({
        vendorId: myVendor.id,
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || 'Sin descripción',
        precio: precioNum,
        categoria,
        emoji,
      });
      navigation.goBack();
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo guardar el producto.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
    >
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
      <Text style={styles.title}>Nuevo producto</Text>

      <Text style={styles.label}>Elige un ícono</Text>
      <View style={styles.emojiRow}>
        {EMOJIS.map((e) => (
          <Text
            key={e}
            onPress={() => setEmoji(e)}
            style={[styles.emojiOption, emoji === e && styles.emojiOptionActive]}
          >
            {e}
          </Text>
        ))}
      </View>

      <Text style={styles.label}>Nombre</Text>
      <TextInput style={styles.input} placeholder="Ej. Torta de jamón" placeholderTextColor={colors.textMuted} value={nombre} onChangeText={setNombre} />

      <Text style={styles.label}>Descripción</Text>
      <TextInput style={styles.input} placeholder="Ingredientes o detalles" placeholderTextColor={colors.textMuted} value={descripcion} onChangeText={setDescripcion} />

      <Text style={styles.label}>Precio (MXN)</Text>
      <TextInput style={styles.input} placeholder="45" placeholderTextColor={colors.textMuted} keyboardType="numeric" value={precio} onChangeText={setPrecio} />

      <Text style={styles.label}>Categoría</Text>
      <View style={styles.catRow}>
        {CATEGORIES.filter((c) => c !== 'Todos').map((c) => (
          <Text
            key={c}
            onPress={() => setCategoria(c)}
            style={[styles.catChip, categoria === c && styles.catChipActive]}
          >
            {c}
          </Text>
        ))}
      </View>

      {error !== '' && <Text style={styles.error}>{error}</Text>}

      <Button label="Guardar producto" onPress={guardar} loading={guardando} style={{ marginTop: spacing.lg }} />
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.lg },
  label: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary, marginBottom: 6, marginTop: spacing.md },
  input: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emojiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiOption: {
    fontSize: 22,
    padding: 8,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  emojiOptionActive: { borderColor: colors.primary, backgroundColor: colors.primary + '15' },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catChip: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    color: colors.textSecondary,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  catChipActive: { backgroundColor: colors.primary, color: colors.white, borderColor: colors.primary },
  error: { color: colors.danger, fontSize: fontSize.xs, marginTop: spacing.md, fontWeight: '600' },
});
