import React, { useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import Button from '../../components/Button';
import { useAuth } from '../../context/AuthContext';
import TermsModal, { DocumentoLegal } from '../../components/TermsModal';
import UpdateMenuItem from '../../components/UpdateMenuItem';
import DeliveryOptionsCard from '../../components/DeliveryOptionsCard';
import BannerCard from '../../components/BannerCard';
import { useVendors } from '../../context/VendorsContext';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { SellerStackParamList } from '../../navigation/types';

export default function SellerProfileScreen() {
  const { user, logout, switchRole } = useAuth();
  const [verDoc, setVerDoc] = useState<DocumentoLegal | null>(null);
  const { myVendor, updateMyVendor } = useVendors();
  const [togglingOpen, setTogglingOpen] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<SellerStackParamList>>();

  if (!user) return null;

  const toggleAbierto = async () => {
    if (!myVendor || togglingOpen) return;
    setTogglingOpen(true);
    try {
      await updateMyVendor({ abierto: !myVendor.abierto });
    } finally {
      setTogglingOpen(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: user.avatarColor }]}>
          <Text style={styles.avatarText}>{myVendor?.emoji ?? '🏪'}</Text>
        </View>
        <Text style={styles.nombre}>{user.nombre}</Text>
        <Text style={styles.correo}>{user.correo}</Text>
      </View>

      <TouchableOpacity
        style={[styles.switchCard, shadow.card]}
        activeOpacity={0.85}
        onPress={() => switchRole('comprador')}
      >
        <View style={styles.switchIconWrap}>
          <Ionicons name="bag-handle-outline" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.switchTitle}>Cambiar a modo comprador</Text>
          <Text style={styles.switchSubtitle}>Explora y pide comida de otros vendedores</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>

      <View style={[styles.card, shadow.card]}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.cardTitle}>Negocio abierto</Text>
            <Text style={styles.cardSubtitle}>
              {myVendor?.preorden ? 'Con pre-orden activa (la cambias en tu panel)' : 'Los compradores pueden ver tu menú y pedir'}
            </Text>
          </View>
          <Switch
            value={myVendor?.abierto ?? true}
            onValueChange={toggleAbierto}
            disabled={!myVendor || togglingOpen}
            trackColor={{ false: colors.border, true: colors.accent }}
            thumbColor={colors.white}
          />
        </View>
      </View>

      <BannerCard />
      <DeliveryOptionsCard />

      <View style={styles.menuGroup}>
        {[
          { icon: 'map-outline', label: 'Mi ubicación en el mapa', onPress: () => navigation.navigate('SellerLocation') },
          { icon: 'storefront-outline', label: 'Información del negocio' },
          { icon: 'time-outline', label: 'Horarios de atención' },
          { icon: 'cash-outline', label: 'Métodos de pago que acepto' },
          { icon: 'help-circle-outline', label: 'Ayuda y soporte' },
          { icon: 'document-text-outline', label: 'Términos y condiciones', onPress: () => setVerDoc('terminos') },
          { icon: 'lock-closed-outline', label: 'Aviso de privacidad', onPress: () => setVerDoc('privacidad') },
        ].map((item) => (
          <TouchableOpacity key={item.label} style={styles.menuItem} onPress={'onPress' in item ? item.onPress : undefined}>
            <Ionicons name={item.icon as any} size={20} color={colors.textSecondary} />
            <Text style={styles.menuLabel}>{item.label}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        ))}
        <UpdateMenuItem />
      </View>

      <Button label="Cerrar sesión" variant="outline" onPress={logout} style={{ marginTop: spacing.xl }} />
      <TermsModal visible={verDoc !== null} documento={verDoc ?? 'terminos'} onClose={() => setVerDoc(null)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { alignItems: 'center', marginBottom: spacing.lg },
  avatar: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  avatarText: { fontSize: 34 },
  nombre: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary },
  correo: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  switchIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary + '15',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchTitle: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  switchSubtitle: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.lg },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  cardSubtitle: { fontSize: 11, color: colors.textSecondary, marginTop: 2, maxWidth: 220 },
  menuGroup: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuLabel: { flex: 1, fontSize: fontSize.sm, color: colors.textPrimary, fontWeight: '600' },
});
