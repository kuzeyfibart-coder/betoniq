-- Demo company ("Örnek şirket"): a throw-away company a new user can explore
-- right after install, filled with sample data by the app (through the normal
-- create_sample / record_compressive_tests RPCs, so the data is always valid).
--
--  * companies.is_demo marks it; it never counts against the "one trial company
--    per user" limit and never gets trial reminder e-mails (its subscription is
--    written as an active 'unlimited' one with no end).
--  * One active demo company per user. Removing it = close_company (archive).
-- Rollback: drop function public.create_demo_company(text); drop the is_demo
-- column; re-apply create_company from 20261128000700.

alter table public.companies add column is_demo boolean not null default false;

-- create_company: the trial limit ignores demo companies.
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
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.deleted_at is null) then
    raise exception 'Kullanıcı profili bulunamadı.' using errcode = '42501';
  end if;
  if exists (
    select 1
    from public.companies c
    join public.company_subscriptions s on s.company_id = c.id
    where c.created_by = v_uid
      and not c.is_demo
      and not s.ever_paid
  ) then
    raise exception 'Deneme süresi her kullanıcı için bir şirketle sınırlıdır. Mevcut şirketiniz için abonelik başlattıktan sonra yeni şirket açabilirsiniz.'
      using errcode = 'P0001', hint = 'trial_limit';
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

-- Creates the empty demo company (the app fills it with sample records).
create or replace function public.create_demo_company(p_name text default 'BetonIQ Örnek Beton')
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
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.deleted_at is null) then
    raise exception 'Kullanıcı profili bulunamadı.' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.companies c
    where c.created_by = v_uid and c.is_demo and c.status = 'active'
  ) then
    raise exception 'Zaten bir örnek şirketiniz var. Önce onu kapatın.' using errcode = 'P0001', hint = 'demo_exists';
  end if;

  insert into public.companies (name, company_type, is_demo, created_by, updated_by)
  values (btrim(p_name), 'ready_mix_plant', true, v_uid, v_uid)
  returning id into v_company;

  insert into public.memberships (company_id, user_id, role, status, activated_at, created_by, updated_by)
  values (v_company, v_uid, 'company_admin', 'active', now(), v_uid, v_uid);

  insert into public.number_sequences (company_id, scope, prefix, created_by, updated_by)
  values (v_company, 'sample', 'NMN', v_uid, v_uid),
         (v_company, 'nonconformity', 'DOF', v_uid, v_uid);

  insert into public.plants (company_id, code, name, created_by, updated_by)
  values (v_company, 'ORNEK', 'Örnek Santral', v_uid, v_uid);

  -- No trial countdown, no reminder e-mails: the demo is writable until it is closed.
  update public.company_subscriptions
     set plan = 'unlimited', status = 'active', current_period_end = null, trial_ends_at = null,
         max_plants = null, max_members = null
   where company_id = v_company;

  return v_company;
end;
$$;
revoke execute on function public.create_demo_company(text) from public, anon;
grant execute on function public.create_demo_company(text) to authenticated;

-- my_companies also tells the app which company is the demo one.
drop function public.my_companies();
create function public.my_companies()
returns table (
  company_id   uuid,
  company_name text,
  display_name text,
  company_type text,
  role         public.app_role,
  logo_path    text,
  is_demo      boolean
)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.name, cs.display_name, c.company_type, m.role, cs.logo_path, c.is_demo
  from public.memberships m
  join public.companies c on c.id = m.company_id
  left join public.company_settings cs on cs.company_id = c.id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and c.status = 'active'
  order by c.is_demo, coalesce(cs.display_name, c.name);
$$;
revoke execute on function public.my_companies() from public, anon;
grant execute on function public.my_companies() to authenticated;
