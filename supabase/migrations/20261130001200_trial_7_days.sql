-- =====================================================================
-- BetonIQ - Migration 1200: free trial shortened to 7 days (owner's
-- decision, 2026-11-30). Applies to companies created from now on;
-- existing trials keep their end date.
-- =====================================================================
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
  values (new.id, 'trial', 'trialing', now() + interval '7 days', v_limits.max_plants, v_limits.max_members)
  on conflict (company_id) do nothing;
  return null;
end;
$$;
