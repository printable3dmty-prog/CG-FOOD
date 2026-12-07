import React from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Product } from '../types';
import { colors, radius, spacing, fontSize } from '../theme/theme';
import { urlFoto } from '../lib/fotos';

interface Props {
  product: Product | null;
  onClose: () => void;
  onAdd?: () => void; // si no se puede pedir (agotado/cerrado), no se manda
}

// Vista grande del producto al tocar su foto en el menú.
export default function ProductDetailModal({ product, onClose, onAdd }: Props) {
  const { width } = useWindowDimensions();
  const lado = Math.min(width - spacing.lg * 2, 420);
  const uri = urlFoto(product?.fotoUrl);
  return (
    <Modal visible={!!product} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.fondo} onPress={onClose} accessibilityLabel="Cerrar">
        {product && (
          <Pressable style={[styles.card, { width: lado }]} onPress={() => {}}>
            <View style={[styles.imgWrap, { width: lado, height: lado }]}>
              {uri ? (
                <Image source={{ uri }} style={{ width: lado, height: lado }} resizeMode="cover" accessibilityIgnoresInvertColors />
              ) : (
                <Text style={{ fontSize: lado * 0.4 }}>{product.emoji}</Text>
              )}
              <TouchableOpacity style={styles.cerrar} onPress={onClose} accessibilityLabel="Cerrar" hitSlop={10}>
                <Ionicons name="close" size={20} color={colors.white} />
              </TouchableOpacity>
            </View>
            <View style={styles.info}>
              <Text style={styles.nombre}>{product.nombre}</Text>
              {!!product.descripcion && product.descripcion !== 'Sin descripción' && <Text style={styles.desc}>{product.descripcion}</Text>}
              <View style={styles.fila}>
                <Text style={styles.precio}>${product.precio.toFixed(0)}</Text>
                {onAdd && (
                  <TouchableOpacity
                    style={styles.agregar}
                    onPress={() => {
                      onAdd();
                      onClose();
                    }}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="add" size={18} color={colors.white} />
                    <Text style={styles.agregarTxt}>Agregar</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden' },
  imgWrap: { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  cerrar: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { padding: spacing.md },
  nombre: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary },
  desc: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 4, lineHeight: 20 },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.md },
  precio: { fontSize: fontSize.lg, fontWeight: '800', color: colors.primary },
  agregar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  agregarTxt: { color: colors.white, fontWeight: '700', fontSize: fontSize.sm },
});
