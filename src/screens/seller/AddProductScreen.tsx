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
import { elegirFoto, FotoLista, textoRevision } from '../../lib/fotos';

type Props = NativeStackScreenProps<SellerStackParamList, 'AddProduct'>;

const EMOJIS = ['🍛', '🌮', '🍜', '🥗', '🍰', '🥤', '☕', '🍟', '🍕', '🍔'];

export default function AddProductScreen({ navigation, route }: Props) {
  const { myVendor } = useVendors();
  const editando = route.params?.product ?? null; // si viene, se edita ese producto
  const [nombre, setNombre] = useState(editando?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(editando && editando.descripcion !== 'Sin descripción' ? editando.descripcion : '');
  const [precio, setPrecio] = useState<number | null>(editando?.precio ?? null);
  const [categoria, setCategoria] = useState(editando?.categoria ?? CATEGORIES[1]);
  const [emoji, setEmoji] = useState(editando?.emoji ?? EMOJIS[0]);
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
      const datos = {
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || 'Sin descripción',
        precio,
        categoria,
        emoji,
      };
      // Nombre, descripción y precio se cambian al instante; solo la foto pasa por revisión.
      const guardado = editando
        ? await productsApi.updateProduct(editando.id, datos)
        : await productsApi.createProduct({ vendorId: myVendor.id, ...datos });
      if (foto) {
        try {
          await productsApi.subirFoto(guardado.id, foto.base64);
          Alert.alert(
            editando ? 'Cambios guardados' : 'Producto guardado',
            `La foto nueva se publica cuando nuestro equipo la revise (24 a 48 horas). Mientras, se muestra ${editando?.fotoUrl ? 'la anterior' : 'el ícono'}.`
          );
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
      <Text style={styles.title}>{editando ? 'Editar producto' : 'Nuevo producto'}</Text>

      <Text style={styles.label}>Foto (opcional)</Text>
      <View style={styles.fotoRow}>
        <ProductImage emoji={emoji} uriLocal={foto?.uri} fotoUrl={editando?.fotoUrl} size={84} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.fotoLink} onPress={async () => setFoto((await elegirFoto()) ?? foto)}>
            {foto || editando?.fotoUrl ? 'Cambiar foto' : 'Tomar o elegir foto'}
          </Text>
          {foto && (
            <Text style={[styles.fotoLink, { color: colors.textSecondary }]} onPress={() => setFoto(null)}>
              Quitar foto
            </Text>
          )}
          {!foto && !!editando?.fotoRevision && (
            <Text style={[styles.fotoHint, { color: editando.fotoRevision.estado === 'rechazada' ? colors.danger : colors.textSecondary, fontWeight: '700' }]}>
              Foto nueva: {textoRevision(editando.fotoRevision)}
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
      <TextInput style={styles.input} placeholder="Ej. Torta de jamón" placeholderTextColor={colors.textMuted} value={nombre} onChangeText={setNombre} maxLength={60} />

      <Text style={styles.label}>Descripción</Text>
      <TextInput style={styles.input} placeholder="Ingredientes, tamaño o qué incluye" placeholderTextColor={colors.textMuted} value={descripcion} onChangeText={setDescripcion} maxLength={300} multiline />

      <Text style={styles.label}>Precio (MXN)</Text>
      <PriceCalculator conRfc={!!myVendor?.rfc} onChangePrecio={setPrecio} precioInicial={editando?.precio} />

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

      <Button label={editando ? 'Guardar cambios' : 'Guardar producto'} onPress={guardar} loading={guardando} style={{ marginTop: spacing.lg }} />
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
