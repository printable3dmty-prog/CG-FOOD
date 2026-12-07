import React, { useState } from 'react';
import { ActivityIndicator, Alert, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, fontSize, shadow } from '../theme/theme';
import { useVendors } from '../context/VendorsContext';
import * as vendorsApi from '../api/vendors';
import { elegirFoto, urlFoto } from '../lib/fotos';

// El vendedor pone o cambia la portada de su negocio. Las nuevas las revisa el equipo (24 a 48 h).
export default function BannerCard() {
  const { myVendor, refreshMyVendor } = useVendors();
  const [ocupado, setOcupado] = useState(false);
  const [local, setLocal] = useState<string | null>(null); // vista previa de la recién enviada
  if (!myVendor) return null;

  const rev = myVendor.bannerRevision ?? null;
  const publicado = urlFoto(myVendor.bannerUrl);
  const pendiente = rev?.estado === 'pendiente';

  const cambiar = async () => {
    const foto = await elegirFoto('banner');
    if (!foto) return;
    setOcupado(true);
    try {
      await vendorsApi.subirBanner(foto.base64);
      setLocal(foto.uri);
      await refreshMyVendor();
      Alert.alert('Banner enviado a revisión', 'Nuestro equipo lo revisa en 24 a 48 horas. Te avisamos cuando se publique.');
    } catch (err: any) {
      Alert.alert('No se pudo subir el banner', err?.message ?? 'Intenta de nuevo.');
    } finally {
      setOcupado(false);
    }
  };

  const quitar = () => {
    Alert.alert('¿Quitar banner?', 'Tu negocio vuelve a mostrar su ícono.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Quitar',
        style: 'destructive',
        onPress: async () => {
          setOcupado(true);
          try {
            await vendorsApi.quitarBanner();
            setLocal(null);
            await refreshMyVendor();
          } catch (err: any) {
            Alert.alert('No se pudo quitar', err?.message ?? 'Intenta de nuevo.');
          } finally {
            setOcupado(false);
          }
        },
      },
    ]);
  };

  // Si hay una pendiente se muestra esa (si la tenemos a la mano); si no, la publicada.
  const vista = (pendiente && local) || publicado;

  return (
    <View style={[styles.card, shadow.card]}>
      <Text style={styles.cardTitle}>Banner de tu negocio</Text>
      <TouchableOpacity onPress={cambiar} disabled={ocupado} activeOpacity={0.85} accessibilityLabel="Cambiar banner">
        <View style={[styles.preview, { backgroundColor: myVendor.colorFondo }]}>
          {vista ? (
            <Image source={{ uri: vista }} style={styles.img} resizeMode="cover" accessibilityIgnoresInvertColors />
          ) : (
            <Text style={styles.emoji}>{myVendor.emoji}</Text>
          )}
          {ocupado && (
            <View style={styles.cargando}>
              <ActivityIndicator color={colors.white} />
            </View>
          )}
        </View>
      </TouchableOpacity>

      {pendiente && (
        <View style={[styles.estado, styles.estadoPendiente]}>
          <Ionicons name="time-outline" size={16} color="#8A5A00" />
          <Text style={[styles.estadoTxt, { color: '#8A5A00' }]}>
            {local ? 'Esta imagen está' : 'Tu banner nuevo está'} en revisión (24 a 48 h).{publicado ? ' Mientras, se ve el anterior.' : ''}
          </Text>
        </View>
      )}
      {rev?.estado === 'rechazada' && (
        <View style={[styles.estado, styles.estadoMal]}>
          <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
          <Text style={[styles.estadoTxt, { color: colors.danger }]}>No se aprobó: {rev.motivo ?? 'sin motivo'}. Puedes subir otro.</Text>
        </View>
      )}

      <View style={styles.acciones}>
        <TouchableOpacity style={styles.boton} onPress={cambiar} disabled={ocupado}>
          <Ionicons name="image-outline" size={16} color={colors.primary} />
          <Text style={styles.botonTxt}>{publicado || pendiente ? 'Cambiar banner' : 'Poner banner'}</Text>
        </TouchableOpacity>
        {(publicado || pendiente) && (
          <TouchableOpacity style={styles.boton} onPress={quitar} disabled={ocupado}>
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
            <Text style={[styles.botonTxt, { color: colors.danger }]}>Quitar</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.hint}>Formato horizontal (16:9). Se ve arriba de tu menú y en la lista de negocios.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md },
  cardTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary, marginBottom: spacing.sm },
  preview: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  img: { width: '100%', height: '100%' },
  emoji: { fontSize: 48 },
  cargando: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  estado: { flexDirection: 'row', gap: 6, alignItems: 'flex-start', padding: spacing.sm, borderRadius: radius.md, marginTop: spacing.sm },
  estadoPendiente: { backgroundColor: '#FFF4D6' },
  estadoMal: { backgroundColor: '#FDE2DF' },
  estadoTxt: { flex: 1, fontSize: fontSize.xs, fontWeight: '600', lineHeight: 17 },
  acciones: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
  boton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 },
  botonTxt: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm },
  hint: { fontSize: 11, color: colors.textMuted, marginTop: 2 },
});
