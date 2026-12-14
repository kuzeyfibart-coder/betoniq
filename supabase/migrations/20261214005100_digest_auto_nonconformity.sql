-- Günlük özet e-postasına "otomatik açılan uygunsuzluk (DÖF)" bölümü.
-- TS 13515 Ek B1 hacim kararı uygunsuz onaylanınca açılan kayıtlar (conformity_group_key dolu),
-- son 24 saatte açılmışsa uygunluk kararını verebilen üyelere (lab.approve: şirket yöneticisi,
-- kalite müdürü) bildirilir. Diğer bölümler ve alıcı kuralları değişmez.

drop function if exists private.collect_daily_digest(timestamptz);
drop function if exists private.digest_html(text, text, jsonb, jsonb, jsonb, jsonb);

create function private.collect_daily_digest(p_now timestamptz default now())
returns table (
  company_id   uuid,
  company_name text,
  user_id      uuid,
  email        text,
  locale       text,
  due_today    jsonb,
  overdue      jsonb,
  low_results  jsonb,
  actions      jsonb,
  new_ncs      jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  with today as (
    select (p_now at time zone 'Europe/Istanbul')::date as d
  ),
  members as (
    select m.company_id, coalesce(cs.display_name, c.name) as company_name, m.user_id, p.email, p.locale, m.role
    from public.memberships m
    join public.companies c on c.id = m.company_id and c.status = 'active'
    join public.profiles p on p.id = m.user_id and p.deleted_at is null and p.email is not null and p.notify_email
    left join public.company_settings cs on cs.company_id = m.company_id
    where m.status = 'active'
  ),
  crush as (
    select sp.company_id, s.sample_no, sp.planned_test_age_days as age,
           ((s.sampled_at at time zone 'Europe/Istanbul')::date + sp.planned_test_age_days) as due,
           count(*) as n
    from public.sample_specimens sp
    join public.samples s on s.id = sp.sample_id and s.deleted_at is null and s.status <> 'cancelled'
    where sp.status in ('curing', 'ready') and sp.deleted_at is null and sp.planned_test_age_days is not null
    group by sp.company_id, s.sample_no, sp.planned_test_age_days, s.sampled_at
  ),
  low as (
    select ts.company_id, s.sample_no, s.concrete_class,
           round(avg(r.calc_value), 1) as mean,
           case when bool_or(sp.specimen_type like 'cylinder%')
                then split_part(substr(s.concrete_class, 2), '/', 1)::numeric
                else split_part(s.concrete_class, '/', 2)::numeric end as fck
    from public.test_sessions ts
    join public.samples s on s.id = ts.sample_id and s.concrete_class is not null
    join public.test_results r on r.test_session_id = ts.id and r.status <> 'invalidated' and r.calc_value is not null
    left join public.sample_specimens sp on sp.id = r.sample_specimen_id
    where ts.test_age_days = 28 and ts.tested_at > p_now - interval '24 hours' and ts.deleted_at is null
    group by ts.company_id, ts.id, s.sample_no, s.concrete_class
    having count(r.id) >= 2
  ),
  acts as (
    select ca.company_id, ca.responsible_user_id, n.nc_no, ca.description, ca.due_on
    from public.corrective_actions ca
    join public.nonconformities n on n.id = ca.nonconformity_id and n.deleted_at is null and n.status not in ('closed', 'cancelled')
    where ca.deleted_at is null and ca.status in ('planned', 'in_progress') and ca.due_on is not null
  ),
  newnc as (
    select n.company_id, n.nc_no, n.title
    from public.nonconformities n
    where n.conformity_group_key is not null and n.deleted_at is null
      and n.status not in ('closed', 'cancelled')
      and n.created_at > p_now - interval '24 hours' and n.created_at <= p_now
  )
  select mb.company_id, mb.company_name, mb.user_id, mb.email, mb.locale,
         lab.due_today, lab.overdue, q.low_results, a.actions, nn.new_ncs
  from members mb
  cross join today
  left join lateral (
    select
      coalesce(jsonb_agg(jsonb_build_object('no', cr.sample_no, 'age', cr.age, 'n', cr.n) order by cr.sample_no) filter (where cr.due = today.d), '[]') as due_today,
      coalesce(jsonb_agg(jsonb_build_object('no', cr.sample_no, 'age', cr.age, 'n', cr.n, 'due', cr.due) order by cr.due) filter (where cr.due < today.d), '[]') as overdue
    from crush cr
    where cr.company_id = mb.company_id
      and (private.role_has(mb.role, 'lab.write') or private.role_has(mb.role, 'lab.approve'))
  ) lab on true
  left join lateral (
    select coalesce(jsonb_agg(jsonb_build_object('no', l.sample_no, 'cls', l.concrete_class, 'mean', l.mean, 'fck', l.fck)), '[]') as low_results
    from low l
    where l.company_id = mb.company_id and l.mean < l.fck
      and (private.role_has(mb.role, 'lab.write') or private.role_has(mb.role, 'lab.approve'))
  ) q on true
  left join lateral (
    select coalesce(jsonb_agg(jsonb_build_object('nc', x.nc_no, 'what', left(x.description, 120), 'due', x.due_on) order by x.due_on), '[]') as actions
    from acts x
    where x.company_id = mb.company_id and x.due_on <= today.d
      and (x.responsible_user_id = mb.user_id
           or (x.responsible_user_id is null and private.role_has(mb.role, 'lab.approve')))
  ) a on true
  left join lateral (
    select coalesce(jsonb_agg(jsonb_build_object('nc', x.nc_no, 'title', left(x.title, 120)) order by x.nc_no), '[]') as new_ncs
    from newnc x
    where x.company_id = mb.company_id and private.role_has(mb.role, 'lab.approve')
  ) nn on true
  where jsonb_array_length(lab.due_today) + jsonb_array_length(lab.overdue)
        + jsonb_array_length(q.low_results) + jsonb_array_length(a.actions) + jsonb_array_length(nn.new_ncs) > 0;
$$;

create function private.digest_html(
  p_company text, p_locale text, p_due jsonb, p_over jsonb, p_low jsonb, p_actions jsonb, p_ncs jsonb default '[]',
  out subject text, out html text)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_en   boolean := coalesce(p_locale, 'tr-TR') like 'en%';
  v_body text := '';
  v_item jsonb;
  v_list text;
begin
  subject := case when v_en then 'BetonIQ - Today at ' else 'BetonIQ - Bugün ' end || p_company;

  if jsonb_array_length(p_ncs) > 0 then
    v_list := '';
    for v_item in select * from jsonb_array_elements(p_ncs) loop
      v_list := v_list || '<li>' || private.html_escape(v_item ->> 'nc') || ' · ' || private.html_escape(v_item ->> 'title') || '</li>';
    end loop;
    v_body := v_body || '<h3 style="color:#b91c1c;margin:16px 0 6px;">' || case when v_en then 'Nonconformity (CAPA) opened automatically' else 'Otomatik açılan uygunsuzluk (DÖF)' end
           || '</h3><p style="margin:0 0 6px;color:#5b6b7a;font-size:13px;">' || case when v_en then 'A concrete volume was approved as nonconforming (TS 13515 Annex B1). Please set the severity and root cause.' else 'Bir beton hacmi uygunsuz onaylandı (TS 13515 Ek B1). Önem derecesini ve kök nedeni belirleyin.' end || '</p><ul>' || v_list || '</ul>';
  end if;
  if jsonb_array_length(p_over) > 0 then
    v_list := '';
    for v_item in select * from jsonb_array_elements(p_over) loop
      v_list := v_list || '<li>' || private.html_escape(v_item ->> 'no') || ' · ' || (v_item ->> 'age')
             || case when v_en then '-day · ' else ' günlük · ' end || (v_item ->> 'n') || case when v_en then ' pcs · due ' else ' adet · ' end
             || to_char((v_item ->> 'due')::date, 'DD.MM.YYYY') || '</li>';
    end loop;
    v_body := v_body || '<h3 style="color:#b91c1c;margin:16px 0 6px;">' || case when v_en then 'Overdue crushing' else 'Geciken kırımlar' end || '</h3><ul>' || v_list || '</ul>';
  end if;
  if jsonb_array_length(p_due) > 0 then
    v_list := '';
    for v_item in select * from jsonb_array_elements(p_due) loop
      v_list := v_list || '<li>' || private.html_escape(v_item ->> 'no') || ' · ' || (v_item ->> 'age')
             || case when v_en then '-day · ' else ' günlük · ' end || (v_item ->> 'n') || case when v_en then ' pcs' else ' adet' end || '</li>';
    end loop;
    v_body := v_body || '<h3 style="color:#b45309;margin:16px 0 6px;">' || case when v_en then 'To crush today' else 'Bugün kırılacaklar' end || '</h3><ul>' || v_list || '</ul>';
  end if;
  if jsonb_array_length(p_low) > 0 then
    v_list := '';
    for v_item in select * from jsonb_array_elements(p_low) loop
      v_list := v_list || '<li>' || private.html_escape(v_item ->> 'no') || ' · ' || private.html_escape(v_item ->> 'cls')
             || ' · ' || (v_item ->> 'mean') || ' MPa &lt; ' || (v_item ->> 'fck') || ' MPa</li>';
    end loop;
    v_body := v_body || '<h3 style="color:#b91c1c;margin:16px 0 6px;">' || case when v_en then '28-day results below fck' else 'fck altında kalan 28 günlük sonuçlar' end || '</h3><ul>' || v_list || '</ul>';
  end if;
  if jsonb_array_length(p_actions) > 0 then
    v_list := '';
    for v_item in select * from jsonb_array_elements(p_actions) loop
      v_list := v_list || '<li>' || private.html_escape(v_item ->> 'nc') || ' · ' || private.html_escape(v_item ->> 'what')
             || ' · ' || to_char((v_item ->> 'due')::date, 'DD.MM.YYYY') || '</li>';
    end loop;
    v_body := v_body || '<h3 style="color:#b45309;margin:16px 0 6px;">' || case when v_en then 'CAPA actions due' else 'Termini gelen DÖF faaliyetleri' end || '</h3><ul>' || v_list || '</ul>';
  end if;

  html := '<!doctype html><html lang="' || case when v_en then 'en' else 'tr' end || '"><body style="margin:0;padding:0;background:#eef4f8;font-family:Arial,Helvetica,sans-serif;color:#0d1b2a;">'
       || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4f8;padding:24px 12px;"><tr><td align="center">'
       || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:10px;overflow:hidden;">'
       || '<tr><td style="background:#0d1b2a;padding:18px 24px;"><span style="color:#ffffff;font-weight:700;font-size:20px;">Beton<span style="color:#21c4c4;">IQ</span></span></td></tr>'
       || '<tr><td style="padding:20px 24px;font-size:14px;line-height:1.5;"><p style="margin:0 0 8px;font-weight:700;font-size:16px;">' || private.html_escape(p_company) || '</p>'
       || v_body
       || '<p style="margin:20px 0 0;color:#5b6b7a;font-size:12px;">' || case when v_en then 'Open BetonIQ for details. You can turn these e-mails off in Profile.' else 'Ayrıntılar için BetonIQ''yu açın. Bu e-postaları Profil sayfasından kapatabilirsiniz.' end || '</p>'
       || '</td></tr></table></td></tr></table></body></html>';
end;
$$;

create or replace function private.send_daily_digest()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key  text;
  v_r    record;
  v_c    record;
  v_req  bigint;
  v_day  date := (now() at time zone 'Europe/Istanbul')::date;
  v_sent integer := 0;
begin
  select ds.decrypted_secret into v_key from vault.decrypted_secrets ds where ds.name = 'resend_api_key';
  if v_key is null or v_key = '' then
    raise warning 'BetonIQ: Vault secret resend_api_key is missing; daily digest not sent.';
    return 0;
  end if;

  for v_r in select * from private.collect_daily_digest() loop
    -- once per member, company and day
    insert into private.digest_log (company_id, user_id, digest_day) values (v_r.company_id, v_r.user_id, v_day)
    on conflict do nothing;
    if not found then
      continue;
    end if;
    select * into v_c from private.digest_html(v_r.company_name, v_r.locale, v_r.due_today, v_r.overdue, v_r.low_results, v_r.actions, v_r.new_ncs);
    select net.http_post(
      url     := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'),
      body    := jsonb_build_object('from', 'BetonIQ <bildirim@kuzeyfibart.com>', 'to', jsonb_build_array(v_r.email), 'subject', v_c.subject, 'html', v_c.html)
    ) into v_req;
    update private.digest_log set request_id = v_req where company_id = v_r.company_id and user_id = v_r.user_id and digest_day = v_day;
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;

revoke execute on function
  private.collect_daily_digest(timestamptz),
  private.digest_html(text, text, jsonb, jsonb, jsonb, jsonb, jsonb),
  private.send_daily_digest()
from public, anon, authenticated;
