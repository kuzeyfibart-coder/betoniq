-- =====================================================================
-- BetonIQ - Migration 0800: trial reminder e-mails (Milestone 02)
-- ---------------------------------------------------------------------
-- Every day (pg_cron) the database sends company admins a Turkish e-mail
-- 7, 3 and 1 days before the trial ends, and once when it has ended
-- (read-only mode). E-mails go straight to the Resend HTTP API through
-- pg_net; the Resend API key lives ONLY in Supabase Vault
-- (secret name: resend_api_key) - never in the repository or a client.
--
-- private.collect_trial_notices() decides what is due and records it in
-- private.subscription_notices (unique per company / kind / trial end),
-- so a notice is never sent twice and extending a trial resets the cycle.
-- =====================================================================

-- pg_cron / pg_net exist on Supabase but not in the PGlite test database.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
  end if;
end;
$$;

create table private.subscription_notices (
  id            uuid primary key default gen_random_uuid(),
  company_id    uuid not null references public.companies (id) on delete restrict,
  kind          text not null check (kind in ('trial_7d', 'trial_3d', 'trial_1d', 'trial_expired')),
  trial_ends_at timestamptz not null,
  recipients    text[] not null default '{}',
  request_ids   bigint[] not null default '{}',
  created_at    timestamptz not null default now(),
  constraint subscription_notices_once unique (company_id, kind, trial_ends_at)
);
comment on table private.subscription_notices is
  'Log of subscription/trial notices sent to company admins (one row per company, kind and trial end).';

-- Decide which notices are due NOW, claim them (insert into the log) and
-- return them. Only the most urgent unsent notice per company is returned.
create or replace function private.collect_trial_notices(p_now timestamptz default now())
returns table (
  company_id    uuid,
  company_name  text,
  kind          text,
  days_left     integer,
  trial_ends_at timestamptz,
  recipients    text[]
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  with candidates as (
    select c.id as company_id,
           coalesce(cs.display_name, c.name) as company_name,
           s.trial_ends_at,
           case
             when s.trial_ends_at <= p_now and s.trial_ends_at > p_now - interval '7 days' then 'trial_expired'
             when s.trial_ends_at > p_now and s.trial_ends_at <= p_now + interval '1 day' then 'trial_1d'
             when s.trial_ends_at > p_now + interval '1 day' and s.trial_ends_at <= p_now + interval '3 days' then 'trial_3d'
             when s.trial_ends_at > p_now + interval '3 days' and s.trial_ends_at <= p_now + interval '7 days' then 'trial_7d'
           end as kind,
           greatest(0, ceil(extract(epoch from (s.trial_ends_at - p_now)) / 86400))::integer as days_left,
           array(
             select p.email
             from public.memberships m
             join public.profiles p on p.id = m.user_id
             where m.company_id = c.id
               and m.role = 'company_admin'
               and m.status = 'active'
               and p.deleted_at is null
               and p.email is not null
             order by p.email
           ) as recipients
    from public.companies c
    join public.company_subscriptions s on s.company_id = c.id
    left join public.company_settings cs on cs.company_id = c.id
    where c.status = 'active'
      and s.status = 'trialing'
      and s.trial_ends_at is not null
  ),
  claimed as (
    insert into private.subscription_notices (company_id, kind, trial_ends_at, recipients)
    select cand.company_id, cand.kind, cand.trial_ends_at, cand.recipients
    from candidates cand
    where cand.kind is not null
      and cardinality(cand.recipients) > 0
    on conflict on constraint subscription_notices_once do nothing
    returning private.subscription_notices.company_id, private.subscription_notices.kind
  )
  select cand.company_id, cand.company_name, cand.kind, cand.days_left, cand.trial_ends_at, cand.recipients
  from candidates cand
  join claimed cl on cl.company_id = cand.company_id and cl.kind = cand.kind;
end;
$$;

create or replace function private.html_escape(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(replace(replace(replace(coalesce(p, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;');
$$;

-- Subject and HTML body of a notice (Turkish, BetonIQ branding).
create or replace function private.trial_notice_content(p_company text, p_kind text, p_days integer, out subject text, out html text)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_company text := private.html_escape(p_company);
  v_title text;
  v_body text;
begin
  if p_kind = 'trial_expired' then
    subject := 'BetonIQ - Deneme süreniz sona erdi';
    v_title := 'Deneme süreniz sona erdi';
    v_body  := '<strong>' || v_company || '</strong> şirketinin deneme süresi sona erdi ve şirket <strong>salt okunur</strong> moda geçti. '
            || 'Kayıtlarınız silinmedi; görüntüleyebilir ve dışa aktarabilirsiniz, ancak yeni kayıt giremezsiniz. '
            || 'Kaldığınız yerden devam etmek için BetonIQ mobil uygulamasında <strong>Profil → Abonelik</strong> ekranından abonelik başlatabilirsiniz.';
  else
    subject := 'BetonIQ - Deneme sürenizin bitmesine ' || p_days || ' gün kaldı';
    v_title := 'Deneme sürenizin bitmesine ' || p_days || ' gün kaldı';
    v_body  := '<strong>' || v_company || '</strong> şirketinin BetonIQ deneme süresinin bitmesine <strong>' || p_days || ' gün</strong> kaldı. '
            || 'Süre bittiğinde kayıtlarınız silinmez, ancak şirket salt okunur moda geçer ve yeni kayıt girilemez. '
            || 'Kesintisiz devam etmek için BetonIQ mobil uygulamasında <strong>Profil → Abonelik</strong> ekranından abonelik başlatabilirsiniz.';
  end if;

  html := '<!doctype html><html lang="tr"><body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#111827;">'
       || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;padding:24px 12px;"><tr><td align="center">'
       || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:10px;overflow:hidden;">'
       || '<tr><td style="background:#111827;padding:18px 24px;"><span style="display:inline-block;background:#f59e0b;color:#0b0f14;font-weight:800;font-size:16px;padding:4px 9px;border-radius:5px;">B</span>'
       || '<span style="color:#ffffff;font-weight:800;font-size:18px;margin-left:8px;">Beton<span style="color:#f59e0b;">IQ</span></span></td></tr>'
       || '<tr><td style="padding:28px 24px 24px;"><h1 style="margin:0 0 12px;font-size:20px;">' || v_title || '</h1>'
       || '<p style="margin:0;font-size:15px;line-height:23px;">' || v_body || '</p></td></tr>'
       || '<tr><td style="background:#f9fafb;padding:14px 24px;font-size:12px;color:#9ca3af;">Bu e-postayı şirket yöneticisi olduğunuz için aldınız. BetonIQ · Beton kalite yönetimi</td></tr>'
       || '</table></td></tr></table></body></html>';
end;
$$;

-- Daily job: claim due notices and send one e-mail per admin via Resend.
-- Returns the number of e-mails queued.
create or replace function private.send_trial_notices()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key  text;
  v_n    record;
  v_c    record;
  v_to   text;
  v_req  bigint;
  v_ids  bigint[];
  v_sent integer := 0;
begin
  select ds.decrypted_secret into v_key
  from vault.decrypted_secrets ds
  where ds.name = 'resend_api_key';
  if v_key is null or v_key = '' then
    raise warning 'BetonIQ: Vault secret resend_api_key is missing; trial reminders not sent.';
    return 0;
  end if;

  for v_n in select * from private.collect_trial_notices() loop
    select * into v_c from private.trial_notice_content(v_n.company_name, v_n.kind, v_n.days_left);
    v_ids := '{}';
    foreach v_to in array v_n.recipients loop
      select net.http_post(
        url     := 'https://api.resend.com/emails',
        headers := jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'),
        body    := jsonb_build_object(
          'from', 'BetonIQ <bildirim@kuzeyfibart.com>',
          'to', jsonb_build_array(v_to),
          'subject', v_c.subject,
          'html', v_c.html
        )
      ) into v_req;
      v_ids := v_ids || v_req;
      v_sent := v_sent + 1;
    end loop;
    update private.subscription_notices sn
       set request_ids = v_ids
     where sn.company_id = v_n.company_id and sn.kind = v_n.kind and sn.trial_ends_at = v_n.trial_ends_at;
  end loop;
  return v_sent;
end;
$$;

revoke all on private.subscription_notices from public, anon, authenticated;
revoke execute on function
  private.collect_trial_notices(timestamptz),
  private.html_escape(text),
  private.trial_notice_content(text, text, integer),
  private.send_trial_notices()
from public, anon, authenticated;

-- Schedule: every day 06:00 UTC (09:00 Türkiye).
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'betoniq-trial-reminders';
    perform cron.schedule('betoniq-trial-reminders', '0 6 * * *', 'select private.send_trial_notices()');
  end if;
end;
$$;
