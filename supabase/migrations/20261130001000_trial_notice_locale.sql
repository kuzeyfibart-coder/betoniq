-- =====================================================================
-- BetonIQ - Migration 1000: trial reminder e-mails in the recipient's
-- language (Milestone 03, i18n). Each company administrator receives the
-- reminder in their profiles.locale ('en-US' -> English, otherwise Turkish).
-- =====================================================================

drop function if exists private.trial_notice_content(text, text, integer);

create or replace function private.trial_notice_content(
  p_company text,
  p_kind text,
  p_days integer,
  p_locale text default 'tr',
  out subject text,
  out html text
)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_company text := private.html_escape(p_company);
  v_en boolean := lower(coalesce(p_locale, 'tr')) like 'en%';
  v_title text;
  v_body text;
  v_tagline text;
  v_footer text;
begin
  if v_en then
    v_tagline := 'The intelligence of your concrete';
    v_footer  := 'You received this email because you are a company administrator. BetonIQ · Concrete quality management';
    if p_kind = 'trial_expired' then
      subject := 'BetonIQ - Your trial has ended';
      v_title := 'Your trial has ended';
      v_body  := 'The trial of <strong>' || v_company || '</strong> has ended and the company is now in <strong>read-only</strong> mode. '
              || 'Your records were not deleted; you can view and export them, but you cannot add new ones. '
              || 'To continue where you left off, start a subscription in the BetonIQ mobile app under <strong>Profile → Subscription</strong>.';
    else
      subject := 'BetonIQ - ' || p_days || ' days left in your trial';
      v_title := p_days || ' days left in your trial';
      v_body  := 'The BetonIQ trial of <strong>' || v_company || '</strong> ends in <strong>' || p_days || ' days</strong>. '
              || 'When it ends your records are kept, but the company switches to read-only mode and no new records can be added. '
              || 'To continue without interruption, start a subscription in the BetonIQ mobile app under <strong>Profile → Subscription</strong>.';
    end if;
  else
    v_tagline := 'Betonunuzun zekâsı';
    v_footer  := 'Bu e-postayı şirket yöneticisi olduğunuz için aldınız. BetonIQ · Beton kalite yönetimi';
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
  end if;

  html := '<!doctype html><html lang="' || case when v_en then 'en' else 'tr' end || '"><body style="margin:0;padding:0;background:#eef4f8;font-family:Arial,Helvetica,sans-serif;color:#0d1b2a;">'
       || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4f8;padding:24px 12px;"><tr><td align="center">'
       || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:10px;overflow:hidden;">'
       || '<tr><td style="background:#0d1b2a;padding:18px 24px;"><span style="color:#ffffff;font-weight:700;font-size:20px;letter-spacing:-0.3px;font-family:''Space Grotesk'',Arial,Helvetica,sans-serif;">Beton<span style="color:#21c4c4;">IQ</span></span>'
       || '<span style="display:block;color:#8aa0b4;font-size:12px;margin-top:2px;">' || v_tagline || '</span></td></tr>'
       || '<tr><td style="padding:28px 24px 24px;"><h1 style="margin:0 0 12px;font-size:20px;">' || v_title || '</h1>'
       || '<p style="margin:0;font-size:15px;line-height:23px;">' || v_body || '</p></td></tr>'
       || '<tr><td style="background:#f5f9fb;padding:14px 24px;font-size:12px;color:#8aa0b4;">' || v_footer || '</td></tr>'
       || '</table></td></tr></table></body></html>';
end;
$$;

-- Sender: the content is now rendered per recipient in their language.
create or replace function private.send_trial_notices()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key    text;
  v_n      record;
  v_c      record;
  v_to     text;
  v_locale text;
  v_req    bigint;
  v_ids    bigint[];
  v_sent   integer := 0;
begin
  select ds.decrypted_secret into v_key
  from vault.decrypted_secrets ds
  where ds.name = 'resend_api_key';
  if v_key is null or v_key = '' then
    raise warning 'BetonIQ: Vault secret resend_api_key is missing; trial reminders not sent.';
    return 0;
  end if;

  for v_n in select * from private.collect_trial_notices() loop
    v_ids := '{}';
    foreach v_to in array v_n.recipients loop
      select p.locale into v_locale from public.profiles p where p.email = v_to and p.deleted_at is null limit 1;
      select * into v_c from private.trial_notice_content(v_n.company_name, v_n.kind, v_n.days_left, coalesce(v_locale, 'tr-TR'));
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

revoke execute on function private.trial_notice_content(text, text, integer, text) from public, anon, authenticated;
revoke execute on function private.send_trial_notices() from public, anon, authenticated;
