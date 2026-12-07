import React, { useEffect, useState } from 'react';
import { AppState, Linking, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing, fontSize, shadow } from '../theme/theme';
import { aplicarActualizacion, apkNuevoRequerido, buscarActualizacion } from '../lib/actualizaciones';
import Button from './Button';

// Al abrir la app (y al volver a ella): si hay una actualización, la descarga y muestra
// "Actualización lista"; si el APK ya es muy viejo, pide descargar el nuevo.
export default function UpdateNotices() {
  const insets = useSafeAreaInsets();
  const [lista, setLista] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  const [apk, setApk] = useState<{ apkUrl: string | null; versionMinima: string } | null>(null);

  useEffect(() => {
    let ultimaRevision = 0;
    const revisar = () => {
      if (Date.now() - ultimaRevision < 5 * 60_000) return; // como mucho cada 5 minutos
      ultimaRevision = Date.now();
      apkNuevoRequerido().then(setApk);
      buscarActualizacion().then((r) => r === 'descargada' && setLista(true));
    };
    revisar();
    const sub = AppState.addEventListener('change', (estado) => estado === 'active' && revisar());
    return () => sub.remove();
  }, []);

  return (
    <>
      {lista && !apk && (
        <View style={[styles.banner, shadow.floating, { bottom: insets.bottom + 80 }]}>
          <Ionicons name="sparkles-outline" size={20} color={colors.primary} />
          <Text style={styles.bannerText}>Hay una actualización lista</Text>
          <TouchableOpacity
            onPress={() => {
              setAplicando(true);
              aplicarActualizacion().catch(() => setAplicando(false));
            }}
            disabled={aplicando}
            accessibilityRole="button"
          >
            <Text style={styles.bannerBtn}>{aplicando ? 'Aplicando…' : 'Actualizar'}</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setLista(false)} accessibilityLabel="Más tarde" hitSlop={10}>
            <Ionicons name="close" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={!!apk} transparent animationType="fade">
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <Ionicons name="download-outline" size={36} color={colors.primary} />
            <Text style={styles.modalTitle}>Descarga la nueva versión</Text>
            <Text style={styles.modalText}>
              Esta versión de CG-FOOD ya no recibe actualizaciones. Instala la versión {apk?.versionMinima} para seguir usando
              todas las funciones; tus datos y tu sesión se conservan.
            </Text>
            {apk?.apkUrl ? (
              <Button label="Descargar" onPress={() => Linking.openURL(apk.apkUrl!).catch(() => {})} style={{ alignSelf: 'stretch', marginTop: spacing.md }} />
            ) : (
              <Text style={styles.modalText}>Pide el enlace de descarga a CG-FOOD.</Text>
            )}
            <Button label="Ahora no" variant="ghost" onPress={() => setApk(null)} style={{ alignSelf: 'stretch' }} />
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  bannerText: { flex: 1, fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary },
  bannerBtn: { fontSize: fontSize.sm, fontWeight: '800', color: colors.primary },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  modal: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, alignItems: 'center', width: '100%', maxWidth: 380 },
  modalTitle: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary, marginTop: spacing.sm, textAlign: 'center' },
  modalText: { fontSize: fontSize.sm, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm, lineHeight: 20 },
});
