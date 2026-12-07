import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useHeaderHeight } from '@react-navigation/elements';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, fontSize } from '../../theme/theme';
import * as ordersApi from '../../api/orders';
import { MensajeChat } from '../../types';

const INTERVALO_MS = 3000;
const MAX_TEXTO = 500;

// Chat de un pedido entre comprador y vendedor. Se actualiza solo cada pocos segundos;
// cuando la otra persona escribe y la app está cerrada, llega una notificación.
export default function ChatScreen() {
  const { orderId } = useRoute<any>().params as { orderId: string };
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const alturaHeader = useHeaderHeight();
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [chat, setChat] = useState<ordersApi.ChatInfo | null>(null);
  const [texto, setTexto] = useState('');
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const ultimo = useRef(0);

  const agregar = useCallback((nuevos: MensajeChat[]) => {
    if (nuevos.length === 0) return;
    setMensajes((prev) => {
      const ids = new Set(prev.map((m) => m.id));
      const juntos = [...prev, ...nuevos.filter((m) => !ids.has(m.id))].sort((a, b) => a.creadoEn - b.creadoEn);
      ultimo.current = juntos[juntos.length - 1]?.creadoEn ?? ultimo.current;
      return juntos;
    });
  }, []);

  useEffect(() => {
    let cancelado = false;
    const cargar = async () => {
      try {
        const r = await ordersApi.listMensajes(orderId, ultimo.current || undefined);
        if (cancelado) return;
        setChat(r.chat);
        agregar(r.mensajes);
        setError('');
      } catch (err: any) {
        if (!cancelado && !ultimo.current) setError(err?.message ?? 'No se pudo cargar el chat.');
      } finally {
        if (!cancelado) setCargando(false);
      }
    };
    cargar();
    const t = setInterval(cargar, INTERVALO_MS);
    return () => {
      cancelado = true;
      clearInterval(t);
    };
  }, [orderId, agregar]);

  useEffect(() => {
    if (chat?.con) navigation.setOptions({ title: chat.con });
  }, [chat?.con, navigation]);

  const enviar = async () => {
    const limpio = texto.trim();
    if (!limpio || enviando) return;
    setEnviando(true);
    try {
      const m = await ordersApi.enviarMensaje(orderId, limpio);
      setTexto('');
      agregar([m]);
      setError('');
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo enviar. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  };

  if (cargando) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const abierto = chat?.abierto ?? false;
  const invertidos = [...mensajes].reverse();

  return (
    <KeyboardAvoidingView
      style={styles.container}
      // Android con pantalla de borde a borde no se encoge sola al abrir el teclado.
      behavior="padding"
      keyboardVerticalOffset={alturaHeader}
    >
      <FlatList
        data={invertidos}
        inverted
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: spacing.md, flexGrow: 1 }}
        ListEmptyComponent={
          <View style={[styles.vacio, { transform: [{ scaleY: -1 }] }]}>
            <Ionicons name="chatbubbles-outline" size={40} color={colors.textMuted} />
            <Text style={styles.vacioText}>
              Escribe aquí para ponerse de acuerdo: dónde están, si falta algo o cualquier duda del pedido.
            </Text>
          </View>
        }
        renderItem={({ item, index }) => {
          const siguiente = invertidos[index - 1]; // el mensaje de abajo
          const mismoAutor = siguiente && siguiente.mio === item.mio;
          return (
            <View style={[styles.burbujaFila, item.mio ? styles.filaMia : styles.filaOtra, mismoAutor && { marginBottom: 2 }]}>
              <View style={[styles.burbuja, item.mio ? styles.mia : styles.otra]}>
                <Text style={[styles.texto, item.mio && { color: colors.white }]}>{item.texto}</Text>
                <Text style={[styles.hora, item.mio && { color: colors.white, opacity: 0.8 }]}>
                  {new Date(item.creadoEn).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}
                </Text>
              </View>
            </View>
          );
        }}
      />

      {error !== '' && <Text style={styles.error}>{error}</Text>}

      {abierto ? (
        <View style={[styles.barra, { paddingBottom: spacing.sm + insets.bottom }]}>
          <TextInput
            style={styles.input}
            placeholder="Escribe un mensaje"
            placeholderTextColor={colors.textMuted}
            value={texto}
            onChangeText={setTexto}
            maxLength={MAX_TEXTO}
            multiline
          />
          <TouchableOpacity
            style={[styles.enviar, (!texto.trim() || enviando) && { opacity: 0.4 }]}
            onPress={enviar}
            disabled={!texto.trim() || enviando}
            accessibilityLabel="Enviar mensaje"
          >
            {enviando ? <ActivityIndicator color={colors.white} size="small" /> : <Ionicons name="send" size={18} color={colors.white} />}
          </TouchableOpacity>
        </View>
      ) : (
        <View style={[styles.cerrado, { paddingBottom: spacing.md + insets.bottom }]}>
          <Text style={styles.cerradoText}>
            {chat?.disponible === false
              ? 'El chat se abre cuando se confirme tu pago.'
              : 'Este chat se cerró (pasaron 24 horas desde que terminó el pedido).'}
          </Text>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  vacio: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.sm },
  vacioText: { textAlign: 'center', color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  burbujaFila: { flexDirection: 'row', marginBottom: spacing.sm },
  filaMia: { justifyContent: 'flex-end' },
  filaOtra: { justifyContent: 'flex-start' },
  burbuja: { maxWidth: '80%', borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: 8 },
  mia: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  otra: { backgroundColor: colors.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: colors.border },
  texto: { fontSize: fontSize.sm, color: colors.textPrimary, lineHeight: 20 },
  hora: { fontSize: 10, color: colors.textMuted, marginTop: 2, alignSelf: 'flex-end' },
  error: { color: colors.danger, fontSize: fontSize.xs, textAlign: 'center', paddingHorizontal: spacing.md, paddingBottom: 4 },
  barra: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    maxHeight: 110,
    minHeight: 42,
    backgroundColor: colors.background,
    borderRadius: 21,
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
  },
  enviar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  cerrado: { padding: spacing.md, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border },
  cerradoText: { textAlign: 'center', color: colors.textSecondary, fontSize: fontSize.xs },
});
