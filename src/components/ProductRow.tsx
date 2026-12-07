import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product } from '../types';
import { colors, radius, spacing, fontSize, shadow } from '../theme/theme';
import QuantityStepper from './QuantityStepper';
import ProductImage from './ProductImage';

interface Props {
  product: Product;
  cantidadEnCarrito: number;
  onAdd: () => void;
  onIncrease: () => void;
  onDecrease: () => void;
  cerrado?: boolean; // el negocio está cerrado: se ve el menú pero no se puede pedir
}

export default function ProductRow({ product, cantidadEnCarrito, onAdd, onIncrease, onDecrease, cerrado }: Props) {
  return (
    <View style={[styles.card, shadow.card, !product.disponible && styles.disabledCard]}>
      <ProductImage emoji={product.emoji} fotoUrl={product.fotoUrl} size={64} style={{ marginRight: spacing.sm }} />
      <View style={styles.info}>
        <Text style={styles.nombre} numberOfLines={1}>{product.nombre}</Text>
        <Text style={styles.desc} numberOfLines={2}>{product.descripcion}</Text>
        <Text style={styles.precio}>${product.precio.toFixed(0)}</Text>
      </View>
      <View style={styles.action}>
        {!product.disponible || cerrado ? (
          <Text style={styles.agotado}>{product.disponible ? 'Cerrado' : 'Agotado'}</Text>
        ) : cantidadEnCarrito > 0 ? (
          <QuantityStepper cantidad={cantidadEnCarrito} onIncrease={onIncrease} onDecrease={onDecrease} size="sm" />
        ) : (
          <TouchableOpacity style={styles.addBtn} onPress={onAdd} activeOpacity={0.8}>
            <Ionicons name="add" size={20} color={colors.white} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    alignItems: 'center',
  },
  disabledCard: { opacity: 0.55 },
  emojiWrap: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  emoji: { fontSize: 26 },
  info: { flex: 1, marginRight: spacing.sm },
  nombre: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  desc: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  precio: { fontSize: fontSize.sm, fontWeight: '700', color: colors.primary, marginTop: 4 },
  action: { alignItems: 'center', justifyContent: 'center', minWidth: 60 },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agotado: { fontSize: 11, fontWeight: '700', color: colors.danger },
});
