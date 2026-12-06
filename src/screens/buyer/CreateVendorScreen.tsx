import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize } from '../../theme/theme';
import Button from '../../components/Button';
import { useVendors } from '../../context/VendorsContext';
import { useAuth } from '../../context/AuthContext';
import { CATEGORIES } from '../../data/mockData';
import { BuyerStackParamList } from '../../navigation/types';
import AcceptCheckbox from '../../components/AcceptCheckbox';
import TermsModal from '../../components/TermsModal';

type Props = NativeStackScreenProps<BuyerStackParamList, 'CreateVendor'>;

const EMOJIS = ['🍲', '🌮', '🍰', '☕', '🥗', '🍕', '🍔', '🥪', '🍿', '🍜'];

export default function CreateVendorScreen({ navigation }: Props) {
  const { createMyVendor } = useVendors();
  const { switchRole } = useAuth();
  const [nombre, setNombre] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIES[1]);
  const [ubicacion, setUbicacion] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [error, setError] = useState('');
  const [creando, setCreando] = useState(false);
  const [aceptaResponsabilidad, setAceptaResponsabilidad] = useState(false);
  const [verTerminos, setVerTerminos] = useState(false);

  const crear = async () => {
    if (!nombre.trim()) return setError('Ponle un nombre a tu negocio.');
    if (!ubicacion.trim()) return setError('Dinos dónde te encuentran en el campus.');
    if (!aceptaResponsabilidad) return setError('Debes aceptar la responsabilidad sobre tus alimentos para vender.');

    setError('');
    setCreando(true);
    try {
      await createMyVendor({ nombre: nombre.trim(), categoria, ubicacion: ubicacion.trim(), emoji, aceptaResponsabilidad });
      await switchRole('vendedor');
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo crear tu negocio. Intenta de nuevo.');
    } finally {
      setCreando(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
    >
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
      <Text style={styles.title}>Crea tu negocio</Text>
      <Text style={styles.subtitle}>Así te van a ver los compradores en la app.</Text>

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

      <Text style={styles.label}>Nombre de tu negocio</Text>
      <TextInput style={styles.input} placeholder="Ej. Lonches de Carlos" placeholderTextColor={colors.textMuted} value={nombre} onChangeText={setNombre} />

      <Text style={styles.label}>Categoría</Text>
      <View style={styles.catRow}>
        {CATEGORIES.filter((c) => c !== 'Todos').map((c) => (
          <Text key={c} onPress={() => setCategoria(c)} style={[styles.catChip, categoria === c && styles.catChipActive]}>
            {c}
          </Text>
        ))}
      </View>

      <Text style={styles.label}>¿Dónde te encuentran?</Text>
      <TextInput style={styles.input} placeholder="Ej. Facultad de Ingeniería" placeholderTextColor={colors.textMuted} value={ubicacion} onChangeText={setUbicacion} />

      <AcceptCheckbox
        checked={aceptaResponsabilidad}
        onToggle={() => setAceptaResponsabilidad((v) => !v)}
        label="Declaro que soy el único responsable de la higiene, salubridad, ingredientes y alérgenos de los alimentos que venda, y de cualquier afectación que causen, conforme a los"
        linkLabel="términos y condiciones"
        onPressLink={() => setVerTerminos(true)}
      />

      {error !== '' && <Text style={styles.error}>{error}</Text>}

      <Button label="Crear mi negocio" onPress={crear} loading={creando} style={{ marginTop: spacing.lg }} />
      <Button label="Cancelar" variant="ghost" onPress={() => navigation.goBack()} style={{ marginTop: spacing.sm }} />
      <TermsModal visible={verTerminos} onClose={() => setVerTerminos(false)} />
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: fontSize.xl, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 4, marginBottom: spacing.lg },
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
