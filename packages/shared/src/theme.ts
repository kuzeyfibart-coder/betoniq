/**
 * BetonIQ design tokens - industrial design language:
 * graphite / concrete greys with a safety-amber accent.
 * Shared by the Android app (StyleSheet) and the web dashboard (CSS variables).
 */
export const colors = {
  graphite950: '#0B0F14',
  graphite900: '#111827',
  graphite800: '#1F2937',
  graphite700: '#374151',
  graphite600: '#4B5563',
  concrete500: '#6B7280',
  concrete400: '#9CA3AF',
  concrete300: '#D1D5DB',
  concrete200: '#E5E7EB',
  concrete100: '#F3F4F6',
  concrete50: '#F9FAFB',
  white: '#FFFFFF',

  amber600: '#D97706',
  amber500: '#F59E0B',
  amber400: '#FBBF24',
  amber100: '#FEF3C7',

  success600: '#059669',
  success100: '#D1FAE5',
  danger600: '#DC2626',
  danger100: '#FEE2E2',
  info600: '#2563EB',
  info100: '#DBEAFE',
} as const;

export const semantic = {
  background: colors.concrete100,
  surface: colors.white,
  surfaceAlt: colors.concrete50,
  border: colors.concrete200,
  text: colors.graphite900,
  textMuted: colors.concrete500,
  primary: colors.amber500,
  primaryPressed: colors.amber600,
  onPrimary: colors.graphite950,
  chrome: colors.graphite900,
  onChrome: colors.concrete100,
  danger: colors.danger600,
  success: colors.success600,
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 4, md: 6, lg: 10 } as const;
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;
