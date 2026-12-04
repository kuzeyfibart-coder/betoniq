import { colors, fonts, fontSize, radius, semantic, spacing } from '@betoniq/shared';
import { createContext, useContext, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

/**
 * Full-height screen with safe areas, keyboard handling and scrolling.
 * `hero` renders edge-to-edge above the padded content (under the status bar).
 */
export function Screen({
  children,
  dark = false,
  center = false,
  hero,
  backdrop,
  header,
  underHeader = false,
}: {
  children: ReactNode;
  dark?: boolean;
  center?: boolean;
  /** The navigation header above already covers the status bar (stack screens): no extra top space. */
  underHeader?: boolean;
  hero?: ReactNode;
  /** Full-bleed photo behind the whole screen (sign-in screens); content sits on it. */
  backdrop?: ImageSourcePropType;
  /** Content at the top of a backdrop screen (brand). */
  header?: ReactNode;
}) {
  if (backdrop) {
    return (
      <View style={[styles.screen, styles.screenDark]}>
        <ImageBackground source={backdrop} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
        <LinearGradient colors={['rgba(8,18,29,0.60)', 'rgba(8,18,29,0.12)', 'rgba(8,18,29,0.72)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView contentContainerStyle={styles.scrollBackdrop} keyboardShouldPersistTaps="handled">
              <View>{header}</View>
              <View style={styles.backdropBody}>{children}</View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    );
  }
  return (
    <SafeAreaView style={[styles.screen, dark && styles.screenDark]} edges={hero || underHeader ? ['bottom'] : ['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={hero ? styles.scrollHero : [styles.scroll, center && styles.scrollCenter]}
          keyboardShouldPersistTaps="handled"
        >
          {hero}
          {hero ? <View style={[styles.heroBody, center && styles.scrollCenter]}>{children}</View> : children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const HERO_FADE = ['rgba(8,18,29,0.10)', 'rgba(8,18,29,0.55)', '#0D1B2A'] as const;

/** Edge-to-edge concrete photo with a navy fade; children sit at the bottom. */
export function PhotoHero({
  source,
  height = 260,
  children,
  fadeTo = '#0D1B2A',
}: {
  source: ImageSourcePropType;
  height?: number;
  children?: ReactNode;
  /** Colour the photo fades into (match the screen background). */
  fadeTo?: string;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ImageBackground
      source={source}
      resizeMode="cover"
      style={[styles.hero, { height: height + insets.top, paddingTop: insets.top }]}
      accessibilityIgnoresInvertColors
    >
      <LinearGradient colors={[HERO_FADE[0], HERO_FADE[1], fadeTo]} style={StyleSheet.absoluteFill} />
      <View style={styles.heroContent}>{children}</View>
      <StrengthCurve />
    </ImageBackground>
  );
}

/**
 * The strength curve (dayanım eğrisi): concrete strength gain from day 0 to 28,
 * drawn along the bottom of photo bands. Dots mark 7 and 28 days.
 */
export function StrengthCurve() {
  return (
    <View pointerEvents="none" style={styles.curve} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 1000 48" preserveAspectRatio="none">
        <Defs>
          <SvgGradient id="strengthFill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#21C4C4" stopOpacity="0.25" />
            <Stop offset="1" stopColor="#21C4C4" stopOpacity="0" />
          </SvgGradient>
        </Defs>
        <Path d="M0 46 C70 44 130 24 250 16.6 S560 7 1000 4.5 V48 H0 Z" fill="url(#strengthFill)" />
        <Path d="M0 46 C70 44 130 24 250 16.6 S560 7 1000 4.5" fill="none" stroke="#C8F04A" strokeWidth={3} strokeLinecap="round" />
      </Svg>
      <View style={[styles.curveDot, { left: '25%', top: 16.6 * (CURVE_H / 48) - 4 }]} />
      <View style={[styles.curveDot, { left: '97%', top: 4.5 * (CURVE_H / 48) - 4 }]} />
    </View>
  );
}

const CURVE_H = 36;

/** Rounded photo band for in-app screens: title, subtitle, real figures, strength curve. */
export function PhotoBand({
  source,
  title,
  subtitle,
  stats,
  badges,
}: {
  source: ImageSourcePropType;
  title: string;
  subtitle?: string;
  stats?: { label: string; value: string | number; suffix?: string }[];
  /** Short pills under the title (e.g. role and company), no labels. */
  badges?: string[];
}) {
  return (
    <ImageBackground source={source} resizeMode="cover" style={styles.band} imageStyle={styles.bandImage} accessibilityIgnoresInvertColors>
      <LinearGradient
        colors={['rgba(8,18,29,0.96)', 'rgba(8,18,29,0.78)', 'rgba(8,18,29,0.35)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={[StyleSheet.absoluteFill, styles.bandImage]}
      />
      <Text style={styles.bandTitle}>{title}</Text>
      {subtitle ? <Text style={styles.bandSubtitle}>{subtitle}</Text> : null}
      {badges && badges.length > 0 ? (
        <View style={styles.bandBadges}>
          {badges.map((b, i) => (
            <View key={b} style={[styles.bandBadge, i === 0 && styles.bandBadgePrimary]}>
              <Text style={[styles.bandBadgeText, i === 0 && styles.bandBadgeTextPrimary]}>{b}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {stats && stats.length > 0 ? (
        <View style={styles.bandStats}>
          {stats.map((st) => (
            <View key={st.label}>
              <Text style={styles.bandStatLabel}>{st.label}</Text>
              <Text style={styles.bandStatValue}>
                {st.value}
                {st.suffix ? <Text style={styles.bandStatSuffix}>{` ${st.suffix}`}</Text> : null}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <StrengthCurve />
    </ImageBackground>
  );
}

/** Photo card for the dashboard module list. */
export function PhotoTile({
  source,
  title,
  text,
  tag,
  icon,
}: {
  source: ImageSourcePropType;
  title: string;
  text: string;
  tag?: string;
  icon?: ReactNode;
}) {
  return (
    <ImageBackground source={source} resizeMode="cover" style={styles.tile} imageStyle={styles.tileImage} accessibilityIgnoresInvertColors>
      <LinearGradient colors={['rgba(8,18,29,0.05)', 'rgba(8,18,29,0.75)', 'rgba(8,18,29,0.97)']} style={[StyleSheet.absoluteFill, styles.tileImage]} />
      {icon ? <View style={styles.tileIcon}>{icon}</View> : null}
      {tag ? (
        <View style={styles.tileTag}>
          <Text style={styles.tileTagText}>{tag}</Text>
        </View>
      ) : null}
      <View style={styles.tileBody}>
        <Text style={styles.tileTitle}>{title}</Text>
        <Text style={styles.tileText}>{text}</Text>
      </View>
    </ImageBackground>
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

const GlassContext = createContext(false);

/** glass: translucent white card for sign-in screens, so the photo stays visible (as on the web). */
export function Card({ children, style, glass = false }: { children: ReactNode; style?: ViewStyle; glass?: boolean }) {
  if (!glass) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <View style={[styles.glass, style]}>
      <LinearGradient colors={['rgba(255,255,255,0.42)', 'rgba(255,255,255,0.72)']} style={StyleSheet.absoluteFill} />
      <GlassContext.Provider value>{children}</GlassContext.Provider>
    </View>
  );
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
  const glass = useContext(GlassContext);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.concrete400}
        accessibilityLabel={label}
        style={[styles.input, glass && styles.inputGlass, error ? styles.inputError : null, style]}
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
  scrollHero: { flexGrow: 1 },
  scrollBackdrop: { flexGrow: 1, justifyContent: 'space-between', padding: spacing.xl, gap: spacing.xl },
  backdropBody: { gap: spacing.lg },
  glass: {
    overflow: 'hidden',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    padding: spacing.lg,
    gap: spacing.md,
  },
  inputGlass: { backgroundColor: 'rgba(255,255,255,0.7)', borderColor: 'rgba(255,255,255,0.9)' },
  heroBody: { flexGrow: 1, padding: spacing.xl, paddingTop: spacing.md, gap: spacing.lg },

  hero: { width: '100%', justifyContent: 'flex-end', overflow: 'hidden' },
  heroContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md + 28 },

  curve: { position: 'absolute', left: 0, right: 0, bottom: 0, height: CURVE_H },
  curveDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    marginLeft: -4,
    borderRadius: 4,
    backgroundColor: colors.lime400,
    borderWidth: 2,
    borderColor: 'rgba(200,240,74,0.35)',
  },
  band: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.graphite900, padding: spacing.xl, paddingBottom: spacing.xl + CURVE_H, gap: spacing.xs },
  bandImage: { borderRadius: radius.lg },
  bandTitle: { color: colors.white, fontSize: fontSize.xl, fontFamily: fonts.display },
  bandSubtitle: { color: colors.concrete200, fontSize: fontSize.sm, fontFamily: fonts.body, lineHeight: 20 },
  bandStats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xl, marginTop: spacing.md },
  bandStatLabel: { color: colors.concrete300, fontSize: fontSize.xs, fontFamily: fonts.body },
  bandStatValue: { color: colors.white, fontSize: fontSize.xl, fontFamily: fonts.display },
  bandStatSuffix: { color: colors.concrete300, fontSize: fontSize.sm, fontFamily: fonts.bodyMedium },
  tile: { minHeight: 190, borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: colors.graphite900 },
  tileImage: { borderRadius: radius.lg },
  tileIcon: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8,18,29,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  bandBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  bandBadge: {
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  bandBadgePrimary: { backgroundColor: colors.amber500, borderColor: colors.amber500 },
  bandBadgeText: { color: colors.white, fontSize: fontSize.sm, fontFamily: fonts.bodyMedium },
  bandBadgeTextPrimary: { color: colors.graphite950, fontFamily: fonts.bodySemibold },
  tileTag: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    backgroundColor: 'rgba(8,18,29,0.75)',
    borderRadius: 999,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
  },
  tileTagText: { color: colors.amber400, fontSize: fontSize.xs, fontFamily: fonts.bodySemibold },
  tileBody: { padding: spacing.lg, gap: 4 },
  tileTitle: { color: colors.white, fontSize: fontSize.lg, fontFamily: fonts.display },
  tileText: { color: colors.concrete200, fontSize: fontSize.sm, fontFamily: fonts.body, lineHeight: 20 },

  brand: { gap: spacing.xs, marginBottom: spacing.lg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  brandMark: { width: 44, height: 44, borderRadius: 11 },
  brandText: { fontSize: fontSize.xxl, fontFamily: fonts.display, color: colors.white, letterSpacing: -0.3 },
  brandAccent: { color: colors.amber500 },
  brandSubtitle: { color: colors.amber400, fontSize: fontSize.md, fontFamily: fonts.bodyMedium },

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
