import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { colors, radius, spacing, fontSize } from '../theme/theme';
import { abrirComoLlegar, Coordenadas, haceCuanto } from '../lib/mapas';
import Button from './Button';

interface Props {
  coordenadas: Coordenadas;
  nombre: string;
  referencia?: string; // texto de ubicación ("Explanada, junto a la fuente")
  actualizadaEn?: number | null;
}

// Mapa pequeño (solo lectura) con el pin del vendedor y el botón "Cómo llegar".
export default function VendorLocationMap({ coordenadas, nombre, referencia, actualizadaEn }: Props) {
  const region = { latitude: coordenadas.lat, longitude: coordenadas.lng, latitudeDelta: 0.004, longitudeDelta: 0.004 };
  const cuando = haceCuanto(actualizadaEn);
  return (
    <View style={styles.card}>
      <View style={styles.mapWrap}>
        <MapView
          style={StyleSheet.absoluteFill}
          provider={PROVIDER_GOOGLE}
          region={region}
          liteMode
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
          onPress={() => abrirComoLlegar(coordenadas)}
        >
          <Marker coordinate={region} title={nombre} pinColor={colors.primary} />
        </MapView>
      </View>
      <View style={styles.footer}>
        <View style={{ flex: 1 }}>
          {referencia ? <Text style={styles.ref} numberOfLines={2}>{referencia}</Text> : null}
          {cuando && <Text style={styles.meta}>Ubicación actualizada {cuando}</Text>}
        </View>
        <Button label="Cómo llegar" onPress={() => abrirComoLlegar(coordenadas)} style={styles.btn} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, overflow: 'hidden', marginTop: spacing.md, borderWidth: 1, borderColor: colors.border },
  mapWrap: { height: 150, backgroundColor: colors.border },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm },
  ref: { fontSize: fontSize.xs, color: colors.textPrimary, fontWeight: '600' },
  meta: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
  btn: { paddingHorizontal: spacing.md },
});
