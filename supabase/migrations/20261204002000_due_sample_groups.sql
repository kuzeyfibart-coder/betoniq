-- =====================================================================
-- BetonIQ - Migration 2000: due specimens are computed in the database
-- (technical audit item Y1). Lists capped at 1000 rows silently hid due
-- specimens at larger plants; this returns ONE row per (sample, test age)
-- that is not tested yet, filtered by due date, so the result stays small.
--
-- SECURITY INVOKER: row level security of the caller applies.
-- Due date = sampling day (Türkiye time) + planned test age in days.
-- =====================================================================
create or replace function public.due_sample_groups(p_company_id uuid, p_until date default null)
returns table (
  sample_id      uuid,
  sample_no      text,
  sampled_at     timestamptz,
  concrete_class text,
  customer_name  text,
  site_name      text,
  age_days       integer,
  due_on         date,
  specimen_count integer,
  specimens      jsonb
)
language sql
stable
security invoker
set search_path = ''
as $$
  select s.id,
         s.sample_no,
         s.sampled_at,
         s.concrete_class,
         s.customer_name,
         s.site_name,
         sp.planned_test_age_days,
         ((s.sampled_at at time zone 'Europe/Istanbul')::date + sp.planned_test_age_days),
         count(*)::integer,
         jsonb_agg(jsonb_build_object('id', sp.id, 'no', sp.specimen_no, 'type', sp.specimen_type) order by sp.specimen_no)
    from public.sample_specimens sp
    join public.samples s
      on s.id = sp.sample_id and s.deleted_at is null and s.status <> 'cancelled'
   where sp.company_id = p_company_id
     and sp.status in ('curing', 'ready')
     and sp.deleted_at is null
     and sp.planned_test_age_days is not null
   group by s.id, sp.planned_test_age_days
  having p_until is null
      or ((s.sampled_at at time zone 'Europe/Istanbul')::date + sp.planned_test_age_days) <= p_until
   order by 8, s.sample_no
   limit 5000;
$$;

revoke execute on function public.due_sample_groups(uuid, date) from public, anon;
grant execute on function public.due_sample_groups(uuid, date) to authenticated;

create index if not exists sample_specimens_pending_idx
  on public.sample_specimens (company_id, sample_id)
  where status in ('curing', 'ready') and deleted_at is null;

-- Missing company_id indexes found in the audit (O7).
create index if not exists membership_plants_company_idx on public.membership_plants (company_id);
create index if not exists notifications_company_idx on public.notifications (company_id);
create index if not exists sample_events_company_idx on public.sample_events (company_id, sample_id);
create index if not exists test_result_revisions_company_idx on public.test_result_revisions (company_id, test_result_id);
