import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Vendor } from '../types';
import { colors, radius, spacing, fontSize, shadow } from '../theme/theme';
import { RatingLabel } from './Stars';
import { formatoHora } from '../lib/horas';
import { urlFoto } from '../lib/fotos';

export default function VendorCard({ vendor, onPress }: { vendor: Vendor; onPress: () => void }) {
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={[styles.card, shadow.card]}>
      <View style={[styles.emojiWrap, { backgroundColor: vendor.colorFondo }]}>
        {vendor.bannerUrl ? (
          <Image source={{ uri: urlFoto(vendor.bannerUrl)! }} style={styles.portada} resizeMode="cover" accessibilityIgnoresInvertColors />
        ) : (
          <Text style={styles.emoji}>{vendor.emoji}</Text>
        )}
        {vendor.preorden ? (
          <View style={styles.preordenBadge}>
            <Text style={styles.preordenBadgeText}>PRE-ORDEN</Text>
          </View>
        ) : !vendor.abierto && (
          <View style={styles.closedOverlay}>
            <Text style={styles.closedText}>Cerrado</Text>
          </View>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.nombre} numberOfLines={1}>{vendor.nombre}</Text>
        <Text style={styles.categoria} numberOfLines={1}>{vendor.categoria} · {vendor.ubicacion}</Text>
        <View style={styles.metaRow}>
          <RatingLabel calificacion={vendor.calificacion} total={vendor.totalCalificaciones} />
          {vendor.preorden && vendor.llegadaEn ? (
            <View style={styles.metaItem}>
              <Ionicons name="time" size={13} color={colors.primary} />
              <Text style={[styles.metaText, { color: colors.primary }]}>Llega {formatoHora(vendor.llegadaEn)}</Text>
            </View>
          ) : (
            <View style={styles.metaItem}>
              <Ionicons name="time-outline" size={13} color={colors.textSecondary} />
              <Text style={styles.metaText}>{vendor.tiempoEntregaMin}-{vendor.tiempoEntregaMax} min</Text>
            </View>
          )}
          {vendor.tipo === 'estudiante' && (
            <View style={styles.tag}>
              <Text style={styles.tagText}>Estudiante</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  emojiWrap: {
    width: 76,
    height: 76,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    overflow: 'hidden',
  },
  emoji: { fontSize: 34 },
  portada: { width: '100%', height: '100%' },
  closedOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preordenBadge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.primary,
    paddingVertical: 3,
    alignItems: 'center',
  },
  preordenBadgeText: { color: colors.white, fontSize: 9, fontWeight: '800', letterSpacing: 0.5 },
  closedText: { color: colors.white, fontSize: fontSize.xs, fontWeight: '700' },
  info: { flex: 1, justifyContent: 'center' },
  nombre: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
  categoria: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 12 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: fontSize.xs, color: colors.textSecondary, fontWeight: '600' },
  tag: {
    backgroundColor: colors.accent + '20',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  tagText: { fontSize: 10, fontWeight: '700', color: colors.accent },
});
