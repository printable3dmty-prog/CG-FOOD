import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CompositeScreenProps } from '@react-navigation/native';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { colors, radius, spacing, fontSize, shadow } from '../../theme/theme';
import Button from '../../components/Button';
import { useAuth } from '../../context/AuthContext';
import TermsModal, { DocumentoLegal } from '../../components/TermsModal';
import UpdateMenuItem from '../../components/UpdateMenuItem';
import { useVendors } from '../../context/VendorsContext';
import { BuyerStackParamList, BuyerTabParamList } from '../../navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<BuyerTabParamList, 'Perfil'>,
  NativeStackScreenProps<BuyerStackParamList>
>;

export default function ProfileScreen({ navigation }: Props) {
  const { user, logout, switchRole } = useAuth();
  const [verDoc, setVerDoc] = useState<DocumentoLegal | null>(null);
  const { myVendor } = useVendors();

  if (!user) return null;

  const handlePressVender = async () => {
    if (myVendor) {
      await switchRole('vendedor');
    } else {
      navigation.navigate('CreateVendor');
    }
  };

  const iniciales = user.nombre
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: user.avatarColor }]}>
          <Text style={styles.avatarText}>{iniciales}</Text>
        </View>
        <Text style={styles.nombre}>{user.nombre}</Text>
        <Text style={styles.correo}>{user.correo}</Text>
      </View>

      <TouchableOpacity
        style={[styles.switchCard, shadow.card]}
        activeOpacity={0.85}
        onPress={handlePressVender}
      >
        <View style={styles.switchIconWrap}>
          <Ionicons name="storefront-outline" size={22} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.switchTitle}>{myVendor ? 'Cambiar a modo vendedor' : 'Quiero vender comida'}</Text>
          <Text style={styles.switchSubtitle}>
            {myVendor ? 'Administra tu menú y tus pedidos' : 'Crea tu negocio y empieza a recibir pedidos'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </TouchableOpacity>

      <View style={styles.menuGroup}>
        {[
          { icon: 'person-outline', label: 'Editar información' },
          { icon: 'location-outline', label: 'Puntos de entrega frecuentes' },
          { icon: 'card-outline', label: 'Métodos de pago' },
          { icon: 'help-circle-outline', label: 'Ayuda y soporte' },
          { icon: 'document-text-outline', label: 'Términos y condiciones', onPress: () => setVerDoc('terminos') },
          { icon: 'lock-closed-outline', label: 'Aviso de privacidad', onPress: () => setVerDoc('privacidad') },
          ...(user.esAdmin
            ? [
                { icon: 'shield-checkmark-outline', label: 'Solicitudes de vendedores', onPress: () => navigation.navigate('AdminVendors') },
                { icon: 'swap-horizontal-outline', label: 'Pagos a vendedores y reembolsos', onPress: () => navigation.navigate('AdminPayouts') },
              ]
            : []),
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
  header: { alignItems: 'center', marginBottom: spacing.xl },
  avatar: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  avatarText: { color: colors.white, fontSize: fontSize.xl, fontWeight: '800' },
  nombre: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary },
  correo: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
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
