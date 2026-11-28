-- =====================================================================
-- BetonIQ - Migration 0500: private storage buckets + client RPCs
-- =====================================================================

-- ---------------------------------------------------------------------
-- Storage. Both buckets are PRIVATE: objects are served only through
-- signed URLs / authenticated downloads that pass these policies.
-- Object path convention: <company_id>/<...>
-- SVG is intentionally not allowed for logos (script injection risk).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('company-assets', 'company-assets', false, 2097152,
   array['image/png', 'image/jpeg', 'image/webp']),
  ('documents', 'documents', false, 52428800,
   array['application/pdf', 'image/png', 'image/jpeg', 'image/webp',
         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'text/csv'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- company-assets: every active member (incl. customer viewers) can read
-- branding; only settings.manage can write.
create policy "company_assets_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] in (select t.id::text from private.active_company_ids() as t(id))
  );
create policy "company_assets_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] in (select t.id::text from private.company_ids_with_permission('settings.manage') as t(id))
  );
create policy "company_assets_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] in (select t.id::text from private.company_ids_with_permission('settings.manage') as t(id))
  )
  with check (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] in (select t.id::text from private.company_ids_with_permission('settings.manage') as t(id))
  );
create policy "company_assets_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'company-assets'
    and (storage.foldername(name))[1] in (select t.id::text from private.company_ids_with_permission('settings.manage') as t(id))
  );

-- documents: staff read; documents.write may upload. Objects are not
-- deletable by clients (document metadata is soft-deleted instead).
create policy "documents_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] in (select t.id::text from private.staff_company_ids() as t(id))
  );
create policy "documents_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] in (select t.id::text from private.company_ids_with_permission('documents.write') as t(id))
  );

-- ---------------------------------------------------------------------
-- RPC: create a company; the caller becomes its company_admin.
-- ---------------------------------------------------------------------
create or replace function public.create_company(
  p_name         text,
  p_company_type text,
  p_plant_name   text default null,
  p_plant_code   text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_company uuid;
begin
  if v_uid is null then
    raise exception 'Bu işlem için oturum açmanız gerekir.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid) then
    raise exception 'Kullanıcı profili bulunamadı.' using errcode = '42501';
  end if;

  insert into public.companies (name, company_type, created_by, updated_by)
  values (btrim(p_name), p_company_type, v_uid, v_uid)
  returning id into v_company;

  insert into public.memberships (company_id, user_id, role, status, activated_at, created_by, updated_by)
  values (v_company, v_uid, 'company_admin', 'active', now(), v_uid, v_uid);

  insert into public.number_sequences (company_id, scope, prefix, created_by, updated_by)
  values (v_company, 'sample', 'NMN', v_uid, v_uid),
         (v_company, 'nonconformity', 'DOF', v_uid, v_uid);

  if p_plant_name is not null and btrim(p_plant_name) <> '' then
    insert into public.plants (company_id, code, name, created_by, updated_by)
    values (v_company, upper(coalesce(nullif(btrim(p_plant_code), ''), 'MERKEZ')), btrim(p_plant_name), v_uid, v_uid);
  end if;

  return v_company;
end;
$$;
comment on function public.create_company(text, text, text, text) is
  'Creates a tenant company with default settings and numbering; the caller becomes company_admin.';

-- ---------------------------------------------------------------------
-- RPC: companies of the current user with role (for company selection)
-- Runs as invoker: RLS applies.
-- ---------------------------------------------------------------------
create or replace function public.my_companies()
returns table (
  company_id   uuid,
  company_name text,
  display_name text,
  company_type text,
  role         public.app_role,
  logo_path    text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.name, cs.display_name, c.company_type, m.role, cs.logo_path
  from public.memberships m
  join public.companies c on c.id = m.company_id
  left join public.company_settings cs on cs.company_id = c.id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and c.status = 'active'
  order by coalesce(cs.display_name, c.name);
$$;

-- ---------------------------------------------------------------------
-- RPC: permissions of the current user in a company (UI hints only -
-- the database enforces the same rules through RLS).
-- ---------------------------------------------------------------------
create or replace function public.my_permissions(p_company_id uuid)
returns text[]
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(array_agg(rp.permission order by rp.permission), '{}')
  from public.memberships m
  join public.companies c on c.id = m.company_id
  join public.role_permissions rp on rp.role = m.role
  where m.user_id = auth.uid()
    and m.company_id = p_company_id
    and m.status = 'active'
    and c.status = 'active';
$$;

revoke execute on function public.create_company(text, text, text, text) from public, anon;
revoke execute on function public.my_companies() from public, anon;
revoke execute on function public.my_permissions(uuid) from public, anon;
grant execute on function public.create_company(text, text, text, text) to authenticated;
grant execute on function public.my_companies() to authenticated;
grant execute on function public.my_permissions(uuid) to authenticated;
