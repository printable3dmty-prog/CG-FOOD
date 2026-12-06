import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radius, spacing, fontSize } from '../../theme/theme';
import Button from '../../components/Button';
import { useAuth, UNIVERSITY_EMAIL_DOMAIN } from '../../context/AuthContext';
import AcceptCheckbox from '../../components/AcceptCheckbox';
import TermsModal, { DocumentoLegal } from '../../components/TermsModal';

export default function LoginScreen() {
  const { requestCode, verifyCode, isLoading, error } = useAuth();
  const [step, setStep] = useState<'form' | 'code'>('form');
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [code, setCode] = useState('');
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [verDoc, setVerDoc] = useState<DocumentoLegal | null>(null);

  const handleRequestCode = async () => {
    const ok = await requestCode(nombre, correo);
    if (ok) setStep('code');
  };

  const handleVerifyCode = async () => {
    await verifyCode(correo, code);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoEmoji}>🍽️</Text>
          </View>
          <Text style={styles.title}>CG-FOOD</Text>
          <Text style={styles.subtitle}>Comida entre estudiantes, dentro del campus</Text>
        </View>

        {step === 'form' ? (
          <View style={styles.card}>
            <Text style={styles.label}>Nombre completo</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej. Ana Torres"
              placeholderTextColor={colors.textMuted}
              value={nombre}
              onChangeText={setNombre}
            />

            <Text style={styles.label}>Correo institucional</Text>
            <TextInput
              style={styles.input}
              placeholder={`tucorreo${UNIVERSITY_EMAIL_DOMAIN}`}
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={correo}
              onChangeText={setCorreo}
            />
            <Text style={styles.hint}>
              Solo se permite el acceso con correo institucional — así mantenemos el mercado dentro del campus.
              Te vamos a mandar un código de verificación a ese correo.
            </Text>

            <AcceptCheckbox
              checked={aceptaTerminos}
              onToggle={() => setAceptaTerminos((v) => !v)}
              label="Acepto los"
              linkLabel="términos y condiciones de uso"
              onPressLink={() => setVerDoc('terminos')}
              link2Label="aviso de privacidad"
              onPressLink2={() => setVerDoc('privacidad')}
            />

            {error && <Text style={styles.error}>{error}</Text>}

            <Button
              label="Enviarme un código"
              onPress={handleRequestCode}
              loading={isLoading}
              disabled={!aceptaTerminos}
              style={{ marginTop: spacing.md }}
            />
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.label}>Código de verificación</Text>
            <Text style={styles.hint}>Te lo mandamos a {correo}. Revisa tu bandeja de entrada (y spam, por si acaso).</Text>
            <TextInput
              style={[styles.input, styles.codeInput]}
              placeholder="000000"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              maxLength={6}
              value={code}
              onChangeText={setCode}
            />

            {error && <Text style={styles.error}>{error}</Text>}

            <Button
              label="Confirmar código"
              onPress={handleVerifyCode}
              loading={isLoading}
              disabled={code.length !== 6}
              style={{ marginTop: spacing.md }}
            />
            <TouchableOpacity style={styles.backLink} onPress={() => setStep('form')}>
              <Text style={styles.backLinkText}>Usar otro correo / pedir otro código</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={styles.footerNote}>
          Tu correo se usa únicamente para verificar tu pertenencia al campus.
        </Text>
      </ScrollView>
      <TermsModal visible={verDoc !== null} documento={verDoc ?? 'terminos'} onClose={() => setVerDoc(null)} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
  },
  brand: { alignItems: 'center', marginBottom: spacing.xl },
  logoCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.primary + '1A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  logoEmoji: { fontSize: 40 },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.secondary, letterSpacing: 0.5 },
  subtitle: { fontSize: fontSize.sm, color: colors.textSecondary, marginTop: 4, textAlign: 'center' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  label: { fontSize: fontSize.sm, fontWeight: '700', color: colors.textPrimary, marginBottom: 6, marginTop: spacing.sm },
  input: {
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  codeInput: {
    fontSize: fontSize.xl,
    fontWeight: '800',
    letterSpacing: 8,
    textAlign: 'center',
  },
  hint: { fontSize: 12, color: colors.textMuted, marginTop: 6 },
  error: { color: colors.danger, fontSize: fontSize.xs, marginTop: spacing.md, fontWeight: '600' },
  backLink: { marginTop: spacing.lg, alignItems: 'center' },
  backLinkText: { color: colors.primary, fontSize: fontSize.xs, fontWeight: '700' },
  footerNote: {
    fontSize: 11,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
});
