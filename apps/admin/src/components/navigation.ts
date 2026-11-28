import type { IconName } from './icons';

export type NavItem = {
  label: string;
  href: string;
  icon: IconName;
  /** Not built yet in Milestone 01 - rendered disabled with a "Yakında" badge */
  soon?: boolean;
};

export type NavSection = { title: string; items: NavItem[] };

export const NAVIGATION: NavSection[] = [
  {
    title: 'Genel',
    items: [{ label: 'Panel', href: '/dashboard', icon: 'dashboard' }],
  },
  {
    title: 'Kalite Kontrol',
    items: [
      { label: 'Numuneler', href: '/dashboard/samples', icon: 'sample', soon: true },
      { label: 'Laboratuvar', href: '/dashboard/laboratory', icon: 'lab', soon: true },
      { label: 'Agrega', href: '/dashboard/aggregate', icon: 'aggregate', soon: true },
      { label: 'Saha Kontrol', href: '/dashboard/field', icon: 'field', soon: true },
      { label: 'Uygunsuzluk (DÖF)', href: '/dashboard/quality', icon: 'quality', soon: true },
    ],
  },
  {
    title: 'Kayıt & Rapor',
    items: [
      { label: 'Raporlar', href: '/dashboard/reports', icon: 'report', soon: true },
      { label: 'EBİS Takibi', href: '/dashboard/ebis', icon: 'ebis', soon: true },
    ],
  },
  {
    title: 'Yönetim',
    items: [
      { label: 'Ekip', href: '/dashboard/team', icon: 'team' },
      { label: 'Tesisler', href: '/dashboard/plants', icon: 'plant' },
      { label: 'Şirket Ayarları', href: '/dashboard/settings', icon: 'settings' },
      { label: 'Abonelik', href: '/dashboard/subscription', icon: 'card' },
      { label: 'Profilim', href: '/dashboard/profile', icon: 'user' },
    ],
  },
];
