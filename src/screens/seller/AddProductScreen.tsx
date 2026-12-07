import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize } from '../../theme/theme';
import Button from '../../components/Button';
import { useVendors } from '../../context/VendorsContext';
import * as productsApi from '../../api/products';
import { CATEGORIES } from '../../data/mockData';
import { SellerStackParamList } from '../../navigation/types';
import PriceCalculator from '../../components/PriceCalculator';
import ProductImage from '../../components/ProductImage';
import { elegirFoto, FotoLista } from '../../lib/fotos';

type Props = NativeStackScreenProps<SellerStackParamList, 'AddProduct'>;

const EMOJIS = ['🍛', '🌮', '🍜', '🥗', '🍰', '🥤', '☕', '🍟', '🍕', '🍔'];

export default function AddProductScreen({ navigation }: Props) {
  const { myVendor } = useVendors();
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState<number | null>(null);
  const [categoria, setCategoria] = useState(CATEGORIES[1]);
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [foto, setFoto] = useState<FotoLista | null>(null);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (!myVendor) return setError('No se encontró tu negocio.');
    if (!nombre.trim()) return setError('Escribe el nombre del producto.');
    if (!precio || precio <= 0) return setError('Escribe cuánto quieres ganar o el precio al público.');

    setError('');
    setGuardando(true);
    try {
      const creado = await productsApi.createProduct({
        vendorId: myVendor.id,
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || 'Sin descripción',
        precio,
        categoria,
        emoji,
      });
      if (foto) {
        try {
          await productsApi.subirFoto(creado.id, foto.base64);
          Alert.alert('Producto guardado', 'La foto se publica cuando nuestro equipo la revise (24 a 48 horas). Mientras, se muestra el ícono.');
        } catch {
          // el producto ya quedó guardado; la foto se puede poner desde el menú
        }
      }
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

      <Text style={styles.label}>Foto (opcional)</Text>
      <View style={styles.fotoRow}>
        <ProductImage emoji={emoji} uriLocal={foto?.uri} size={84} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.fotoLink} onPress={async () => setFoto((await elegirFoto()) ?? foto)}>
            {foto ? 'Cambiar foto' : 'Tomar o elegir foto'}
          </Text>
          {foto && (
            <Text style={[styles.fotoLink, { color: colors.textSecondary }]} onPress={() => setFoto(null)}>
              Quitar foto
            </Text>
          )}
          <Text style={styles.fotoHint}>Una foto real vende más. La revisamos en 24 a 48 h antes de publicarla; mientras, se muestra el ícono.</Text>
        </View>
      </View>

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
      <PriceCalculator conRfc={!!myVendor?.rfc} onChangePrecio={setPrecio} />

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
  fotoRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fotoLink: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm },
  fotoHint: { fontSize: 11, color: colors.textMuted, lineHeight: 15 },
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
