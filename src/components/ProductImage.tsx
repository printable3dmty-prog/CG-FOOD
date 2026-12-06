import React from 'react';
import { Image, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, radius } from '../theme/theme';
import { urlFoto } from '../lib/fotos';

interface Props {
  emoji: string;
  fotoUrl?: string | null;
  uriLocal?: string | null; // foto recién elegida, aún sin subir
  size?: number;
  style?: ViewStyle;
}

// Foto del producto; si no tiene, muestra su emoji.
export default function ProductImage({ emoji, fotoUrl, uriLocal, size = 56, style }: Props) {
  const uri = uriLocal ?? urlFoto(fotoUrl);
  return (
    <View style={[styles.wrap, { width: size, height: size }, style]}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : (
        <Text style={{ fontSize: size * 0.46 }}>{emoji}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: radius.md,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
