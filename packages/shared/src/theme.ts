/**
 * BetonIQ design tokens - Yön C "Mühendislik Zekâsı":
 * gece mavisi (navy) chrome, camgöbeği (cyan) interaction, limon (lime) for
 * highlighted data, buz (ice) surfaces. Shared by the Android app
 * (StyleSheet) and the web dashboard (CSS variables in globals.css).
 * Legacy key names (graphite / concrete / amber) are kept so existing
 * screens re-skin automatically; prefer navy / ice / cyan / lime in new code.
 */
export const colors = {
  graphite950: '#08121D',
  graphite900: '#0D1B2A',
  graphite800: '#13263A',
  graphite700: '#1B3A5C',
  graphite600: '#28507A',
  concrete500: '#5F7487',
  concrete400: '#8AA0B4',
  concrete300: '#C4D2DD',
  concrete200: '#DBE5EC',
  concrete100: '#EEF4F8',
  concrete50: '#F5F9FB',
  white: '#FFFFFF',

  // interaction (legacy name "amber"): 600 is AA-contrast text on white
  amber600: '#0F7C80',
  amber500: '#21C4C4',
  amber400: '#3FD2D2',
  amber100: '#E1F4F6',

  // aliases for new code
  navy900: '#0D1B2A',
  navy700: '#1B3A5C',
  cyan500: '#21C4C4',
  cyan600: '#0F7C80',
  lime400: '#C8F04A',

  success600: '#17834F',
  success100: '#E3F6EC',
  danger600: '#C22F2F',
  danger100: '#FDE7E7',
  info600: '#28507A',
  info100: '#E1EBF5',
} as const;

/** Font families loaded in the mobile app (expo-google-fonts). Web uses next/font. */
export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
} as const;

/**
 * Mobile app palette: dark navy surfaces, ice text, cyan interaction, lime highlights.
 * (The web dashboard keeps its own light CSS variables.)
 */
export const semantic = {
  background: '#0A1622',
  surface: '#102238',
  surfaceAlt: '#16304B',
  surfacePressed: '#1B3A5C',
  border: '#24425F',
  text: '#F1F7FA',
  textSoft: '#C4D6E3',
  textMuted: '#93AABD',
  link: colors.amber400,
  accentSoft: '#0F3A47',
  primary: colors.amber500,
  primaryPressed: colors.amber400,
  onPrimary: colors.graphite950,
  chrome: colors.graphite900,
  onChrome: colors.concrete100,
  highlight: colors.lime400,
  danger: '#F87171',
  success: '#4ADE80',
  warning: '#FBBF24',
  dangerSoft: '#3A1A22',
  successSoft: '#12352A',
  warningSoft: '#3A2E12',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 4, md: 6, lg: 10 } as const;
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;
