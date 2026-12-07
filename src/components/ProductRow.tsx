import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product } from '../types';
import { colors, radius, spacing, fontSize, shadow } from '../theme/theme';
import QuantityStepper from './QuantityStepper';
import ProductImage from './ProductImage';
import ProductDetailModal from './ProductDetailModal';

interface Props {
  product: Product;
  cantidadEnCarrito: number;
  onAdd: () => void;
  onIncrease: () => void;
  onDecrease: () => void;
  cerrado?: boolean; // el negocio está cerrado: se ve el menú pero no se puede pedir
}

export default function ProductRow({ product, cantidadEnCarrito, onAdd, onIncrease, onDecrease, cerrado }: Props) {
  const [verGrande, setVerGrande] = useState(false);
  const sePuedePedir = product.disponible && !cerrado;
  return (
    <View style={[styles.card, shadow.card, !product.disponible && styles.disabledCard]}>
      <TouchableOpacity
        onPress={() => setVerGrande(true)}
        activeOpacity={0.85}
        accessibilityRole="imagebutton"
        accessibilityLabel={`Ver ${product.nombre} en grande`}
        style={{ marginRight: spacing.sm }}
      >
        <ProductImage emoji={product.emoji} fotoUrl={product.fotoUrl} size={112} />
        {!!product.fotoUrl && (
          <View style={styles.lupa}>
            <Ionicons name="expand" size={13} color={colors.white} />
          </View>
        )}
      </TouchableOpacity>
      <ProductDetailModal
        product={verGrande ? product : null}
        onClose={() => setVerGrande(false)}
        onAdd={sePuedePedir ? (cantidadEnCarrito > 0 ? onIncrease : onAdd) : undefined}
      />
      <TouchableOpacity style={styles.info} onPress={() => setVerGrande(true)} activeOpacity={0.7}>
        <Text style={styles.nombre} numberOfLines={2}>{product.nombre}</Text>
        <Text style={styles.desc} numberOfLines={3}>{product.descripcion}</Text>
        <Text style={styles.precio}>${product.precio.toFixed(0)}</Text>
        <Text style={styles.verMas}>Ver detalle</Text>
      </TouchableOpacity>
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
  lupa: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1, marginRight: spacing.sm },
  verMas: { fontSize: 11, color: colors.textMuted, marginTop: 2, fontWeight: '600' },
  nombre: { fontSize: fontSize.md, fontWeight: '700', color: colors.textPrimary },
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
