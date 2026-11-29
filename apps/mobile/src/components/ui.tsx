import { colors, fonts, fontSize, radius, semantic, spacing } from '@betoniq/shared';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Full-height screen with safe areas, keyboard handling and scrolling. */
export function Screen({ children, dark = false, center = false }: { children: ReactNode; dark?: boolean; center?: boolean }) {
  return (
    <SafeAreaView style={[styles.screen, dark && styles.screenDark]} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[styles.scroll, center && styles.scrollCenter]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const brandIcon = require('../../assets/images/icon.png') as number;

/** Logo: app icon (cylinder specimen + strength line) and the BetonIQ word mark. */
export function Brand({ subtitle }: { subtitle?: string }) {
  return (
    <View style={styles.brand}>
      <View style={styles.brandRow}>
        <Image source={brandIcon} style={styles.brandMark} accessibilityIgnoresInvertColors />
        <Text style={styles.brandText}>
          Beton<Text style={styles.brandAccent}>IQ</Text>
        </Text>
      </View>
      {subtitle ? <Text style={styles.brandSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
};

export function Button({ label, onPress, variant = 'primary', loading = false, disabled = false, accessibilityHint }: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        styles[`button_${variant}`],
        pressed && styles[`button_${variant}_pressed`],
        isDisabled && styles.buttonDisabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? semantic.onPrimary : semantic.text} />
      ) : (
        <Text style={[styles.buttonText, styles[`buttonText_${variant}`]]}>{label}</Text>
      )}
    </Pressable>
  );
}

type FieldProps = TextInputProps & { label: string; error?: string | undefined };

export function TextField({ label, error, style, ...props }: FieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.concrete400}
        accessibilityLabel={label}
        style={[styles.input, error ? styles.inputError : null, style]}
        {...props}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function Notice({ tone, children }: { tone: 'error' | 'success' | 'info'; children: ReactNode }) {
  return (
    <View accessibilityRole="alert" style={[styles.notice, styles[`notice_${tone}`]]}>
      <Text style={[styles.noticeText, styles[`noticeText_${tone}`]]}>{children}</Text>
    </View>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{children}</Text>
    </View>
  );
}

export function LoadingView({ label }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator size="large" color={colors.amber500} />
      {label ? <Text style={styles.muted}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: semantic.background },
  screenDark: { backgroundColor: semantic.chrome },
  scroll: { flexGrow: 1, padding: spacing.xl, gap: spacing.lg },
  scrollCenter: { justifyContent: 'center' },

  brand: { gap: spacing.xs, marginBottom: spacing.lg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  brandMark: { width: 44, height: 44, borderRadius: 11 },
  brandText: { fontSize: fontSize.xxl, fontFamily: fonts.display, color: colors.white, letterSpacing: -0.3 },
  brandAccent: { color: colors.amber500 },
  brandSubtitle: { color: colors.concrete400, fontSize: fontSize.sm, fontFamily: fonts.bodyMedium, letterSpacing: 1, textTransform: 'uppercase' },

  card: {
    backgroundColor: semantic.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: semantic.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: { fontSize: fontSize.xl, fontFamily: fonts.display, color: semantic.text },
  muted: { fontSize: fontSize.sm, fontFamily: fonts.body, color: semantic.textMuted, lineHeight: 20 },

  button: {
    minHeight: 48,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button_primary: { backgroundColor: semantic.primary },
  button_primary_pressed: { backgroundColor: semantic.primaryPressed },
  button_secondary: { backgroundColor: semantic.surface, borderWidth: 1, borderColor: colors.concrete300 },
  button_secondary_pressed: { backgroundColor: colors.concrete100 },
  button_ghost: { backgroundColor: 'transparent' },
  button_ghost_pressed: { backgroundColor: colors.concrete200 },
  button_danger: { backgroundColor: semantic.surface, borderWidth: 1, borderColor: colors.danger600 },
  button_danger_pressed: { backgroundColor: colors.danger100 },
  buttonDisabled: { opacity: 0.55 },
  buttonText: { fontSize: fontSize.md, fontFamily: fonts.bodySemibold },
  buttonText_primary: { color: semantic.onPrimary },
  buttonText_secondary: { color: semantic.text },
  buttonText_ghost: { color: colors.amber600 },
  buttonText_danger: { color: colors.danger600 },

  field: { gap: spacing.xs },
  label: { fontSize: fontSize.sm, fontFamily: fonts.bodySemibold, color: semantic.text },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.concrete300,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.md,
    fontFamily: fonts.body,
    color: semantic.text,
    backgroundColor: semantic.surface,
  },
  inputError: { borderColor: colors.danger600 },
  fieldError: { fontSize: fontSize.xs, color: colors.danger600 },

  notice: { borderRadius: radius.md, padding: spacing.md, borderWidth: 1 },
  notice_error: { backgroundColor: colors.danger100, borderColor: '#F3B5B5' },
  notice_success: { backgroundColor: colors.success100, borderColor: '#A9DEC2' },
  notice_info: { backgroundColor: colors.amber100, borderColor: '#A6E3E6' },
  noticeText: { fontSize: fontSize.sm, fontFamily: fonts.body, lineHeight: 20 },
  noticeText_error: { color: '#8F2020' },
  noticeText_success: { color: '#0F6B3F' },
  noticeText_info: { color: colors.cyan600 },

  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.amber100,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeText: { fontSize: fontSize.xs, fontFamily: fonts.bodySemibold, color: colors.amber600 },

  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, backgroundColor: semantic.background },
});
