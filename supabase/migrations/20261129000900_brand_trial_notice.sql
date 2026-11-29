-- =====================================================================
-- BetonIQ - Migration 0900: trial reminder e-mails in the new brand
-- (Milestone 03, Yön C "Mühendislik Zekâsı": navy / cyan word mark).
-- Only the HTML of private.trial_notice_content changes.
-- =====================================================================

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

  html := '<!doctype html><html lang="tr"><body style="margin:0;padding:0;background:#eef4f8;font-family:Arial,Helvetica,sans-serif;color:#0d1b2a;">'
       || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4f8;padding:24px 12px;"><tr><td align="center">'
       || '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:10px;overflow:hidden;">'
       || '<tr><td style="background:#0d1b2a;padding:18px 24px;"><span style="color:#ffffff;font-weight:700;font-size:20px;letter-spacing:-0.3px;font-family:''Space Grotesk'',Arial,Helvetica,sans-serif;">Beton<span style="color:#21c4c4;">IQ</span></span>'
       || '<span style="display:block;color:#8aa0b4;font-size:12px;margin-top:2px;">Betonunuzun zekâsı</span></td></tr>'
       || '<tr><td style="padding:28px 24px 24px;"><h1 style="margin:0 0 12px;font-size:20px;">' || v_title || '</h1>'
       || '<p style="margin:0;font-size:15px;line-height:23px;">' || v_body || '</p></td></tr>'
       || '<tr><td style="background:#f5f9fb;padding:14px 24px;font-size:12px;color:#8aa0b4;">Bu e-postayı şirket yöneticisi olduğunuz için aldınız. BetonIQ · Beton kalite yönetimi</td></tr>'
       || '</table></td></tr></table></body></html>';
end;
$$;

revoke execute on function private.trial_notice_content(text, text, integer) from public, anon, authenticated;
