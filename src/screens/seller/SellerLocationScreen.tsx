import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MapView, { MapPressEvent, Marker, MarkerDragStartEndEvent, PROVIDER_GOOGLE } from 'react-native-maps';
import * as Location from 'expo-location';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { colors, radius, spacing, fontSize } from '../../theme/theme';
import Button from '../../components/Button';
import { useVendors } from '../../context/VendorsContext';
import { abrirComoLlegar, CENTRO_CAMPUS, Coordenadas, haceCuanto } from '../../lib/mapas';
import { SellerStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<SellerStackParamList, 'SellerLocation'>;

const DELTA = 0.004;

// El vendedor marca dónde está vendiendo: toca el mapa, arrastra el pin o usa su GPS.
// Puede cambiarla cuando quiera (por ejemplo, si hoy vende en otro edificio).
export default function SellerLocationScreen({ navigation }: Props) {
  const { myVendor, updateMyVendor } = useVendors();
  const mapRef = useRef<MapView>(null);
  const [pin, setPin] = useState<Coordenadas | null>(myVendor?.coordenadas ?? null);
  const [referencia, setReferencia] = useState(myVendor?.ubicacion ?? '');
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const centrar = (c: Coordenadas) =>
    mapRef.current?.animateToRegion({ latitude: c.lat, longitude: c.lng, latitudeDelta: DELTA, longitudeDelta: DELTA }, 400);

  const usarMiUbicacion = async () => {
    setError('');
    setBuscandoGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Sin permiso de ubicación. Puedes tocar el mapa para poner tu pin a mano.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const c = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setPin(c);
      centrar(c);
    } catch {
      setError('No se pudo leer tu ubicación. Revisa que el GPS esté encendido o pon el pin a mano.');
    } finally {
      setBuscandoGps(false);
    }
  };

  // Si aún no tiene pin, intenta arrancar en donde está el vendedor.
  useEffect(() => {
    if (!myVendor?.coordenadas) usarMiUbicacion();
  }, []);

  const guardar = async () => {
    if (!pin) return setError('Pon tu pin en el mapa.');
    if (!referencia.trim()) return setError('Escribe una referencia para encontrarte.');
    setError('');
    setGuardando(true);
    try {
      await updateMyVendor({ coordenadas: pin, ubicacion: referencia.trim() });
      navigation.goBack();
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo guardar tu ubicación.');
    } finally {
      setGuardando(false);
    }
  };

  const inicio = pin ?? CENTRO_CAMPUS;
  const cuando = haceCuanto(myVendor?.ubicacionActualizadaEn);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          provider={PROVIDER_GOOGLE}
          initialRegion={{ latitude: inicio.lat, longitude: inicio.lng, latitudeDelta: DELTA, longitudeDelta: DELTA }}
          showsUserLocation
          showsMyLocationButton={false}
          toolbarEnabled={false}
          onPress={(e: MapPressEvent) => {
            const { latitude, longitude } = e.nativeEvent.coordinate;
            setPin({ lat: latitude, lng: longitude });
          }}
        >
          {pin && (
            <Marker
              coordinate={{ latitude: pin.lat, longitude: pin.lng }}
              draggable
              pinColor={colors.primary}
              onDragEnd={(e: MarkerDragStartEndEvent) => {
                const { latitude, longitude } = e.nativeEvent.coordinate;
                setPin({ lat: latitude, lng: longitude });
              }}
            />
          )}
        </MapView>
        {buscandoGps && (
          <View style={styles.gpsOverlay}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.gpsText}>Buscando tu ubicación…</Text>
          </View>
        )}
      </View>

      <ScrollView style={styles.panel} contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }} keyboardShouldPersistTaps="handled">
        <Text style={styles.hint}>
          <Ionicons name="hand-left-outline" size={13} color={colors.textSecondary} /> Toca el mapa o arrastra el pin hasta donde
          estás vendiendo. Puedes cambiarlo cuando quieras.
        </Text>
        {cuando && <Text style={styles.meta}>Tu ubicación se actualizó {cuando}.</Text>}

        <Button
          label={buscandoGps ? 'Buscando…' : 'Usar mi ubicación actual'}
          variant="outline"
          onPress={usarMiUbicacion}
          disabled={buscandoGps}
          style={{ marginTop: spacing.md }}
        />

        <Text style={styles.label}>Referencia para encontrarte</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej. Explanada, junto a la fuente"
          placeholderTextColor={colors.textMuted}
          value={referencia}
          onChangeText={setReferencia}
          maxLength={120}
        />

        {error !== '' && <Text style={styles.error}>{error}</Text>}

        <Button label="Guardar ubicación" onPress={guardar} loading={guardando} style={{ marginTop: spacing.lg }} />
        {pin && (
          <Text style={styles.link} onPress={() => abrirComoLlegar(pin)}>
            Ver cómo lo verán los compradores en Google Maps
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  mapWrap: { height: '50%', backgroundColor: colors.border },
  gpsOverlay: {
    position: 'absolute',
    top: spacing.md,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  gpsText: { fontSize: fontSize.xs, color: colors.textPrimary, fontWeight: '600' },
  panel: { flex: 1, backgroundColor: colors.background },
  hint: { fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 18 },
  meta: { fontSize: 11, color: colors.textMuted, marginTop: 4 },
  label: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary, marginBottom: 6, marginTop: spacing.lg },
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
  error: { color: colors.danger, fontSize: fontSize.xs, marginTop: spacing.md, fontWeight: '600' },
  link: { color: colors.primary, fontWeight: '700', fontSize: fontSize.xs, marginTop: spacing.md, textAlign: 'center' },
});
