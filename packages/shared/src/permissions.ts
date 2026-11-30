/**
 * Roles & permissions.
 *
 * SOURCE OF TRUTH: the database (public.role_permissions, migration 0100).
 * This file mirrors it for UI decisions only (hiding buttons, menus).
 * The db-tests package fails if the two drift apart.
 * Never rely on these values for authorization - RLS enforces it.
 */

export const APP_ROLES = [
  'company_admin',
  'quality_manager',
  'laboratory_technician',
  'field_operator',
  'production_operator',
  'independent_lab_user',
  'customer_viewer',
] as const;

export type AppRole = (typeof APP_ROLES)[number];

export const PERMISSIONS = [
  'company.manage',
  'members.manage',
  'plants.manage',
  'settings.manage',
  'customers.write',
  'projects.write',
  'deliveries.write',
  'samples.write',
  'lab.write',
  'lab.approve',
  'devices.manage',
  'aggregate.write',
  'field.write',
  'quality.write',
  'documents.write',
  'reports.manage',
  'reports.run',
  'ebis.write',
  'audit.read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Readonly<Record<AppRole, readonly Permission[]>> = {
  company_admin: PERMISSIONS,
  quality_manager: [
    'settings.manage',
    'customers.write',
    'projects.write',
    'deliveries.write',
    'samples.write',
    'lab.write',
    'lab.approve',
    'devices.manage',
    'aggregate.write',
    'field.write',
    'quality.write',
    'documents.write',
    'reports.manage',
    'reports.run',
    'ebis.write',
    'audit.read',
  ],
  laboratory_technician: [
    'samples.write',
    'lab.write',
    'devices.manage',
    'aggregate.write',
    'quality.write',
    'documents.write',
    'reports.run',
    'ebis.write',
  ],
  field_operator: ['samples.write', 'field.write', 'quality.write', 'documents.write'],
  production_operator: ['customers.write', 'projects.write', 'deliveries.write', 'documents.write'],
  independent_lab_user: [
    'customers.write',
    'projects.write',
    'samples.write',
    'lab.write',
    'devices.manage',
    'aggregate.write',
    'quality.write',
    'documents.write',
    'reports.run',
    'ebis.write',
  ],
  customer_viewer: [],
};

export function roleHasPermission(role: AppRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === 'string' && (APP_ROLES as readonly string[]).includes(value);
}
