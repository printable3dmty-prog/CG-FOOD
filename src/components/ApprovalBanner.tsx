import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, fontSize } from '../theme/theme';
import { Vendor } from '../types';
import Button from './Button';

interface Props {
  vendor: Vendor;
  onReenviar: () => Promise<void>;
}

// Aviso del estado de la solicitud de vendedor. No se muestra si ya está aprobada.
export default function ApprovalBanner({ vendor, onReenviar }: Props) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  if (vendor.estadoAprobacion === 'aprobado') return null;

  const pendiente = vendor.estadoAprobacion === 'pendiente';

  const reenviar = async () => {
    setError('');
    setEnviando(true);
    try {
      await onReenviar();
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo reenviar la solicitud.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <View style={[styles.banner, pendiente ? styles.pendiente : styles.rechazado]}>
      <View style={styles.titleRow}>
        <Ionicons
          name={pendiente ? 'time-outline' : 'alert-circle-outline'}
          size={20}
          color={pendiente ? colors.secondary : colors.danger}
        />
        <Text style={styles.title}>{pendiente ? 'Solicitud en revisión' : 'Solicitud no aprobada'}</Text>
      </View>
      {pendiente ? (
        <Text style={styles.text}>
          Revisaremos tu negocio en un plazo de 24 a 48 horas hábiles. Mientras tanto no aparecerás para los
          compradores, pero ya puedes ir armando tu menú. Te avisaremos por correo.
        </Text>
      ) : (
        <>
          <Text style={styles.text}>
            {vendor.motivoRechazo ? `Motivo: ${vendor.motivoRechazo}` : 'Revisa la información de tu negocio.'}
          </Text>
          <Text style={styles.text}>Corrige lo necesario y vuelve a enviarla.</Text>
          {error !== '' && <Text style={styles.error}>{error}</Text>}
          <Button label="Enviar de nuevo" onPress={reenviar} loading={enviando} style={{ marginTop: spacing.sm }} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: radius.lg, padding: spacing.md, marginTop: spacing.lg, borderWidth: 1 },
  pendiente: { backgroundColor: colors.warning + '1F', borderColor: colors.warning + '66' },
  rechazado: { backgroundColor: colors.danger + '12', borderColor: colors.danger + '55' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 4 },
  title: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary },
  text: { fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 18, marginTop: 2 },
  error: { color: colors.danger, fontSize: fontSize.xs, marginTop: spacing.sm, fontWeight: '600' },
});
