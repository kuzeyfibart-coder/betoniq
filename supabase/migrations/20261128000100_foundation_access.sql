-- =====================================================================
-- BetonIQ - Migration 0100: foundation, company & access model
-- ---------------------------------------------------------------------
-- * private schema for internal helpers (NOT exposed via the Data API)
-- * generic trigger helpers (row stamping, delete/mutation guards)
-- * companies, plants, profiles, memberships, membership_plants,
--   company_settings, permission catalog and role -> permission matrix
-- * tenant access helper functions used by every RLS policy
-- All timestamps are timestamptz (stored in UTC).
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;
comment on schema private is
  'BetonIQ internal helpers (RLS/permission checks, triggers). Not exposed through the Supabase Data API.';

-- Functions are executable by PUBLIC by default; never for private helpers.
alter default privileges in schema private revoke execute on functions from public;

-- ---------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------
create type public.app_role as enum (
  'company_admin',
  'quality_manager',
  'laboratory_technician',
  'field_operator',
  'production_operator',
  'independent_lab_user',
  'customer_viewer'
);
comment on type public.app_role is 'Company-scoped membership role. Permissions are resolved in the database via public.role_permissions.';

-- ---------------------------------------------------------------------
-- Generic trigger helpers
-- ---------------------------------------------------------------------

-- Stamps created_at/updated_at/created_by/updated_by (only for columns
-- that exist on the table), keeps created_* immutable and forbids moving
-- a row to another tenant (company_id is immutable).
create or replace function private.stamp_row()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_old   jsonb;
  v_patch jsonb;
begin
  if tg_op = 'INSERT' then
    v_patch := jsonb_build_object('created_at', now(), 'updated_at', now());
    if v_uid is not null then
      v_patch := v_patch || jsonb_build_object('created_by', v_uid, 'updated_by', v_uid);
    end if;
  else
    v_old := to_jsonb(old);
    if v_old ? 'company_id'
       and (to_jsonb(new) -> 'company_id') is distinct from (v_old -> 'company_id') then
      raise exception 'Kaydın şirketi (company_id) değiştirilemez.'
        using errcode = '42501', hint = 'company_id is immutable';
    end if;
    v_patch := jsonb_build_object(
      'updated_at', now(),
      'created_at', v_old -> 'created_at',
      'created_by', v_old -> 'created_by'
    );
    if v_uid is not null then
      v_patch := v_patch || jsonb_build_object('updated_by', v_uid);
    end if;
  end if;

  new := jsonb_populate_record(new, v_patch);
  return new;
end;
$$;

-- Critical quality records are never hard-deleted (soft delete / invalidate instead).
create or replace function private.prevent_hard_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% tablosundaki kayıtlar kalıcı olarak silinemez. Arşivleme (deleted_at) veya iptal kullanın.', tg_table_name
    using errcode = '42501', hint = 'hard delete is forbidden for critical records';
end;
$$;

-- Append-only tables (history, audit) reject UPDATE and DELETE for everyone.
create or replace function private.prevent_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% tablosu yalnızca eklemeye açıktır; kayıtlar değiştirilemez veya silinemez.', tg_table_name
    using errcode = '42501', hint = 'append-only table';
end;
$$;

-- ---------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  email           text,
  full_name       text check (full_name is null or char_length(full_name) <= 200),
  phone           text check (phone is null or char_length(phone) <= 30),
  job_title       text check (job_title is null or char_length(job_title) <= 120),
  avatar_path     text check (avatar_path is null or char_length(avatar_path) <= 500),
  locale          text not null default 'tr-TR' check (locale in ('tr-TR', 'en-US')),
  last_company_id uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
comment on table public.profiles is 'Application profile for each Supabase Auth user. email is synced from auth.users and is read-only for clients.';

-- ---------------------------------------------------------------------
-- Companies (tenants)
-- ---------------------------------------------------------------------
create table public.companies (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(btrim(name)) between 2 and 200),
  legal_name   text check (legal_name is null or char_length(legal_name) <= 300),
  company_type text not null check (company_type in ('ready_mix_plant', 'independent_lab')),
  tax_number   text check (tax_number is null or tax_number ~ '^[0-9]{10,11}$'),
  tax_office   text check (tax_office is null or char_length(tax_office) <= 120),
  status       text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references public.profiles (id) on delete restrict,
  updated_by   uuid references public.profiles (id) on delete restrict
);
comment on table public.companies is 'Tenant. Ready-mix concrete producer or independent laboratory. status is controlled by the platform (service role) only.';

alter table public.profiles
  add constraint profiles_last_company_fk
  foreign key (last_company_id) references public.companies (id) on delete set null;

-- ---------------------------------------------------------------------
-- Plants (production sites / laboratory branches)
-- ---------------------------------------------------------------------
create table public.plants (
  id          uuid primary key default gen_random_uuid(),
  company_id  uuid not null references public.companies (id) on delete restrict,
  code        text not null check (code ~ '^[A-Z0-9_-]{1,20}$'),
  name        text not null check (char_length(btrim(name)) between 2 and 200),
  address     text check (address is null or char_length(address) <= 500),
  city        text check (city is null or char_length(city) <= 80),
  district    text check (district is null or char_length(district) <= 80),
  phone       text check (phone is null or char_length(phone) <= 30),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  created_by  uuid references public.profiles (id) on delete restrict,
  updated_by  uuid references public.profiles (id) on delete restrict,
  constraint plants_company_id_id_key unique (company_id, id),
  constraint plants_company_code_key unique (company_id, code)
);
comment on table public.plants is 'Plant / site / laboratory branch belonging to a company. (company_id, id) is referenced by composite FKs to prevent cross-tenant links.';

-- ---------------------------------------------------------------------
-- Permission catalog and role matrix (global reference data)
-- ---------------------------------------------------------------------
create table public.permissions (
  key         text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  description text not null
);

create table public.role_permissions (
  role       public.app_role not null,
  permission text not null references public.permissions (key) on delete cascade,
  primary key (role, permission)
);
comment on table public.role_permissions is 'Role -> permission matrix evaluated inside the database by RLS helper functions. Mirrored in packages/shared/src/permissions.ts (kept in sync by tests).';

insert into public.permissions (key, description) values
  ('company.manage',   'Şirket bilgilerini düzenleme'),
  ('members.manage',   'Kullanıcı ve üyelik yönetimi'),
  ('plants.manage',    'Tesis / şube yönetimi'),
  ('settings.manage',  'Şirket ayarları, numaralandırma, rapor markalama ve deney metotları'),
  ('customers.write',  'Müşteri kaydı oluşturma/düzenleme'),
  ('projects.write',   'Şantiye / proje kaydı oluşturma/düzenleme'),
  ('deliveries.write', 'Sevkiyat (irsaliye) kaydı oluşturma/düzenleme'),
  ('samples.write',    'Numune ve numune örneği (küp/silindir) kaydı'),
  ('lab.write',        'Deney oturumu ve deney sonucu girişi'),
  ('lab.approve',      'Deney sonuçlarını onaylama'),
  ('devices.manage',   'Cihaz ve kalibrasyon kayıtları'),
  ('aggregate.write',  'Agrega kaynakları ve agrega deneyleri'),
  ('field.write',      'Saha kontrol kayıtları'),
  ('quality.write',    'Uygunsuzluk (DÖF) ve düzeltici faaliyetler'),
  ('documents.write',  'Doküman yükleme ve düzenleme'),
  ('reports.manage',   'Rapor şablonları yönetimi'),
  ('reports.run',      'Rapor oluşturma'),
  ('ebis.write',       'Manuel EBİS takip kayıtları'),
  ('audit.read',       'Denetim kayıtlarını görüntüleme');

insert into public.role_permissions (role, permission)
select 'company_admin'::public.app_role, key from public.permissions;

insert into public.role_permissions (role, permission) values
  ('quality_manager', 'settings.manage'),
  ('quality_manager', 'customers.write'),
  ('quality_manager', 'projects.write'),
  ('quality_manager', 'deliveries.write'),
  ('quality_manager', 'samples.write'),
  ('quality_manager', 'lab.write'),
  ('quality_manager', 'lab.approve'),
  ('quality_manager', 'devices.manage'),
  ('quality_manager', 'aggregate.write'),
  ('quality_manager', 'field.write'),
  ('quality_manager', 'quality.write'),
  ('quality_manager', 'documents.write'),
  ('quality_manager', 'reports.manage'),
  ('quality_manager', 'reports.run'),
  ('quality_manager', 'ebis.write'),
  ('quality_manager', 'audit.read'),

  ('laboratory_technician', 'samples.write'),
  ('laboratory_technician', 'lab.write'),
  ('laboratory_technician', 'devices.manage'),
  ('laboratory_technician', 'aggregate.write'),
  ('laboratory_technician', 'quality.write'),
  ('laboratory_technician', 'documents.write'),
  ('laboratory_technician', 'reports.run'),
  ('laboratory_technician', 'ebis.write'),

  ('field_operator', 'samples.write'),
  ('field_operator', 'field.write'),
  ('field_operator', 'quality.write'),
  ('field_operator', 'documents.write'),

  ('production_operator', 'deliveries.write'),
  ('production_operator', 'documents.write'),

  ('independent_lab_user', 'customers.write'),
  ('independent_lab_user', 'projects.write'),
  ('independent_lab_user', 'samples.write'),
  ('independent_lab_user', 'lab.write'),
  ('independent_lab_user', 'devices.manage'),
  ('independent_lab_user', 'aggregate.write'),
  ('independent_lab_user', 'quality.write'),
  ('independent_lab_user', 'documents.write'),
  ('independent_lab_user', 'reports.run'),
  ('independent_lab_user', 'ebis.write');
-- customer_viewer: no write permissions; read scope is limited to its own customer (see RLS).

-- ---------------------------------------------------------------------
-- Memberships
-- ---------------------------------------------------------------------
create table public.memberships (
  id              uuid primary key default gen_random_uuid(),
  company_id      uuid not null references public.companies (id) on delete restrict,
  user_id         uuid not null references public.profiles (id) on delete restrict,
  role            public.app_role not null,
  status          text not null default 'active' check (status in ('invited', 'active', 'disabled')),
  customer_id     uuid,  -- required for customer_viewer; FK added with customers table
  invited_at      timestamptz,
  activated_at    timestamptz,
  disabled_at     timestamptz,
  disabled_reason text check (disabled_reason is null or char_length(disabled_reason) <= 500),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references public.profiles (id) on delete restrict,
  updated_by      uuid references public.profiles (id) on delete restrict,
  constraint memberships_company_user_key unique (company_id, user_id),
  constraint memberships_company_id_id_key unique (company_id, id),
  constraint memberships_customer_viewer_scope
    check ((role = 'customer_viewer') = (customer_id is not null))
);
comment on table public.memberships is 'User <-> company link with a single role. Only status=active memberships grant access. A user may belong to many companies.';
create index memberships_user_idx on public.memberships (user_id) where status = 'active';

-- Optional plant restriction: if a membership has rows here it can only
-- access plant-owned records of these plants; no rows = all plants.
create table public.membership_plants (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null,
  membership_id uuid not null,
  plant_id      uuid not null,
  created_at    timestamptz not null default now(),
  created_by    uuid references public.profiles (id) on delete restrict,
  constraint membership_plants_membership_fk foreign key (company_id, membership_id)
    references public.memberships (company_id, id) on delete cascade,
  constraint membership_plants_plant_fk foreign key (company_id, plant_id)
    references public.plants (company_id, id) on delete cascade,
  constraint membership_plants_unique unique (membership_id, plant_id)
);
create index membership_plants_plant_idx on public.membership_plants (plant_id);

-- ---------------------------------------------------------------------
-- Company settings & branding (1:1 with company)
-- ---------------------------------------------------------------------
create table public.company_settings (
  id                    uuid primary key default gen_random_uuid(),
  company_id            uuid not null unique references public.companies (id) on delete restrict,
  display_name          text not null check (char_length(btrim(display_name)) between 2 and 200),
  logo_path             text,
  address               text check (address is null or char_length(address) <= 500),
  city                  text check (city is null or char_length(city) <= 80),
  district              text check (district is null or char_length(district) <= 80),
  postal_code           text check (postal_code is null or postal_code ~ '^[0-9]{5}$'),
  phone                 text check (phone is null or char_length(phone) <= 30),
  email                 text check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  website               text check (website is null or website ~* '^https?://'),
  report_title          text check (report_title is null or char_length(report_title) <= 200),
  report_footer         text check (report_footer is null or char_length(report_footer) <= 1000),
  signatory_labels      jsonb not null default '["Hazırlayan", "Kontrol Eden", "Onaylayan"]'::jsonb,
  brand_primary_color   text not null default '#F59E0B' check (brand_primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  brand_secondary_color text not null default '#1F2937' check (brand_secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  timezone              text not null default 'Europe/Istanbul',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  created_by            uuid references public.profiles (id) on delete restrict,
  updated_by            uuid references public.profiles (id) on delete restrict,
  constraint company_settings_company_id_id_key unique (company_id, id),
  -- logo must live in the company's own folder of the private company-assets bucket
  constraint company_settings_logo_path_scope
    check (logo_path is null or starts_with(logo_path, company_id::text || '/')),
  constraint company_settings_signatory_labels_shape
    check (jsonb_typeof(signatory_labels) = 'array' and jsonb_array_length(signatory_labels) <= 6)
);
comment on table public.company_settings is 'Per-company display & report branding. logo_path is an object path inside the private "company-assets" storage bucket: <company_id>/<file>.';

-- ---------------------------------------------------------------------
-- Tenant access helpers (SECURITY DEFINER, fixed search_path)
-- These read memberships with the owner's rights, so RLS policies can call
-- them without recursion. They only ever answer for auth.uid().
-- ---------------------------------------------------------------------

-- Companies where the caller has an ACTIVE membership in an ACTIVE company.
create or replace function private.active_company_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.company_id
  from public.memberships m
  join public.companies c on c.id = m.company_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and c.status = 'active';
$$;

-- Same, excluding customer_viewer (internal staff of the company).
create or replace function private.staff_company_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.company_id
  from public.memberships m
  join public.companies c on c.id = m.company_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and c.status = 'active'
    and m.role <> 'customer_viewer';
$$;

-- Companies where the caller's role grants the given permission.
create or replace function private.company_ids_with_permission(p_permission text)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.company_id
  from public.memberships m
  join public.companies c on c.id = m.company_id
  join public.role_permissions rp on rp.role = m.role and rp.permission = p_permission
  where m.user_id = auth.uid()
    and m.status = 'active'
    and c.status = 'active';
$$;

create or replace function private.has_permission(p_company_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.company_ids_with_permission(p_permission) as t(company_id)
    where t.company_id = p_company_id
  );
$$;

-- Plants the caller may access (all plants of the company unless the
-- membership is restricted through membership_plants).
create or replace function private.accessible_plant_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id
  from public.plants p
  join public.memberships m on m.company_id = p.company_id
  join public.companies c on c.id = p.company_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and c.status = 'active'
    and m.role <> 'customer_viewer'
    and (
      not exists (select 1 from public.membership_plants mp where mp.membership_id = m.id)
      or exists (select 1 from public.membership_plants mp where mp.membership_id = m.id and mp.plant_id = p.id)
    );
$$;

-- (company_id, customer_id) pairs visible to a customer_viewer.
create or replace function private.customer_scope()
returns table (company_id uuid, customer_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select m.company_id, m.customer_id
  from public.memberships m
  join public.companies c on c.id = m.company_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and c.status = 'active'
    and m.role = 'customer_viewer'
    and m.customer_id is not null;
$$;

-- Profiles the caller may see: self + members of companies where the caller is staff.
create or replace function private.visible_profile_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid()
  union
  select m.user_id
  from public.memberships m
  where m.company_id in (select private.staff_company_ids());
$$;

-- ---------------------------------------------------------------------
-- Triggers for the access model
-- ---------------------------------------------------------------------

-- New auth user -> profile. Email is synced on change.
create or replace function private.handle_auth_user_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.profiles (id, email, full_name)
    values (
      new.id,
      new.email,
      nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
    )
    on conflict (id) do nothing;
  elsif new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_auth_user_change();

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function private.handle_auth_user_change();

-- profiles.last_company_id may only point to a company the user can access.
create or replace function private.validate_profile_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.id is distinct from old.id then
    raise exception 'Profil kimliği değiştirilemez.' using errcode = '42501';
  end if;
  if auth.uid() is not null
     and new.last_company_id is not null
     and new.last_company_id is distinct from old.last_company_id
     and new.last_company_id not in (select private.active_company_ids()) then
    raise exception 'Bu şirkete erişim yetkiniz yok.' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Company -> default settings row.
create or replace function private.handle_company_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.company_settings (company_id, display_name, created_by, updated_by)
  values (new.id, new.name, new.created_by, new.created_by)
  on conflict (company_id) do nothing;
  return null;
end;
$$;

-- Memberships: user_id is immutable; a company must always keep an active admin.
create or replace function private.validate_membership_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'Üyeliğin kullanıcısı değiştirilemez.' using errcode = '42501';
  end if;
  if new.status = 'active' and old.status <> 'active' then
    new.activated_at := coalesce(new.activated_at, now());
  elsif new.status = 'disabled' and old.status <> 'disabled' then
    new.disabled_at := now();
  end if;
  return new;
end;
$$;

create or replace function private.ensure_company_keeps_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'company_admin' and old.status = 'active'
     and exists (select 1 from public.companies c where c.id = old.company_id)
     and not exists (
       select 1 from public.memberships m
       where m.company_id = old.company_id
         and m.role = 'company_admin'
         and m.status = 'active'
     ) then
    raise exception 'Şirkette en az bir aktif şirket yöneticisi kalmalıdır.'
      using errcode = '23514', hint = 'last active company_admin cannot be removed';
  end if;
  return null;
end;
$$;

create trigger tg_10_stamp before insert or update on public.profiles
  for each row execute function private.stamp_row();
create trigger tg_20_validate before update on public.profiles
  for each row execute function private.validate_profile_update();

create trigger tg_10_stamp before insert or update on public.companies
  for each row execute function private.stamp_row();
create trigger tg_50_create_settings after insert on public.companies
  for each row execute function private.handle_company_created();

create trigger tg_10_stamp before insert or update on public.plants
  for each row execute function private.stamp_row();

create trigger tg_10_stamp before insert or update on public.memberships
  for each row execute function private.stamp_row();
create trigger tg_20_validate before update on public.memberships
  for each row execute function private.validate_membership_update();
create trigger tg_60_keep_admin after update or delete on public.memberships
  for each row execute function private.ensure_company_keeps_admin();

create trigger tg_10_stamp before insert or update on public.membership_plants
  for each row execute function private.stamp_row();

create trigger tg_10_stamp before insert or update on public.company_settings
  for each row execute function private.stamp_row();
