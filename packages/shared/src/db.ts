/**
 * Convenience aliases over the generated Supabase types
 * (database.types.ts is generated with `npm run db:types` - do not edit it).
 */
import type { Database } from './database.types';

type Fn = Database['public']['Functions'];

export type MyCompany = Fn['my_companies']['Returns'][number];
export type MySubscription = Fn['my_subscription']['Returns'][number];
export type CompanyMember = Fn['company_members']['Returns'][number];
export type MyInvitation = Fn['my_invitations']['Returns'][number];
export type Plant = Database['public']['Tables']['plants']['Row'];
