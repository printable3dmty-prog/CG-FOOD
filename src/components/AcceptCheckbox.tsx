import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, fontSize } from '../theme/theme';

interface Props {
  checked: boolean;
  onToggle: () => void;
  label: string;
  linkLabel?: string;
  onPressLink?: () => void;
  // Segundo enlace opcional: "... y el aviso de privacidad".
  link2Label?: string;
  onPressLink2?: () => void;
}

// Casilla de aceptación: el texto marca/desmarca; el enlace (opcional) abre el documento.
export default function AcceptCheckbox({ checked, onToggle, label, linkLabel, onPressLink, link2Label, onPressLink2 }: Props) {
  return (
    <View style={styles.row}>
      <TouchableOpacity
        onPress={onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        hitSlop={8}
      >
        <Ionicons
          name={checked ? 'checkbox' : 'square-outline'}
          size={22}
          color={checked ? colors.primary : colors.textMuted}
        />
      </TouchableOpacity>
      <Text style={styles.label} onPress={onToggle}>
        {label}
        {linkLabel && onPressLink ? (
          <Text style={styles.link} onPress={onPressLink}>
            {' '}
            {linkLabel}
          </Text>
        ) : null}
        {link2Label && onPressLink2 ? (
          <>
            {' y el'}
            <Text style={styles.link} onPress={onPressLink2}>
              {' '}
              {link2Label}
            </Text>
          </>
        ) : null}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.md },
  label: { flex: 1, fontSize: fontSize.xs, color: colors.textSecondary, lineHeight: 18 },
  link: { color: colors.primary, fontWeight: '700', textDecorationLine: 'underline' },
});
