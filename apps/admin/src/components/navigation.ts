import type { MessageKey, Permission } from '@betoniq/shared';

import type { IconName } from './icons';

export type NavItem = {
  /** Translation key */
  label: MessageKey;
  href: string;
  icon: IconName;
  /** Active only on this exact path (not on sub-pages that have their own item). */
  exact?: boolean;
  /** Shown only to members with at least one of these permissions (omit = everyone). */
  anyOf?: Permission[];
};

export type NavSection = { title: MessageKey; items: NavItem[] };

/**
 * Menu by "who does the work, where": site → laboratory → quality → management.
 * Each member only sees what their role can use (the database still enforces
 * every permission; this only keeps the menu short).
 */
export const NAVIGATION: NavSection[] = [
  {
    title: 'nav.general',
    items: [{ label: 'nav.dashboard', href: '/dashboard', icon: 'dashboard' }],
  },
  {
    title: 'nav.production',
    items: [
      { label: 'nav.deliveries', href: '/dashboard/deliveries', icon: 'plant', anyOf: ['deliveries.write', 'samples.write', 'quality.write'] },
      { label: 'nav.recipes', href: '/dashboard/recipes', icon: 'report', anyOf: ['quality.write', 'deliveries.write', 'lab.approve'] },
      { label: 'nav.customers', href: '/dashboard/customers', icon: 'team', anyOf: ['customers.write', 'projects.write', 'deliveries.write'] },
    ],
  },
  {
    title: 'nav.site',
    items: [
      { label: 'nav.samples', href: '/dashboard/samples', icon: 'sample', anyOf: ['samples.write', 'lab.write', 'lab.approve', 'quality.write'] },
      { label: 'nav.field', href: '/dashboard/field', icon: 'field', anyOf: ['field.write', 'samples.write', 'quality.write'] },
    ],
  },
  {
    title: 'nav.lab',
    items: [
      { label: 'nav.crushing', href: '/dashboard/laboratory', icon: 'lab', anyOf: ['lab.write', 'lab.approve'] },
      { label: 'nav.tests', href: '/dashboard/laboratory/tests', icon: 'sieve', anyOf: ['aggregate.write', 'lab.approve'] },
      { label: 'aggregate.nav.aggregates', href: '/dashboard/aggregate', icon: 'aggregate', exact: true, anyOf: ['aggregate.write', 'lab.approve'] },
    ],
  },
  {
    title: 'nav.resources',
    items: [
      { label: 'nav.equipment', href: '/dashboard/laboratory/equipment', icon: 'settings', anyOf: ['devices.manage', 'lab.write', 'aggregate.write', 'lab.approve'] },
    ],
  },
  {
    title: 'nav.qualitySection',
    items: [
      { label: 'nav.conformity', href: '/dashboard/conformity', icon: 'check', anyOf: ['lab.approve', 'quality.write', 'reports.run'] },
      { label: 'nav.strength', href: '/dashboard/strength', icon: 'report', anyOf: ['lab.approve', 'quality.write', 'reports.run', 'lab.write'] },
      { label: 'nav.quality', href: '/dashboard/quality', icon: 'quality', anyOf: ['quality.write'] },
      { label: 'nav.ebis', href: '/dashboard/ebis', icon: 'ebis', anyOf: ['ebis.write'] },
    ],
  },
  {
    title: 'nav.reporting',
    items: [{ label: 'nav.reports', href: '/dashboard/reports', icon: 'report', anyOf: ['reports.run', 'reports.manage', 'lab.approve'] }],
  },
  {
    title: 'nav.management',
    items: [
      { label: 'nav.team', href: '/dashboard/team', icon: 'team' },
      { label: 'nav.plants', href: '/dashboard/plants', icon: 'plant' },
      { label: 'nav.settings', href: '/dashboard/settings', icon: 'settings', anyOf: ['settings.manage', 'company.manage'] },
      { label: 'nav.subscription', href: '/dashboard/subscription', icon: 'card' },
      { label: 'nav.profile', href: '/dashboard/profile', icon: 'user' },
    ],
  },
];

/** Menu for one member: items they may use, empty sections removed. */
export function navigationFor(permissions: readonly string[]): NavSection[] {
  const has = new Set(permissions);
  return NAVIGATION.map((s) => ({ ...s, items: s.items.filter((i) => !i.anyOf || i.anyOf.some((p) => has.has(p))) })).filter(
    (s) => s.items.length > 0,
  );
}
