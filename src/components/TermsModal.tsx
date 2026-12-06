import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, fontSize } from '../theme/theme';
import { TERMS_SECTIONS, TERMS_VERSION } from '../legal/terms';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function TermsModal({ visible, onClose }: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Términos y condiciones</Text>
          <TouchableOpacity onPress={onClose} accessibilityLabel="Cerrar" hitSlop={12}>
            <Ionicons name="close" size={26} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.version}>Versión {TERMS_VERSION}</Text>
          {TERMS_SECTIONS.map((s) => (
            <View key={s.titulo} style={styles.section}>
              <Text style={styles.sectionTitle}>{s.titulo}</Text>
              <Text style={styles.sectionText}>{s.texto}</Text>
            </View>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: { fontSize: fontSize.lg, fontWeight: '800', color: colors.textPrimary },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  version: { fontSize: fontSize.xs, color: colors.textMuted, marginBottom: spacing.md },
  section: { marginBottom: spacing.lg },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '800', color: colors.textPrimary, marginBottom: 6 },
  sectionText: { fontSize: fontSize.sm, color: colors.textSecondary, lineHeight: 21 },
});
