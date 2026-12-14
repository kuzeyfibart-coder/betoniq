export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      aggregate_sources: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          id: string
          is_active: boolean
          limits: NonNullable<Json>
          material_type: string
          name: string
          notes: string | null
          plant_id: string | null
          quarry_location: string | null
          size_fraction: string | null
          supplier_name: string | null
          test_interval_days: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          is_active?: boolean
          limits?: NonNullable<Json>
          material_type: string
          name: string
          notes?: string | null
          plant_id?: string | null
          quarry_location?: string | null
          size_fraction?: string | null
          supplier_name?: string | null
          test_interval_days?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          is_active?: boolean
          limits?: NonNullable<Json>
          material_type?: string
          name?: string
          notes?: string | null
          plant_id?: string | null
          quarry_location?: string | null
          size_fraction?: string | null
          supplier_name?: string | null
          test_interval_days?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aggregate_sources_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aggregate_sources_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aggregate_sources_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aggregate_sources_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "aggregate_sources_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      aggregate_tests: {
        Row: {
          aggregate_source_id: string
          calc_results: Json | null
          calculated_at: string | null
          calculation_method: string | null
          calculation_version: string | null
          calibration_id: string | null
          company_id: string
          conformity: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          device_id: string | null
          id: string
          invalidation_reason: string | null
          notes: string | null
          plant_id: string | null
          raw_measurements: NonNullable<Json>
          sample_ref: string | null
          sampled_at: string | null
          status: string
          test_method_id: string
          tested_at: string | null
          tested_by: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          aggregate_source_id: string
          calc_results?: Json | null
          calculated_at?: string | null
          calculation_method?: string | null
          calculation_version?: string | null
          calibration_id?: string | null
          company_id: string
          conformity?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          device_id?: string | null
          id?: string
          invalidation_reason?: string | null
          notes?: string | null
          plant_id?: string | null
          raw_measurements?: NonNullable<Json>
          sample_ref?: string | null
          sampled_at?: string | null
          status?: string
          test_method_id: string
          tested_at?: string | null
          tested_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          aggregate_source_id?: string
          calc_results?: Json | null
          calculated_at?: string | null
          calculation_method?: string | null
          calculation_version?: string | null
          calibration_id?: string | null
          company_id?: string
          conformity?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          device_id?: string | null
          id?: string
          invalidation_reason?: string | null
          notes?: string | null
          plant_id?: string | null
          raw_measurements?: NonNullable<Json>
          sample_ref?: string | null
          sampled_at?: string | null
          status?: string
          test_method_id?: string
          tested_at?: string | null
          tested_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aggregate_tests_calibration_id_fkey"
            columns: ["calibration_id"]
            isOneToOne: false
            referencedRelation: "device_calibrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aggregate_tests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aggregate_tests_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aggregate_tests_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aggregate_tests_device_fk"
            columns: ["company_id", "device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "aggregate_tests_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "aggregate_tests_source_fk"
            columns: ["company_id", "aggregate_source_id"]
            isOneToOne: false
            referencedRelation: "aggregate_sources"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "aggregate_tests_test_method_id_fkey"
            columns: ["test_method_id"]
            isOneToOne: false
            referencedRelation: "test_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aggregate_tests_tested_by_fkey"
            columns: ["tested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aggregate_tests_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_role: string | null
          changed_fields: string[] | null
          company_id: string | null
          id: string
          new_values: Json | null
          occurred_at: string
          old_values: Json | null
          record_id: string | null
          table_name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_role?: string | null
          changed_fields?: string[] | null
          company_id?: string | null
          id?: string
          new_values?: Json | null
          occurred_at?: string
          old_values?: Json | null
          record_id?: string | null
          table_name: string
          user_id?: string | null
        }
        Update: {
          action?: string
          actor_role?: string | null
          changed_fields?: string[] | null
          company_id?: string | null
          id?: string
          new_values?: Json | null
          occurred_at?: string
          old_values?: Json | null
          record_id?: string | null
          table_name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      companies: {
        Row: {
          company_type: string
          created_at: string
          created_by: string | null
          id: string
          is_demo: boolean
          legal_name: string | null
          name: string
          status: string
          tax_number: string | null
          tax_office: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_demo?: boolean
          legal_name?: string | null
          name: string
          status?: string
          tax_number?: string | null
          tax_office?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_demo?: boolean
          legal_name?: string | null
          name?: string
          status?: string
          tax_number?: string | null
          tax_office?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_settings: {
        Row: {
          address: string | null
          brand_primary_color: string
          brand_secondary_color: string
          city: string | null
          company_id: string
          created_at: string
          created_by: string | null
          display_name: string
          district: string | null
          email: string | null
          id: string
          logo_path: string | null
          max_truck_minutes: number | null
          phone: string | null
          postal_code: string | null
          report_footer: string | null
          report_title: string | null
          signatory_labels: NonNullable<Json>
          standard_profile: string
          timezone: string
          updated_at: string
          updated_by: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          brand_primary_color?: string
          brand_secondary_color?: string
          city?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          display_name: string
          district?: string | null
          email?: string | null
          id?: string
          logo_path?: string | null
          max_truck_minutes?: number | null
          phone?: string | null
          postal_code?: string | null
          report_footer?: string | null
          report_title?: string | null
          signatory_labels?: NonNullable<Json>
          standard_profile?: string
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          website?: string | null
        }
        Update: {
          address?: string | null
          brand_primary_color?: string
          brand_secondary_color?: string
          city?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          display_name?: string
          district?: string | null
          email?: string | null
          id?: string
          logo_path?: string | null
          max_truck_minutes?: number | null
          phone?: string | null
          postal_code?: string | null
          report_footer?: string | null
          report_title?: string | null
          signatory_labels?: NonNullable<Json>
          standard_profile?: string
          timezone?: string
          updated_at?: string
          updated_by?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_settings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      company_subscriptions: {
        Row: {
          company_id: string
          created_at: string
          current_period_end: string | null
          ever_paid: boolean
          grace_ends_at: string | null
          max_members: number | null
          max_plants: number | null
          plan: string
          status: string
          store: string | null
          store_customer_id: string | null
          trial_ends_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          current_period_end?: string | null
          ever_paid?: boolean
          grace_ends_at?: string | null
          max_members?: number | null
          max_plants?: number | null
          plan?: string
          status?: string
          store?: string | null
          store_customer_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          current_period_end?: string | null
          ever_paid?: boolean
          grace_ends_at?: string | null
          max_members?: number | null
          max_plants?: number | null
          plan?: string
          status?: string
          store?: string | null
          store_customer_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      conformity_evaluations: {
        Row: {
          approved_by: string
          company_id: string
          concrete_class: string
          created_at: string
          created_by: string | null
          customer_name: string | null
          decision: string
          eval_day: string
          evaluated_at: string
          fck: number
          group_key: string
          id: string
          input: NonNullable<Json>
          method: string
          method_version: string
          note: string | null
          results: NonNullable<Json>
          site_name: string | null
          standard_ref: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_by: string
          company_id: string
          concrete_class: string
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          decision: string
          eval_day: string
          evaluated_at?: string
          fck: number
          group_key: string
          id?: string
          input: NonNullable<Json>
          method: string
          method_version: string
          note?: string | null
          results: NonNullable<Json>
          site_name?: string | null
          standard_ref: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approved_by?: string
          company_id?: string
          concrete_class?: string
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          decision?: string
          eval_day?: string
          evaluated_at?: string
          fck?: number
          group_key?: string
          id?: string
          input?: NonNullable<Json>
          method?: string
          method_version?: string
          note?: string | null
          results?: NonNullable<Json>
          site_name?: string | null
          standard_ref?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conformity_evaluations_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conformity_evaluations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conformity_evaluations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conformity_evaluations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      corrective_actions: {
        Row: {
          action_type: string
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string
          due_on: string | null
          effectiveness_notes: string | null
          id: string
          nonconformity_id: string
          responsible_user_id: string | null
          status: string
          updated_at: string
          updated_by: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          action_type?: string
          company_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description: string
          due_on?: string | null
          effectiveness_notes?: string | null
          id?: string
          nonconformity_id: string
          responsible_user_id?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          action_type?: string
          company_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          due_on?: string | null
          effectiveness_notes?: string | null
          id?: string
          nonconformity_id?: string
          responsible_user_id?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "corrective_actions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corrective_actions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corrective_actions_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corrective_actions_nc_fk"
            columns: ["company_id", "nonconformity_id"]
            isOneToOne: false
            referencedRelation: "nonconformities"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "corrective_actions_responsible_user_id_fkey"
            columns: ["responsible_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corrective_actions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corrective_actions_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          city: string | null
          company_id: string
          contact_name: string | null
          created_at: string
          created_by: string | null
          customer_type: string
          deleted_at: string | null
          deleted_by: string | null
          district: string | null
          email: string | null
          id: string
          is_active: boolean
          name: string
          notes: string | null
          phone: string | null
          tax_number: string | null
          tax_office: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          company_id: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: string
          deleted_at?: string | null
          deleted_by?: string | null
          district?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          tax_number?: string | null
          tax_office?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          company_id?: string
          contact_name?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: string
          deleted_at?: string | null
          deleted_by?: string | null
          district?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          tax_number?: string | null
          tax_office?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "customers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customers_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          arrived_at: string | null
          company_id: string
          concrete_class: string | null
          consistency_class: string | null
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          deleted_by: string | null
          delivered_at: string
          delivery_no: string
          driver_name: string | null
          id: string
          notes: string | null
          plant_id: string
          project_id: string | null
          pump_used: boolean | null
          quantity_m3: number | null
          recipe_id: string | null
          status: string
          truck_plate: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          arrived_at?: string | null
          company_id: string
          concrete_class?: string | null
          consistency_class?: string | null
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          deleted_by?: string | null
          delivered_at: string
          delivery_no: string
          driver_name?: string | null
          id?: string
          notes?: string | null
          plant_id: string
          project_id?: string | null
          pump_used?: boolean | null
          quantity_m3?: number | null
          recipe_id?: string | null
          status?: string
          truck_plate?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          arrived_at?: string | null
          company_id?: string
          concrete_class?: string | null
          consistency_class?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          deleted_by?: string | null
          delivered_at?: string
          delivery_no?: string
          driver_name?: string | null
          id?: string
          notes?: string | null
          plant_id?: string
          project_id?: string | null
          pump_used?: boolean | null
          quantity_m3?: number | null
          recipe_id?: string | null
          status?: string
          truck_plate?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_customer_fk"
            columns: ["company_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "deliveries_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "deliveries_project_fk"
            columns: ["company_id", "customer_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["company_id", "customer_id", "id"]
          },
          {
            foreignKeyName: "deliveries_recipe_fk"
            columns: ["company_id", "recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "deliveries_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      device_calibrations: {
        Row: {
          calibrated_on: string
          certificate_no: string | null
          company_id: string
          created_at: string
          created_by: string | null
          device_id: string
          due_on: string
          id: string
          notes: string | null
          provider: string | null
          result: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          calibrated_on: string
          certificate_no?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          device_id: string
          due_on: string
          id?: string
          notes?: string | null
          provider?: string | null
          result?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          calibrated_on?: string
          certificate_no?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          device_id?: string
          due_on?: string
          id?: string
          notes?: string | null
          provider?: string | null
          result?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "device_calibrations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "device_calibrations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "device_calibrations_device_fk"
            columns: ["company_id", "device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "device_calibrations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      devices: {
        Row: {
          asset_tag: string | null
          calibration_certificate_document_id: string | null
          calibration_due_on: string | null
          calibration_interval_months: number | null
          company_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          device_type: string
          id: string
          last_calibrated_on: string | null
          manufacturer: string | null
          model: string | null
          name: string
          notes: string | null
          plant_id: string | null
          serial_no: string | null
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          asset_tag?: string | null
          calibration_certificate_document_id?: string | null
          calibration_due_on?: string | null
          calibration_interval_months?: number | null
          company_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          device_type: string
          id?: string
          last_calibrated_on?: string | null
          manufacturer?: string | null
          model?: string | null
          name: string
          notes?: string | null
          plant_id?: string | null
          serial_no?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          asset_tag?: string | null
          calibration_certificate_document_id?: string | null
          calibration_due_on?: string | null
          calibration_interval_months?: number | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          device_type?: string
          id?: string
          last_calibrated_on?: string | null
          manufacturer?: string | null
          model?: string | null
          name?: string
          notes?: string | null
          plant_id?: string | null
          serial_no?: string | null
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devices_certificate_fk"
            columns: ["company_id", "calibration_certificate_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "devices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "devices_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          bucket: string
          category: string
          checksum_sha256: string | null
          company_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          file_name: string
          id: string
          mime_type: string | null
          plant_id: string | null
          related_id: string | null
          related_table: string | null
          size_bytes: number | null
          storage_path: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          bucket: string
          category?: string
          checksum_sha256?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          file_name: string
          id?: string
          mime_type?: string | null
          plant_id?: string | null
          related_id?: string | null
          related_table?: string | null
          size_bytes?: number | null
          storage_path: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bucket?: string
          category?: string
          checksum_sha256?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          file_name?: string
          id?: string
          mime_type?: string | null
          plant_id?: string | null
          related_id?: string | null
          related_table?: string | null
          size_bytes?: number | null
          storage_path?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "documents_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ebis_records: {
        Row: {
          company_id: string
          created_at: string
          created_by: string
          ebis_reference: string
          id: string
          notes: string | null
          sample_id: string
          status: string
          transaction_date: string
          transaction_type: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by: string
          ebis_reference: string
          id?: string
          notes?: string | null
          sample_id: string
          status?: string
          transaction_date: string
          transaction_type: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string
          ebis_reference?: string
          id?: string
          notes?: string | null
          sample_id?: string
          status?: string
          transaction_date?: string
          transaction_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ebis_records_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ebis_records_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ebis_records_sample_fk"
            columns: ["company_id", "sample_id"]
            isOneToOne: false
            referencedRelation: "samples"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "ebis_records_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      field_inspections: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          delivery_id: string | null
          id: string
          inspected_at: string
          inspection_type: string
          inspector_id: string | null
          latitude: number | null
          longitude: number | null
          measurements: NonNullable<Json>
          notes: string | null
          plant_id: string | null
          project_id: string | null
          result: string
          sample_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          delivery_id?: string | null
          id?: string
          inspected_at: string
          inspection_type: string
          inspector_id?: string | null
          latitude?: number | null
          longitude?: number | null
          measurements?: NonNullable<Json>
          notes?: string | null
          plant_id?: string | null
          project_id?: string | null
          result?: string
          sample_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          delivery_id?: string | null
          id?: string
          inspected_at?: string
          inspection_type?: string
          inspector_id?: string | null
          latitude?: number | null
          longitude?: number | null
          measurements?: NonNullable<Json>
          notes?: string | null
          plant_id?: string | null
          project_id?: string | null
          result?: string
          sample_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "field_inspections_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "field_inspections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "field_inspections_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "field_inspections_delivery_fk"
            columns: ["company_id", "delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "field_inspections_inspector_id_fkey"
            columns: ["inspector_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "field_inspections_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "field_inspections_project_fk"
            columns: ["company_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "field_inspections_sample_fk"
            columns: ["company_id", "sample_id"]
            isOneToOne: false
            referencedRelation: "samples"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "field_inspections_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_plants: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          membership_id: string
          plant_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          membership_id: string
          plant_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          membership_id?: string
          plant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_plants_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_plants_membership_fk"
            columns: ["company_id", "membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "membership_plants_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      memberships: {
        Row: {
          activated_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          disabled_at: string | null
          disabled_reason: string | null
          id: string
          invitation_expires_at: string | null
          invited_at: string | null
          invited_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          status: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          disabled_at?: string | null
          disabled_reason?: string | null
          id?: string
          invitation_expires_at?: string | null
          invited_at?: string | null
          invited_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          activated_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          disabled_at?: string | null
          disabled_reason?: string | null
          id?: string
          invitation_expires_at?: string | null
          invited_at?: string | null
          invited_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_customer_fk"
            columns: ["company_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "memberships_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      nonconformities: {
        Row: {
          aggregate_test_id: string | null
          closed_at: string | null
          closed_by: string | null
          company_id: string
          conformity_group_key: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          deleted_at: string | null
          deleted_by: string | null
          description: string | null
          detected_at: string
          detected_by: string | null
          field_inspection_id: string | null
          id: string
          nc_no: string
          plant_id: string | null
          root_cause: string | null
          sample_id: string | null
          severity: string
          source_type: string
          status: string
          test_result_id: string | null
          title: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          aggregate_test_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          company_id: string
          conformity_group_key?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          detected_at?: string
          detected_by?: string | null
          field_inspection_id?: string | null
          id?: string
          nc_no: string
          plant_id?: string | null
          root_cause?: string | null
          sample_id?: string | null
          severity?: string
          source_type: string
          status?: string
          test_result_id?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          aggregate_test_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string
          conformity_group_key?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string | null
          detected_at?: string
          detected_by?: string | null
          field_inspection_id?: string | null
          id?: string
          nc_no?: string
          plant_id?: string | null
          root_cause?: string | null
          sample_id?: string | null
          severity?: string
          source_type?: string
          status?: string
          test_result_id?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nonconformities_aggregate_test_fk"
            columns: ["company_id", "aggregate_test_id"]
            isOneToOne: false
            referencedRelation: "aggregate_tests"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "nonconformities_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nonconformities_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nonconformities_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nonconformities_customer_fk"
            columns: ["company_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "nonconformities_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nonconformities_detected_by_fkey"
            columns: ["detected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nonconformities_inspection_fk"
            columns: ["company_id", "field_inspection_id"]
            isOneToOne: false
            referencedRelation: "field_inspections"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "nonconformities_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "nonconformities_result_fk"
            columns: ["company_id", "test_result_id"]
            isOneToOne: false
            referencedRelation: "test_results"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "nonconformities_sample_fk"
            columns: ["company_id", "sample_id"]
            isOneToOne: false
            referencedRelation: "samples"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "nonconformities_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          category: string
          company_id: string
          created_at: string
          data: NonNullable<Json>
          id: string
          link_path: string | null
          read_at: string | null
          recipient_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          category?: string
          company_id: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          link_path?: string | null
          read_at?: string | null
          recipient_id: string
          title: string
        }
        Update: {
          body?: string | null
          category?: string
          company_id?: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          link_path?: string | null
          read_at?: string | null
          recipient_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      number_sequences: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          current_value: number
          current_year: number | null
          format: string
          id: string
          is_active: boolean
          padding: number
          plant_id: string | null
          prefix: string
          reset_policy: string
          scope: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          current_value?: number
          current_year?: number | null
          format?: string
          id?: string
          is_active?: boolean
          padding?: number
          plant_id?: string | null
          prefix: string
          reset_policy?: string
          scope: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          current_value?: number
          current_year?: number | null
          format?: string
          id?: string
          is_active?: boolean
          padding?: number
          plant_id?: string | null
          prefix?: string
          reset_policy?: string
          scope?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "number_sequences_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "number_sequences_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "number_sequences_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "number_sequences_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          description: string
          key: string
          requires_subscription: boolean
        }
        ComputedFields: never
        Insert: {
          description: string
          key: string
          requires_subscription?: boolean
        }
        Update: {
          description?: string
          key?: string
          requires_subscription?: boolean
        }
        Relationships: []
      }
      plants: {
        Row: {
          address: string | null
          city: string | null
          code: string
          company_id: string
          created_at: string
          created_by: string | null
          district: string | null
          id: string
          is_active: boolean
          name: string
          phone: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          code: string
          company_id: string
          created_at?: string
          created_by?: string | null
          district?: string | null
          id?: string
          is_active?: boolean
          name: string
          phone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          code?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          district?: string | null
          id?: string
          is_active?: boolean
          name?: string
          phone?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "plants_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plants_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plants_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          created_at: string
          deleted_at: string | null
          email: string | null
          full_name: string | null
          id: string
          job_title: string | null
          last_company_id: string | null
          locale: string
          notify_email: boolean
          phone: string | null
          terms_accepted_at: string | null
          terms_version: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          job_title?: string | null
          last_company_id?: string | null
          locale?: string
          notify_email?: boolean
          phone?: string | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          deleted_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          job_title?: string | null
          last_company_id?: string | null
          locale?: string
          notify_email?: boolean
          phone?: string | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_last_company_fk"
            columns: ["last_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          address: string | null
          building_inspection_firm: string | null
          building_permit_no: string | null
          city: string | null
          code: string | null
          company_id: string
          created_at: string
          created_by: string | null
          customer_id: string
          deleted_at: string | null
          deleted_by: string | null
          district: string | null
          end_date: string | null
          id: string
          is_active: boolean
          name: string
          parcel_info: string | null
          start_date: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          building_inspection_firm?: string | null
          building_permit_no?: string | null
          city?: string | null
          code?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          deleted_at?: string | null
          deleted_by?: string | null
          district?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          name: string
          parcel_info?: string | null
          start_date?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          address?: string | null
          building_inspection_firm?: string | null
          building_permit_no?: string | null
          city?: string | null
          code?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          deleted_at?: string | null
          deleted_by?: string | null
          district?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean
          name?: string
          parcel_info?: string | null
          start_date?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_customer_fk"
            columns: ["company_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "projects_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          aggregates: NonNullable<Json>
          cement_kg: number | null
          cement_type: string | null
          chemical_admixture: string | null
          chemical_admixture_kg: number | null
          code: string
          company_id: string
          concrete_class: string
          consistency_class: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          dmax_mm: number | null
          exposure_class: string | null
          id: string
          is_active: boolean
          mineral_admixture: string | null
          mineral_admixture_kg: number | null
          name: string | null
          notes: string | null
          plant_id: string | null
          updated_at: string
          updated_by: string | null
          water_kg: number | null
        }
        ComputedFields: never
        Insert: {
          aggregates?: NonNullable<Json>
          cement_kg?: number | null
          cement_type?: string | null
          chemical_admixture?: string | null
          chemical_admixture_kg?: number | null
          code: string
          company_id: string
          concrete_class: string
          consistency_class?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          dmax_mm?: number | null
          exposure_class?: string | null
          id?: string
          is_active?: boolean
          mineral_admixture?: string | null
          mineral_admixture_kg?: number | null
          name?: string | null
          notes?: string | null
          plant_id?: string | null
          updated_at?: string
          updated_by?: string | null
          water_kg?: number | null
        }
        Update: {
          aggregates?: NonNullable<Json>
          cement_kg?: number | null
          cement_type?: string | null
          chemical_admixture?: string | null
          chemical_admixture_kg?: number | null
          code?: string
          company_id?: string
          concrete_class?: string
          consistency_class?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          dmax_mm?: number | null
          exposure_class?: string | null
          id?: string
          is_active?: boolean
          mineral_admixture?: string | null
          mineral_admixture_kg?: number | null
          name?: string | null
          notes?: string | null
          plant_id?: string | null
          updated_at?: string
          updated_by?: string | null
          water_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "recipes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "recipes_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_runs: {
        Row: {
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          error_message: string | null
          id: string
          output_document_id: string | null
          parameters: NonNullable<Json>
          report_template_id: string
          started_at: string | null
          status: string
          subject_id: string | null
          subject_table: string | null
          template_snapshot: NonNullable<Json>
          template_version: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          output_document_id?: string | null
          parameters?: NonNullable<Json>
          report_template_id: string
          started_at?: string | null
          status?: string
          subject_id?: string | null
          subject_table?: string | null
          template_snapshot?: NonNullable<Json>
          template_version: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          id?: string
          output_document_id?: string | null
          parameters?: NonNullable<Json>
          report_template_id?: string
          started_at?: string | null
          status?: string
          subject_id?: string | null
          subject_table?: string | null
          template_snapshot?: NonNullable<Json>
          template_version?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "report_runs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_runs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_runs_output_fk"
            columns: ["company_id", "output_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "report_runs_template_fk"
            columns: ["company_id", "report_template_id"]
            isOneToOne: false
            referencedRelation: "report_templates"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "report_runs_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      report_templates: {
        Row: {
          branding: NonNullable<Json>
          code: string
          company_id: string
          created_at: string
          created_by: string | null
          footer_text: string | null
          header_text: string | null
          id: string
          is_active: boolean
          is_default: boolean
          layout: NonNullable<Json>
          name: string
          report_type: string
          signatory_labels: Json | null
          subtitle: string | null
          title: string | null
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          branding?: NonNullable<Json>
          code: string
          company_id: string
          created_at?: string
          created_by?: string | null
          footer_text?: string | null
          header_text?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          layout?: NonNullable<Json>
          name: string
          report_type: string
          signatory_labels?: Json | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          branding?: NonNullable<Json>
          code?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          footer_text?: string | null
          header_text?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          layout?: NonNullable<Json>
          name?: string
          report_type?: string
          signatory_labels?: Json | null
          subtitle?: string | null
          title?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "report_templates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_templates_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_templates_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          permission: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          permission?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_fkey"
            columns: ["permission"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["key"]
          },
        ]
      }
      sample_events: {
        Row: {
          actor_id: string | null
          company_id: string
          created_at: string
          event_at: string
          event_type: string
          from_status: string | null
          id: string
          note: string | null
          payload: NonNullable<Json>
          sample_id: string
          to_status: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          company_id: string
          created_at?: string
          event_at?: string
          event_type: string
          from_status?: string | null
          id?: string
          note?: string | null
          payload?: NonNullable<Json>
          sample_id: string
          to_status?: string | null
        }
        Update: {
          actor_id?: string | null
          company_id?: string
          created_at?: string
          event_at?: string
          event_type?: string
          from_status?: string | null
          id?: string
          note?: string | null
          payload?: NonNullable<Json>
          sample_id?: string
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sample_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sample_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sample_events_sample_fk"
            columns: ["company_id", "sample_id"]
            isOneToOne: false
            referencedRelation: "samples"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      sample_specimens: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          curing_method: string | null
          deleted_at: string | null
          deleted_by: string | null
          id: string
          notes: string | null
          planned_test_age_days: number | null
          sample_id: string
          specimen_no: number
          specimen_type: string
          status: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          curing_method?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          notes?: string | null
          planned_test_age_days?: number | null
          sample_id: string
          specimen_no: number
          specimen_type?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          curing_method?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          notes?: string | null
          planned_test_age_days?: number | null
          sample_id?: string
          specimen_no?: number
          specimen_type?: string
          status?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sample_specimens_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sample_specimens_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sample_specimens_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sample_specimens_sample_fk"
            columns: ["company_id", "sample_id"]
            isOneToOne: false
            referencedRelation: "samples"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "sample_specimens_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      samples: {
        Row: {
          company_id: string
          concrete_class: string | null
          consistency_class: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          customer_name: string | null
          deleted_at: string | null
          deleted_by: string | null
          delivery_id: string | null
          delivery_note_no: string | null
          demoulded_at: string | null
          exposure_class: string | null
          external_reference: string | null
          external_source_name: string | null
          field_measurements: NonNullable<Json>
          id: string
          notes: string | null
          plant_id: string | null
          project_id: string | null
          sample_kind: string
          sample_no: string
          sampled_at: string
          sampled_by: string | null
          sampling_location: string | null
          site_name: string | null
          source_type: string
          status: string
          structural_element: string | null
          truck_arrival_time: string | null
          truck_departure_time: string | null
          truck_plate: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          concrete_class?: string | null
          consistency_class?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          delivery_id?: string | null
          delivery_note_no?: string | null
          demoulded_at?: string | null
          exposure_class?: string | null
          external_reference?: string | null
          external_source_name?: string | null
          field_measurements?: NonNullable<Json>
          id?: string
          notes?: string | null
          plant_id?: string | null
          project_id?: string | null
          sample_kind?: string
          sample_no: string
          sampled_at: string
          sampled_by?: string | null
          sampling_location?: string | null
          site_name?: string | null
          source_type?: string
          status?: string
          structural_element?: string | null
          truck_arrival_time?: string | null
          truck_departure_time?: string | null
          truck_plate?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          company_id?: string
          concrete_class?: string | null
          consistency_class?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          customer_name?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          delivery_id?: string | null
          delivery_note_no?: string | null
          demoulded_at?: string | null
          exposure_class?: string | null
          external_reference?: string | null
          external_source_name?: string | null
          field_measurements?: NonNullable<Json>
          id?: string
          notes?: string | null
          plant_id?: string | null
          project_id?: string | null
          sample_kind?: string
          sample_no?: string
          sampled_at?: string
          sampled_by?: string | null
          sampling_location?: string | null
          site_name?: string | null
          source_type?: string
          status?: string
          structural_element?: string | null
          truck_arrival_time?: string | null
          truck_departure_time?: string | null
          truck_plate?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "samples_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "samples_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "samples_customer_fk"
            columns: ["company_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "samples_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "samples_delivery_fk"
            columns: ["company_id", "delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "samples_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "samples_project_fk"
            columns: ["company_id", "customer_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["company_id", "customer_id", "id"]
          },
          {
            foreignKeyName: "samples_sampled_by_fkey"
            columns: ["sampled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "samples_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      test_methods: {
        Row: {
          calculation_method: string | null
          calculation_version: string | null
          category: string
          code: string
          company_id: string | null
          created_at: string
          created_by: string | null
          id: string
          is_active: boolean
          name: string
          raw_schema: NonNullable<Json>
          result_unit: string | null
          standard_reference: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          calculation_method?: string | null
          calculation_version?: string | null
          category: string
          code: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name: string
          raw_schema?: NonNullable<Json>
          result_unit?: string | null
          standard_reference?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          calculation_method?: string | null
          calculation_version?: string | null
          category?: string
          code?: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_active?: boolean
          name?: string
          raw_schema?: NonNullable<Json>
          result_unit?: string | null
          standard_reference?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "test_methods_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_methods_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_methods_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      test_result_revisions: {
        Row: {
          change_reason: string | null
          changed_at: string
          changed_by: string | null
          company_id: string
          id: string
          previous_values: NonNullable<Json>
          revision_no: number
          test_result_id: string
        }
        ComputedFields: never
        Insert: {
          change_reason?: string | null
          changed_at?: string
          changed_by?: string | null
          company_id: string
          id?: string
          previous_values: NonNullable<Json>
          revision_no: number
          test_result_id: string
        }
        Update: {
          change_reason?: string | null
          changed_at?: string
          changed_by?: string | null
          company_id?: string
          id?: string
          previous_values?: NonNullable<Json>
          revision_no?: number
          test_result_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "test_result_revisions_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_result_revisions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_result_revisions_result_fk"
            columns: ["company_id", "test_result_id"]
            isOneToOne: false
            referencedRelation: "test_results"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      test_results: {
        Row: {
          calc_details: Json | null
          calc_unit: string | null
          calc_value: number | null
          calculated_at: string | null
          calculation_method: string | null
          calculation_version: string | null
          change_reason: string | null
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          invalidation_reason: string | null
          measured_at: string | null
          raw_measurements: NonNullable<Json>
          revision_no: number
          sample_specimen_id: string | null
          sequence_no: number
          status: string
          test_session_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          calc_details?: Json | null
          calc_unit?: string | null
          calc_value?: number | null
          calculated_at?: string | null
          calculation_method?: string | null
          calculation_version?: string | null
          change_reason?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          invalidation_reason?: string | null
          measured_at?: string | null
          raw_measurements: NonNullable<Json>
          revision_no?: number
          sample_specimen_id?: string | null
          sequence_no?: number
          status?: string
          test_session_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          calc_details?: Json | null
          calc_unit?: string | null
          calc_value?: number | null
          calculated_at?: string | null
          calculation_method?: string | null
          calculation_version?: string | null
          change_reason?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          invalidation_reason?: string | null
          measured_at?: string | null
          raw_measurements?: NonNullable<Json>
          revision_no?: number
          sample_specimen_id?: string | null
          sequence_no?: number
          status?: string
          test_session_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "test_results_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_results_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_results_session_fk"
            columns: ["company_id", "test_session_id"]
            isOneToOne: false
            referencedRelation: "test_sessions"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "test_results_specimen_fk"
            columns: ["company_id", "sample_specimen_id"]
            isOneToOne: false
            referencedRelation: "sample_specimens"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "test_results_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      test_sessions: {
        Row: {
          ambient_conditions: NonNullable<Json>
          approved_at: string | null
          approved_by: string | null
          calibration_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          device_id: string | null
          id: string
          notes: string | null
          planned_on: string | null
          plant_id: string | null
          sample_id: string
          status: string
          test_age_days: number | null
          test_method_id: string
          tested_at: string | null
          tested_by: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ambient_conditions?: NonNullable<Json>
          approved_at?: string | null
          approved_by?: string | null
          calibration_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          device_id?: string | null
          id?: string
          notes?: string | null
          planned_on?: string | null
          plant_id?: string | null
          sample_id: string
          status?: string
          test_age_days?: number | null
          test_method_id: string
          tested_at?: string | null
          tested_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ambient_conditions?: NonNullable<Json>
          approved_at?: string | null
          approved_by?: string | null
          calibration_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          device_id?: string | null
          id?: string
          notes?: string | null
          planned_on?: string | null
          plant_id?: string | null
          sample_id?: string
          status?: string
          test_age_days?: number | null
          test_method_id?: string
          tested_at?: string | null
          tested_by?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "test_sessions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_sessions_calibration_id_fkey"
            columns: ["calibration_id"]
            isOneToOne: false
            referencedRelation: "device_calibrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_sessions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_sessions_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_sessions_device_fk"
            columns: ["company_id", "device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "test_sessions_plant_fk"
            columns: ["company_id", "plant_id"]
            isOneToOne: false
            referencedRelation: "plants"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "test_sessions_sample_fk"
            columns: ["company_id", "sample_id"]
            isOneToOne: false
            referencedRelation: "samples"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "test_sessions_test_method_id_fkey"
            columns: ["test_method_id"]
            isOneToOne: false
            referencedRelation: "test_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_sessions_tested_by_fkey"
            columns: ["tested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "test_sessions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: { Args: { p_membership_id: string }; Returns: string }
      approve_conformity: {
        Args: {
          p_company_id: string
          p_concrete_class: string
          p_customer_name: string
          p_decision: string
          p_eval_day: string
          p_fck: number
          p_group_key: string
          p_input: Json
          p_method: string
          p_method_version: string
          p_note?: string
          p_results: Json
          p_site_name: string
          p_standard_ref: string
        }
        Returns: string
      }
      close_company: {
        Args: { p_company_id: string; p_reason: string }
        Returns: undefined
      }
      company_members: {
        Args: { p_company_id: string }
        Returns: {
          activated_at: string
          disabled_at: string
          disabled_reason: string
          email: string
          full_name: string
          invitation_expires_at: string
          invited_at: string
          job_title: string
          last_sign_in_at: string
          membership_id: string
          plant_ids: string[]
          role: Database["public"]["Enums"]["app_role"]
          status: string
          user_id: string
        }[]
      }
      create_company: {
        Args: {
          p_company_type: string
          p_name: string
          p_plant_code?: string
          p_plant_name?: string
        }
        Returns: string
      }
      create_demo_company: {
        Args: { p_name?: string }
        Returns: string
      }
      create_sample: {
        Args: { p_sample: Json; p_specimens: Json }
        Returns: string
      }
      delete_sample: {
        Args: { p_sample_id: string }
        Returns: undefined
      }
      decline_invitation: {
        Args: { p_membership_id: string }
        Returns: undefined
      }
      due_sample_groups: {
        Args: { p_company_id: string; p_until?: string }
        Returns: {
          age_days: number
          concrete_class: string
          customer_name: string
          due_on: string
          sample_id: string
          sample_no: string
          sampled_at: string
          site_name: string
          specimen_count: number
          specimens: Json
        }[]
      }
      my_companies: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          company_name: string
          company_type: string
          display_name: string
          is_demo: boolean
          logo_path: string
          role: Database["public"]["Enums"]["app_role"]
        }[]
      }
      my_invitations: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          company_name: string
          expires_at: string
          invited_at: string
          invited_by: string
          membership_id: string
          role: Database["public"]["Enums"]["app_role"]
        }[]
      }
      my_permissions: { Args: { p_company_id: string }; Returns: string[] }
      my_subscription: {
        Args: { p_company_id: string }
        Returns: {
          active_plants: number
          current_period_end: string
          max_members: number
          max_plants: number
          members: number
          plan: string
          status: string
          trial_ends_at: string
          writable: boolean
        }[]
      }
      prepare_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      record_compressive_tests: {
        Args: {
          p_age_days: number
          p_device_id?: string
          p_method: string
          p_notes?: string
          p_results: Json
          p_sample_id: string
          p_tested_at: string
          p_version: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "company_admin"
        | "quality_manager"
        | "laboratory_technician"
        | "field_operator"
        | "production_operator"
        | "independent_lab_user"
        | "customer_viewer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "company_admin",
        "quality_manager",
        "laboratory_technician",
        "field_operator",
        "production_operator",
        "independent_lab_user",
        "customer_viewer",
      ],
    },
  },
} as const
