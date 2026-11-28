/**
 * Supabase database types.
 *
 * Milestone 01: hand-maintained subset covering the tables/RPCs used by the
 * apps so far, in the exact shape produced by `supabase gen types`.
 * Once a Supabase project (or local stack) is available, regenerate the full
 * file with:  npm run db:types
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type AppRoleEnum =
  | 'company_admin'
  | 'quality_manager'
  | 'laboratory_technician'
  | 'field_operator'
  | 'production_operator'
  | 'independent_lab_user'
  | 'customer_viewer';

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          phone: string | null;
          job_title: string | null;
          avatar_path: string | null;
          locale: string;
          last_company_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: {
          full_name?: string | null;
          phone?: string | null;
          job_title?: string | null;
          avatar_path?: string | null;
          locale?: string;
          last_company_id?: string | null;
        };
        Relationships: [];
      };
      companies: {
        Row: {
          id: string;
          name: string;
          legal_name: string | null;
          company_type: 'ready_mix_plant' | 'independent_lab';
          tax_number: string | null;
          tax_office: string | null;
          status: 'active' | 'suspended' | 'archived';
          created_at: string;
          updated_at: string;
          created_by: string | null;
          updated_by: string | null;
        };
        Insert: never;
        Update: {
          name?: string;
          legal_name?: string | null;
          tax_number?: string | null;
          tax_office?: string | null;
        };
        Relationships: [];
      };
      plants: {
        Row: {
          id: string;
          company_id: string;
          code: string;
          name: string;
          address: string | null;
          city: string | null;
          district: string | null;
          phone: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
          created_by: string | null;
          updated_by: string | null;
        };
        Insert: {
          company_id: string;
          code: string;
          name: string;
          address?: string | null;
          city?: string | null;
          district?: string | null;
          phone?: string | null;
          is_active?: boolean;
        };
        Update: {
          code?: string;
          name?: string;
          address?: string | null;
          city?: string | null;
          district?: string | null;
          phone?: string | null;
          is_active?: boolean;
        };
        Relationships: [];
      };
      memberships: {
        Row: {
          id: string;
          company_id: string;
          user_id: string;
          role: AppRoleEnum;
          status: 'invited' | 'active' | 'disabled';
          customer_id: string | null;
          invited_at: string | null;
          activated_at: string | null;
          disabled_at: string | null;
          disabled_reason: string | null;
          created_at: string;
          updated_at: string;
          created_by: string | null;
          updated_by: string | null;
        };
        Insert: {
          company_id: string;
          user_id: string;
          role: AppRoleEnum;
          status?: 'invited' | 'active' | 'disabled';
          customer_id?: string | null;
        };
        Update: {
          role?: AppRoleEnum;
          status?: 'invited' | 'active' | 'disabled';
          customer_id?: string | null;
          disabled_reason?: string | null;
        };
        Relationships: [];
      };
      company_settings: {
        Row: {
          id: string;
          company_id: string;
          display_name: string;
          logo_path: string | null;
          address: string | null;
          city: string | null;
          district: string | null;
          postal_code: string | null;
          phone: string | null;
          email: string | null;
          website: string | null;
          report_title: string | null;
          report_footer: string | null;
          signatory_labels: Json;
          brand_primary_color: string;
          brand_secondary_color: string;
          timezone: string;
          created_at: string;
          updated_at: string;
          created_by: string | null;
          updated_by: string | null;
        };
        Insert: never;
        Update: {
          display_name?: string;
          logo_path?: string | null;
          address?: string | null;
          city?: string | null;
          district?: string | null;
          postal_code?: string | null;
          phone?: string | null;
          email?: string | null;
          website?: string | null;
          report_title?: string | null;
          report_footer?: string | null;
          signatory_labels?: Json;
          brand_primary_color?: string;
          brand_secondary_color?: string;
          timezone?: string;
        };
        Relationships: [];
      };
      role_permissions: {
        Row: { role: AppRoleEnum; permission: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_company: {
        Args: { p_name: string; p_company_type: string; p_plant_name?: string; p_plant_code?: string };
        Returns: string;
      };
      my_companies: {
        Args: Record<PropertyKey, never>;
        Returns: {
          company_id: string;
          company_name: string;
          display_name: string | null;
          company_type: 'ready_mix_plant' | 'independent_lab';
          role: AppRoleEnum;
          logo_path: string | null;
        }[];
      };
      my_permissions: {
        Args: { p_company_id: string };
        Returns: string[];
      };
    };
    Enums: { app_role: AppRoleEnum };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export type MyCompany = Database['public']['Functions']['my_companies']['Returns'][number];
