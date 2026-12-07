import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { colors, radius, spacing, fontSize, shadow } from '../theme/theme';
import Stars from './Stars';
import Button from './Button';
import * as ordersApi from '../api/orders';
import { Calificacion, Order } from '../types';

const DIAS_PARA_CALIFICAR = 14;
const TEXTOS = ['', 'Muy mal', 'Mal', 'Regular', 'Bien', '¡Excelente!'];

export function puedeCalificar(order: Order) {
  if (order.estado !== 'entregado') return false;
  const desde = order.entregadoEn ?? order.creadoEn;
  return Date.now() - desde < DIAS_PARA_CALIFICAR * 86400_000;
}

// Tarjeta para que el comprador califique su pedido entregado (o cambie su calificación).
export default function RateOrderCard({ order, onCalificado }: { order: Order; onCalificado: (c: Calificacion) => void }) {
  const actual = order.calificacion;
  const [editando, setEditando] = useState(!actual);
  const [estrellas, setEstrellas] = useState(actual?.estrellas ?? 0);
  const [comentario, setComentario] = useState(actual?.comentario ?? '');
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    if (!estrellas) return;
    setEnviando(true);
    try {
      const c = await ordersApi.calificarPedido(order.id, estrellas, comentario.trim() || undefined);
      onCalificado(c);
      setEditando(false);
    } catch (err: any) {
      Alert.alert('No se pudo enviar', err?.message ?? 'Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  if (actual && !editando) {
    return (
      <View style={[styles.card, shadow.card]}>
        <Text style={styles.title}>Tu calificación</Text>
        <View style={styles.row}>
          <Stars valor={actual.estrellas} size={22} />
          {puedeCalificar(order) && (
            <TouchableOpacity onPress={() => setEditando(true)}>
              <Text style={styles.link}>Cambiar</Text>
            </TouchableOpacity>
          )}
        </View>
        {actual.comentario ? <Text style={styles.comentario}>"{actual.comentario}"</Text> : null}
      </View>
    );
  }

  if (!puedeCalificar(order)) return null;

  return (
    <View style={[styles.card, shadow.card]}>
      <Text style={styles.title}>¿Qué tal estuvo tu pedido?</Text>
      <Text style={styles.subtitle}>Tu calificación ayuda a otros estudiantes a elegir.</Text>
      <View style={styles.center}>
        <Stars valor={estrellas} size={36} onCambiar={setEstrellas} />
        <Text style={styles.texto}>{TEXTOS[estrellas] || 'Toca una estrella'}</Text>
      </View>
      {estrellas > 0 && (
        <>
          <TextInput
            style={styles.input}
            placeholder="Cuéntanos más (opcional)"
            placeholderTextColor={colors.textMuted}
            value={comentario}
            onChangeText={setComentario}
            maxLength={300}
            multiline
          />
          <Button label="Enviar calificación" onPress={enviar} loading={enviando} style={{ marginTop: spacing.sm }} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginTop: spacing.md },
  title: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: fontSize.xs, color: colors.textSecondary, marginTop: 2 },
  center: { alignItems: 'center', marginTop: spacing.md },
  texto: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textSecondary, marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  link: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm },
  comentario: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: spacing.sm, fontStyle: 'italic' },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    minHeight: 70,
    marginTop: spacing.md,
    color: colors.textPrimary,
    fontSize: fontSize.sm,
    textAlignVertical: 'top',
  },
});
