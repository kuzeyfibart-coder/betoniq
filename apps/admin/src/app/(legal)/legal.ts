/**
 * Single place for the identity/contact details shown on the legal pages.
 * TODO(owner): texts must be reviewed by a lawyer before publishing.
 */
export const LEGAL = {
  /** Veri sorumlusu (KVKK) / data controller - the person offering the service. */
  controller: 'Tolga Yıldırım',
  contactEmail: 'destek@kuzeyfibart.com',
  website: 'https://betoniq.kuzeyfibart.com',
  /** Must match TERMS_VERSION in @betoniq/shared when texts change. */
  updatedAt: { tr: '28 Kasım 2026', en: 'November 28, 2026' },
  /** Supabase project region (where the database is hosted). */
  hostingRegion: { tr: 'Avrupa Birliği (Almanya, Frankfurt)', en: 'the European Union (Frankfurt, Germany)' },
} as const;
