import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, fontSize, shadow } from '../theme/theme';
import { Order } from '../types';

// Botón para abrir el chat del pedido, con el número de mensajes sin leer.
export default function ChatButton({ order, con, onPress }: { order: Order; con: string; onPress: () => void }) {
  if (!order.chatDisponible) return null;
  const sinLeer = order.mensajesSinLeer ?? 0;
  return (
    <TouchableOpacity style={[styles.card, shadow.card]} onPress={onPress} activeOpacity={0.85}>
      <View style={styles.icono}>
        <Ionicons name="chatbubbles" size={20} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.titulo}>Chat con {con}</Text>
        <Text style={styles.sub}>
          {sinLeer > 0
            ? `${sinLeer} mensaje${sinLeer === 1 ? '' : 's'} nuevo${sinLeer === 1 ? '' : 's'}`
            : order.chatAbierto
              ? 'Para cualquier duda del pedido o la entrega'
              : 'Ver la conversación (ya cerrada)'}
        </Text>
      </View>
      {sinLeer > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{sinLeer > 9 ? '9+' : sinLeer}</Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      )}
    </TouchableOpacity>
  );
}

// Puntito con el número de mensajes sin leer, para las listas de pedidos.
export function ChatBadge({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <View style={styles.mini}>
      <Ionicons name="chatbubble" size={11} color={colors.white} />
      <Text style={styles.miniText}>{n > 9 ? '9+' : n}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  icono: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FFEFEB', alignItems: 'center', justifyContent: 'center' },
  titulo: { fontSize: fontSize.sm, fontWeight: '800', color: colors.textPrimary },
  sub: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: colors.white, fontSize: 12, fontWeight: '800' },
  mini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  miniText: { color: colors.white, fontSize: 11, fontWeight: '800' },
});
