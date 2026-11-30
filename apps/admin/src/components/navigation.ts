import type { MessageKey } from '@betoniq/shared';

import type { IconName } from './icons';

export type NavItem = {
  /** Translation key */
  label: MessageKey;
  href: string;
  icon: IconName;
  /** Not built yet in Milestone 01 - rendered disabled with a "Yakında" badge */
  soon?: boolean;
};

export type NavSection = { title: MessageKey; items: NavItem[] };

export const NAVIGATION: NavSection[] = [
  {
    title: 'nav.general',
    items: [{ label: 'nav.dashboard', href: '/dashboard', icon: 'dashboard' }],
  },
  {
    title: 'nav.qualityControl',
    items: [
      { label: 'nav.samples', href: '/dashboard/samples', icon: 'sample', soon: true },
      { label: 'nav.laboratory', href: '/dashboard/laboratory', icon: 'lab', soon: true },
      { label: 'nav.aggregate', href: '/dashboard/aggregate', icon: 'aggregate', soon: true },
      { label: 'nav.field', href: '/dashboard/field', icon: 'field', soon: true },
      { label: 'nav.quality', href: '/dashboard/quality', icon: 'quality', soon: true },
    ],
  },
  {
    title: 'nav.recordsReports',
    items: [
      { label: 'nav.reports', href: '/dashboard/reports', icon: 'report', soon: true },
      { label: 'nav.ebis', href: '/dashboard/ebis', icon: 'ebis', soon: true },
    ],
  },
  {
    title: 'nav.management',
    items: [
      { label: 'nav.team', href: '/dashboard/team', icon: 'team' },
      { label: 'nav.plants', href: '/dashboard/plants', icon: 'plant' },
      { label: 'nav.settings', href: '/dashboard/settings', icon: 'settings' },
      { label: 'nav.subscription', href: '/dashboard/subscription', icon: 'card' },
      { label: 'nav.profile', href: '/dashboard/profile', icon: 'user' },
    ],
  },
];
