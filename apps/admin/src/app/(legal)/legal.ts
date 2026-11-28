/**
 * Single place for the identity/contact details shown on the legal pages.
 * TODO(owner): fill in before publishing; texts must be reviewed by a lawyer.
 */
export const LEGAL = {
  /** Veri sorumlusu (KVKK) - the person/entity offering the service. */
  controller: '[Veri sorumlusunun adı soyadı]',
  contactEmail: 'destek@kuzeyfibart.com',
  website: 'https://betoniq.kuzeyfibart.com',
  /** Must match TERMS_VERSION in @betoniq/shared when texts change. */
  updatedAt: '28 Kasım 2026',
  /** Supabase project region (where the database is hosted). */
  hostingRegion: 'Avrupa Birliği (Almanya, Frankfurt)',
} as const;
