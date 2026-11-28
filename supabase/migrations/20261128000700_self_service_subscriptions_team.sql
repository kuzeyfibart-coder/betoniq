-- =====================================================================
-- BetonIQ - Migration 0700: self-service onboarding, trial/subscription
-- access, team and plant rules, account deletion (Milestone 02)
-- ---------------------------------------------------------------------
-- * company_subscriptions: one row per company, created with a 14-day
--   trial. Clients may only READ it; changes come from the server
--   (store webhooks in Milestone 03).
-- * Read-only mode: permissions flagged requires_subscription (all
--   operational writes) are only granted while the subscription allows
--   writing. Reads, member/plant/settings administration and audit
--   reading keep working, so a company's data is never held hostage.
-- * Plan limits (plants, members), invitation rules, plant rules and
--   account deletion are enforced here, in the database.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Profiles: terms acceptance + soft deletion marker
-- ---------------------------------------------------------------------
alter table public.profiles
  add column terms_version     text check (terms_version is null or char_length(terms_version) <= 40),
  add column terms_accepted_at timestamptz,
  add column deleted_at        timestamptz;

-- New auth user -> profile (now also records the accepted terms version
-- sent as sign-up metadata). Deleted profiles are not re-synced.
create or replace function private.handle_auth_user_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_terms text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'terms_version', '')), '');
begin
  if tg_op = 'INSERT' then
    insert into public.profiles (id, email, full_name, terms_version, terms_accepted_at)
    values (
      new.id,
      new.email,
      nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
      left(v_terms, 40),
      case when v_terms is not null then now() end
    )
    on conflict (id) do nothing;
  elsif new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id and deleted_at is null;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Subscriptions
-- ---------------------------------------------------------------------
create table public.company_subscriptions (
  company_id         uuid primary key references public.companies (id) on delete restrict,
  plan               text not null default 'trial'
                       check (plan in ('trial', 'plant_1', 'plant_3', 'unlimited')),
  status             text not null default 'trialing'
                       check (status in ('trialing', 'active', 'past_due', 'canceled', 'expired')),
  trial_ends_at      timestamptz,
  current_period_end timestamptz,
  grace_ends_at      timestamptz,
  max_plants         integer check (max_plants is null or max_plants > 0),
  max_members        integer check (max_members is null or max_members > 0),
  ever_paid          boolean not null default false,
  store              text check (store is null or store in ('play_store', 'app_store')),
  store_customer_id  text check (store_customer_id is null or char_length(store_customer_id) <= 200),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint company_subscriptions_trial_has_end check (status <> 'trialing' or trial_ends_at is not null)
);
comment on table public.company_subscriptions is
  'Subscription / trial state per company. Read-only for clients; written by server-side processes (store webhooks).';
comment on column public.company_subscriptions.max_plants is 'Active plant limit of the plan; NULL = unlimited.';
comment on column public.company_subscriptions.max_members is 'Invited + active member limit; NULL = unlimited.';

create trigger tg_10_touch before update on public.company_subscriptions
  for each row execute function private.stamp_row();

-- Plan catalogue (limits per plan) - single place to change them.
create or replace function private.plan_limits(p_plan text, out max_plants integer, out max_members integer)
language sql
immutable
set search_path = ''
as $$
  select case p_plan when 'plant_1' then 1 when 'plant_3' then 3 when 'trial' then 3 else null end,
         null::integer;
$$;

-- Does the company's subscription currently allow operational writes?
create or replace function private.is_company_writable(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.company_subscriptions s
    where s.company_id = p_company_id
      and (
        (s.status = 'trialing' and s.trial_ends_at > now())
        or (s.status = 'active' and (s.current_period_end is null or s.current_period_end > now()))
        or (s.status = 'past_due' and s.grace_ends_at > now())
        or (s.status = 'canceled' and s.current_period_end > now())
      )
  );
$$;

-- New company -> 14-day trial.
create or replace function private.handle_company_subscription()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limits record;
begin
  select * into v_limits from private.plan_limits('trial');
  insert into public.company_subscriptions (company_id, plan, status, trial_ends_at, max_plants, max_members)
  values (new.id, 'trial', 'trialing', now() + interval '14 days', v_limits.max_plants, v_limits.max_members)
  on conflict (company_id) do nothing;
  return null;
end;
$$;
create trigger tg_51_create_subscription after insert on public.companies
  for each row execute function private.handle_company_subscription();

-- Existing companies (created before this migration) start a trial now.
insert into public.company_subscriptions (company_id, plan, status, trial_ends_at, max_plants, max_members)
select c.id, 'trial', 'trialing', now() + interval '14 days', 3, null
from public.companies c
on conflict (company_id) do nothing;

-- ---------------------------------------------------------------------
-- 3. Read-only mode through the permission helper
-- ---------------------------------------------------------------------
alter table public.permissions
  add column requires_subscription boolean not null default false;
comment on column public.permissions.requires_subscription is
  'Operational write permission: only granted while the company subscription allows writing (read-only mode otherwise).';

update public.permissions set requires_subscription = true
where key in (
  'customers.write', 'projects.write', 'deliveries.write', 'samples.write',
  'lab.write', 'lab.approve', 'devices.manage', 'aggregate.write', 'field.write',
  'quality.write', 'documents.write', 'reports.manage', 'reports.run', 'ebis.write'
);

-- Companies where the caller's role grants the permission AND, for
-- operational permissions, the subscription allows writing. Every write
-- policy, storage policy and the numbering function use this helper, so
-- read-only mode applies everywhere at once.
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
  join public.permissions p on p.key = rp.permission
  where m.user_id = auth.uid()
    and m.status = 'active'
    and c.status = 'active'
    and (not p.requires_subscription or private.is_company_writable(m.company_id));
$$;

-- UI hint: same rule as the database.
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
  join public.permissions p on p.key = rp.permission
  where m.user_id = auth.uid()
    and m.company_id = p_company_id
    and m.status = 'active'
    and c.status = 'active'
    and (not p.requires_subscription or private.is_company_writable(m.company_id));
$$;

-- Subscription summary for the UI (any active member of the company).
create or replace function public.my_subscription(p_company_id uuid)
returns table (
  plan               text,
  status             text,
  trial_ends_at      timestamptz,
  current_period_end timestamptz,
  writable           boolean,
  max_plants         integer,
  max_members        integer,
  active_plants      bigint,
  members            bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.plan, s.status, s.trial_ends_at, s.current_period_end,
         private.is_company_writable(s.company_id),
         s.max_plants, s.max_members,
         (select count(*) from public.plants p where p.company_id = s.company_id and p.is_active),
         (select count(*) from public.memberships m where m.company_id = s.company_id and m.status in ('invited', 'active'))
  from public.company_subscriptions s
  where s.company_id = p_company_id
    and p_company_id in (select private.active_company_ids());
$$;

-- ---------------------------------------------------------------------
-- 4. Company creation: one trial company per user until a paid plan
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
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.deleted_at is null) then
    raise exception 'Kullanıcı profili bulunamadı.' using errcode = '42501';
  end if;
  if exists (
    select 1
    from public.companies c
    join public.company_subscriptions s on s.company_id = c.id
    where c.created_by = v_uid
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

-- ---------------------------------------------------------------------
-- 5. Plant rules: plan limit, immutable code, keep one active plant
-- ---------------------------------------------------------------------
create or replace function private.enforce_plant_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max integer;
  v_active bigint;
begin
  if tg_op = 'UPDATE' then
    if new.code is distinct from old.code then
      raise exception 'Tesis kodu oluşturulduktan sonra değiştirilemez.' using errcode = '42501';
    end if;
    if old.is_active and not new.is_active and not exists (
      select 1 from public.plants p
      where p.company_id = new.company_id and p.is_active and p.id <> new.id
    ) then
      raise exception 'Şirketin son aktif tesisi arşivlenemez.' using errcode = '23514';
    end if;
  end if;

  if new.is_active and (tg_op = 'INSERT' or not old.is_active) then
    select s.max_plants into v_max from public.company_subscriptions s where s.company_id = new.company_id;
    if v_max is not null then
      select count(*) into v_active
      from public.plants p
      where p.company_id = new.company_id and p.is_active and p.id <> new.id;
      if v_active >= v_max then
        raise exception 'Planınız en fazla % aktif tesise izin veriyor.', v_max
          using errcode = 'P0001', hint = 'plan_limit_plants';
      end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger tg_30_plant_rules before insert or update on public.plants
  for each row execute function private.enforce_plant_rules();

-- Plant visibility without depending on the plants table itself, so that
-- INSERT ... RETURNING of a new plant works (a STABLE helper reading
-- public.plants cannot see the row being inserted).
create or replace function private.unrestricted_company_ids()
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
    and m.role <> 'customer_viewer'
    and not exists (select 1 from public.membership_plants mp where mp.membership_id = m.id);
$$;

create or replace function private.restricted_plant_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select mp.plant_id
  from public.membership_plants mp
  join public.memberships m on m.id = mp.membership_id
  join public.companies c on c.id = m.company_id
  where m.user_id = auth.uid()
    and m.status = 'active'
    and c.status = 'active'
    and m.role <> 'customer_viewer';
$$;
grant execute on function private.unrestricted_company_ids(), private.restricted_plant_ids() to authenticated, service_role;

drop policy plants_select on public.plants;
create policy plants_select on public.plants
  for select to authenticated
  using (company_id in (select private.staff_company_ids())
         and (company_id in (select private.unrestricted_company_ids())
              or id in (select private.restricted_plant_ids())));

-- ---------------------------------------------------------------------
-- 6. Membership / invitation rules
-- ---------------------------------------------------------------------
alter table public.memberships
  add column invited_by            uuid references public.profiles (id) on delete restrict,
  add column invitation_expires_at timestamptz;

create or replace function private.enforce_membership_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_max    integer;
  v_count  bigint;
begin
  -- Only a company_admin may hand out the company_admin role.
  if new.role = 'company_admin'
     and (tg_op = 'INSERT' or old.role is distinct from new.role)
     and v_uid is not null
     and not exists (
       select 1 from public.memberships m
       where m.company_id = new.company_id and m.user_id = v_uid
         and m.role = 'company_admin' and m.status = 'active'
     )
     and not (tg_op = 'INSERT' and new.user_id = v_uid) -- create_company bootstrap
  then
    raise exception 'Şirket yöneticisi rolünü yalnızca bir şirket yöneticisi verebilir.' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and v_uid is not null and old.user_id = v_uid then
    if new.role is distinct from old.role then
      raise exception 'Kendi rolünüzü değiştiremezsiniz; başka bir yönetici değiştirebilir.' using errcode = '42501';
    end if;
    if new.status = 'disabled' and old.status <> 'disabled'
       and coalesce(current_setting('betoniq.self_service', true), '') <> 'on' then
      raise exception 'Kendi üyeliğinizi devre dışı bırakamazsınız.' using errcode = '42501';
    end if;
  end if;

  if tg_op = 'INSERT' and new.status = 'invited' then
    new.invited_at := coalesce(new.invited_at, now());
    new.invitation_expires_at := coalesce(new.invitation_expires_at, now() + interval '7 days');
    new.invited_by := coalesce(new.invited_by, v_uid);

    select count(*) into v_count
    from public.memberships m
    where m.company_id = new.company_id
      and m.invited_at > now() - interval '24 hours';
    if v_count >= 50 then
      raise exception 'Günlük davet sınırına ulaşıldı. Lütfen yarın tekrar deneyin.'
        using errcode = 'P0001', hint = 'invite_rate_limit';
    end if;
  end if;

  if new.status in ('invited', 'active') and (tg_op = 'INSERT' or old.status = 'disabled') then
    select s.max_members into v_max from public.company_subscriptions s where s.company_id = new.company_id;
    if v_max is not null then
      select count(*) into v_count
      from public.memberships m
      where m.company_id = new.company_id and m.status in ('invited', 'active') and m.id <> new.id;
      if v_count >= v_max then
        raise exception 'Planınız en fazla % kullanıcıya izin veriyor.', v_max
          using errcode = 'P0001', hint = 'plan_limit_members';
      end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger tg_30_membership_rules before insert or update on public.memberships
  for each row execute function private.enforce_membership_rules();

-- Pending invitations of the current user (company names are not yet
-- visible through RLS, hence SECURITY DEFINER).
create or replace function public.my_invitations()
returns table (
  membership_id uuid,
  company_id    uuid,
  company_name  text,
  role          public.app_role,
  invited_at    timestamptz,
  expires_at    timestamptz,
  invited_by    text
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, c.id, coalesce(cs.display_name, c.name), m.role, m.invited_at, m.invitation_expires_at,
         coalesce(ip.full_name, ip.email)
  from public.memberships m
  join public.companies c on c.id = m.company_id
  left join public.company_settings cs on cs.company_id = c.id
  left join public.profiles ip on ip.id = m.invited_by
  where m.user_id = auth.uid()
    and m.status = 'invited'
    and c.status = 'active'
    and (m.invitation_expires_at is null or m.invitation_expires_at > now())
  order by m.invited_at desc;
$$;

create or replace function public.accept_invitation(p_membership_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_company uuid;
begin
  update public.memberships m
     set status = 'active', activated_at = now(), updated_by = auth.uid()
   where m.id = p_membership_id
     and m.user_id = auth.uid()
     and m.status = 'invited'
     and (m.invitation_expires_at is null or m.invitation_expires_at > now())
     and exists (select 1 from public.companies c where c.id = m.company_id and c.status = 'active')
  returning m.company_id into v_company;
  if v_company is null then
    raise exception 'Davet bulunamadı veya süresi doldu.' using errcode = 'P0002';
  end if;
  return v_company;
end;
$$;

create or replace function public.decline_invitation(p_membership_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('betoniq.self_service', 'on', true);
  update public.memberships m
     set status = 'disabled', disabled_reason = 'Davet reddedildi', updated_by = auth.uid()
   where m.id = p_membership_id
     and m.user_id = auth.uid()
     and m.status = 'invited';
  if not found then
    raise exception 'Davet bulunamadı.' using errcode = 'P0002';
  end if;
end;
$$;

-- Team list for staff of the company (includes last sign-in from auth).
create or replace function public.company_members(p_company_id uuid)
returns table (
  membership_id         uuid,
  user_id               uuid,
  full_name             text,
  email                 text,
  job_title             text,
  role                  public.app_role,
  status                text,
  invited_at            timestamptz,
  invitation_expires_at timestamptz,
  activated_at          timestamptz,
  disabled_at           timestamptz,
  disabled_reason       text,
  last_sign_in_at       timestamptz,
  plant_ids             uuid[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.user_id, p.full_name, p.email, p.job_title, m.role, m.status,
         m.invited_at, m.invitation_expires_at, m.activated_at, m.disabled_at, m.disabled_reason,
         u.last_sign_in_at,
         coalesce((select array_agg(mp.plant_id order by mp.plant_id)
                   from public.membership_plants mp where mp.membership_id = m.id), '{}')
  from public.memberships m
  join public.profiles p on p.id = m.user_id
  left join auth.users u on u.id = m.user_id
  where m.company_id = p_company_id
    and p_company_id in (select private.staff_company_ids())
  order by (m.status = 'disabled'), coalesce(p.full_name, p.email);
$$;

-- ---------------------------------------------------------------------
-- 7. Account deletion and company closing
-- ---------------------------------------------------------------------
-- Step 1 of account deletion (step 2 = soft-deleting the auth user, done
-- by the delete-account Edge Function with the service role).
-- Personal data is anonymised; quality records keep referring to the
-- profile row, shown as "Silinmiş kullanıcı".
create or replace function public.prepare_account_deletion()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_blocking text;
begin
  if v_uid is null then
    raise exception 'Bu işlem için oturum açmanız gerekir.' using errcode = '42501';
  end if;

  select string_agg(coalesce(cs.display_name, c.name), ', ') into v_blocking
  from public.memberships m
  join public.companies c on c.id = m.company_id and c.status = 'active'
  left join public.company_settings cs on cs.company_id = c.id
  where m.user_id = v_uid and m.role = 'company_admin' and m.status = 'active'
    and not exists (
      select 1 from public.memberships o
      where o.company_id = m.company_id and o.role = 'company_admin'
        and o.status = 'active' and o.user_id <> v_uid
    );
  if v_blocking is not null then
    raise exception 'Şu şirketlerin tek yöneticisisiniz: %. Hesabınızı silmeden önce yöneticiliği devredin veya şirketi kapatın.', v_blocking
      using errcode = 'P0001', hint = 'last_admin';
  end if;

  -- Memberships of active companies are disabled (closed/archived companies
  -- are already inaccessible and keep their history as it was).
  perform set_config('betoniq.self_service', 'on', true);
  update public.memberships m
     set status = 'disabled', disabled_reason = 'Hesap silindi', updated_by = v_uid
   where m.user_id = v_uid and m.status <> 'disabled'
     and exists (select 1 from public.companies c where c.id = m.company_id and c.status = 'active');

  update public.profiles
     set full_name = 'Silinmiş kullanıcı', email = null, phone = null, job_title = null,
         avatar_path = null, last_company_id = null, deleted_at = now()
   where id = v_uid;
end;
$$;

-- Close (archive) a company. Data is retained; nobody can sign in to it.
-- The store subscription itself must be cancelled by the buyer in the store.
create or replace function public.close_company(p_company_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_company_id, 'company.manage') then
    raise exception 'Bu işlem için şirket yöneticisi olmanız gerekir.' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 3 then
    raise exception 'Kapatma gerekçesi zorunludur.' using errcode = '22023';
  end if;
  update public.company_subscriptions
     set status = 'canceled', current_period_end = least(coalesce(current_period_end, now()), now())
   where company_id = p_company_id;
  update public.companies
     set status = 'archived', updated_by = auth.uid()
   where id = p_company_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 8. RLS, grants, audit
-- ---------------------------------------------------------------------
alter table public.company_subscriptions enable row level security;
create policy company_subscriptions_select on public.company_subscriptions
  for select to authenticated
  using (company_id in (select private.active_company_ids()));

revoke all on public.company_subscriptions from anon, authenticated;
grant select on public.company_subscriptions to authenticated;
grant select, insert, update on public.company_subscriptions to service_role;

-- New profile columns are not client-writable (terms are set at sign-up,
-- deletion through prepare_account_deletion).
-- (profiles keeps its column-level UPDATE grant from 0400/0600.)

-- membership invitation columns: written by RPC/edge function under RLS.
grant update (invitation_expires_at, invited_at) on public.memberships to authenticated;

create trigger tg_00_no_hard_delete before delete on public.company_subscriptions
  for each row execute function private.prevent_hard_delete();
create trigger tg_90_audit after insert or update or delete on public.company_subscriptions
  for each row execute function private.audit_row_change();

revoke execute on function private.is_company_writable(uuid) from public, anon;
grant execute on function private.is_company_writable(uuid) to authenticated, service_role;
revoke execute on function private.plan_limits(text) from public, anon;

revoke execute on function
  public.my_subscription(uuid),
  public.my_invitations(),
  public.accept_invitation(uuid),
  public.decline_invitation(uuid),
  public.company_members(uuid),
  public.prepare_account_deletion(),
  public.close_company(uuid, text)
from public, anon;
grant execute on function
  public.my_subscription(uuid),
  public.my_invitations(),
  public.accept_invitation(uuid),
  public.decline_invitation(uuid),
  public.company_members(uuid),
  public.prepare_account_deletion(),
  public.close_company(uuid, text)
to authenticated;

-- New private functions (trigger functions, helpers) are not executable by
-- PUBLIC/anon. Grants given above to authenticated/service_role remain.
revoke execute on all functions in schema private from public, anon;
