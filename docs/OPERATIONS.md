# İşletim Rehberi

BetonIQ self-servis çalışır: firmalar kendi kayıt olur, şirketini açar, personelini davet eder. Bu rehber, sahibinin **bir kez** yapacağı kurulumları ve nadir durumlarda kullanılacak teknik adımları içerir.

> Komutlar proje kök klasöründen çalıştırılır. Windows PowerShell'de `npx`/`npm` yerine `npx.cmd`/`npm.cmd` kullanın.

## 1. Supabase projesi

- Test projesi: `rkzxrszudsgxxfmykyzo` (Frankfurt). Bağlantı: `npx supabase link --project-ref <ref>`.
- **Migration yükleme:** `npm run db:push` (Supabase CLI 3.x varsayılan olarak yerel veritabanını hedefler; script `--remote` ekler).
- **Auth ayarları** `supabase/config.jsonc` içindedir ve `npx supabase config push` ile yüklenir. Önce `npx supabase config diff` ile farkı kontrol edin; yerel geliştirme varsayılanları canlı ayarları ezmesin.
- **Tipler:** `npm run db:types` (bulut projeden üretir).

## 2. Edge Functions

| Fonksiyon | Görev |
| --- | --- |
| `invite-member` | Personel daveti / daveti yeniden gönderme |
| `delete-account` | Kullanıcının kendi hesabını silmesi (mağaza zorunluluğu) |

Dağıtım (Docker gerekmez):

```
npx supabase functions deploy invite-member delete-account --use-api --no-verify-jwt
```

- `--no-verify-jwt`: fonksiyonlar çağıranı kendileri `auth.getUser()` ile doğrular (projenin JWT imzalama anahtarlarıyla uyumlu).
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` Supabase tarafından otomatik sağlanır; **depoya veya istemcilere hiçbir gizli anahtar konmaz.**
- Loglar: Supabase Dashboard > Edge Functions > (fonksiyon) > Logs.

## 3. E-posta (SMTP) - ✅ kuruldu (2026-11-29)

Supabase'in hazır e-posta servisi yalnızca organizasyon ekip üyelerinin adreslerine ve saatte birkaç e-posta gönderir. Gerçek müşteriler için özel SMTP şarttır. Ücretsiz planda **e-posta şablonları da ancak SMTP tanımlanınca** değiştirilebilir.

**Mevcut kurulum:** Resend (bölge Ireland), alan adı `kuzeyfibart.com` doğrulandı. DNS kayıtları Natro "Profesyonel DNS" hizmetinde (yıllık ücretli ek hizmet, 29.11.2027'ye kadar): `resend._domainkey` (TXT, DKIM), `rsend` ve `send` (CNAME), `_dmarc` (TXT). Supabase SMTP: `smtp.resend.com:465`, kullanıcı `resend`, gönderen `bildirim@kuzeyfibart.com` / "BetonIQ"; şifre = Resend API anahtarı ("Sending access", yalnızca bu alan adı) - **yalnızca Supabase panelinde**. Türkçe şablonlar: `supabase/templates/` (confirmation, invite, recovery, email_change), `config push` ile yüklenir; SMTP ve CAPTCHA `config.jsonc`'de tanımlı olmadığı için push onlara dokunmaz.

Yeniden kurulum gerekirse:

1. resend.com'da hesap açın → Domains → `kuzeyfibart.com` ekleyin.
2. Resend'in verdiği DNS kayıtlarını (SPF/TXT, DKIM/CNAME, isteğe bağlı DMARC) alan adı firmasının DNS panelinde oluşturun; Resend'de "Verified" olmasını bekleyin.
3. Resend'de bir API anahtarı oluşturun (yalnızca "Sending access").
4. Supabase Dashboard > Authentication > Emails > SMTP Settings:
   - Host `smtp.resend.com`, Port `465`, Kullanıcı `resend`, Şifre = API anahtarı
   - Gönderen: `bildirim@kuzeyfibart.com`, Gönderen adı: `BetonIQ`
   (Alternatif: `config.jsonc` → `auth.email.smtp` bloğu, şifre `env(RESEND_API_KEY)` ile; anahtar asla depoya yazılmaz.)
5. `config.jsonc` içindeki `auth.email.template.recovery` bloğunu açıp `npx supabase config push` → Türkçe ve cihazlar arası çalışan şifre sıfırlama e-postası.
6. Davet ve kayıt doğrulama şablonları da aynı şekilde eklenebilir (`supabase/templates/`).

## 4. Bot koruması (CAPTCHA) - ✅ açık (2026-11-28)

1. Cloudflare > Turnstile > site ekleyin (alan adları: `localhost`, `betoniq.kuzeyfibart.com`).
2. Site anahtarını web paneline ortam değişkeni olarak verin: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
3. Gizli anahtarı Supabase Dashboard > Authentication > Attack Protection > CAPTCHA (Turnstile) alanına girin.
4. Kayıt formu widget'ı otomatik gösterir; Supabase token'ı doğrular.

- Web: giriş, kayıt, şifre sıfırlama formlarında widget; mobil: aynı ekranlarda WebView içinde (`react-native-webview`, baseUrl `https://betoniq.kuzeyfibart.com` - Cloudflare widget'ının hostname listesinde olmalı).
- Doğrulama: token olmadan `/auth/v1/token` ve `/auth/v1/signup` istekleri `captcha_failed` ile reddediliyor.
- Claude uygulamasının içindeki tarayıcı Cloudflare tarafından reddedilir (otomasyon olarak algılanır); testler normal tarayıcıdan yapılır.
- `config.jsonc` içindeki `auth.captcha` bloğu bilerek yorum satırıdır: `config push` bu ayara dokunmaz. Açılırsa gizli anahtar `env(...)` ile verilmeli, aksi halde push korumayı kapatabilir.

> Sıra önemli: Supabase'de CAPTCHA'yı açmadan önce site anahtarını panele ekleyin, yoksa kayıt ve giriş reddedilir. (Mobil uygulama için CAPTCHA ayrıca ele alınmalıdır; açılmadan önce mobil kayıt akışı test edilmelidir.)

## 5. Deneme bitiş hatırlatmaları

- `pg_cron` işi `betoniq-trial-reminders`: her gün 06:00 UTC `select private.send_trial_notices()`.
- Resend anahtarı Vault'ta: `resend_api_key`. Değiştirmek için SQL Editor: `select vault.update_secret((select id from vault.secrets where name = 'resend_api_key'), 'YENI_ANAHTAR');` (anahtarı çalıştırdıktan sonra editörden silin).
- Gönderim geçmişi: `select * from private.subscription_notices order by created_at desc;`
- Resend yanıtları: `select id, status_code, content from net._http_response order by created desc limit 20;`
- Elle çalıştırma: `select private.send_trial_notices();` (yalnızca zamanı gelmiş ve daha önce gönderilmemiş bildirimleri yollar).

## 6. Olağan dışı durumlar (SQL)

Supabase Dashboard > SQL Editor. Her işlem audit log'a yazılır.

**Bir firmanın deneme süresini uzatmak**

```sql
update public.company_subscriptions
   set trial_ends_at = now() + interval '7 days', status = 'trialing'
 where company_id = '<şirket-id>';
```

**Bir şirketin durumuna bakmak**

```sql
select c.name, c.status, s.plan, s.status as abonelik, s.trial_ends_at, s.current_period_end
from public.companies c join public.company_subscriptions s on s.company_id = c.id
where c.name ilike '%arama%';
```

**Şirketi askıya almak / yeniden açmak** (kötüye kullanım vb.)

```sql
update public.companies set status = 'suspended' where id = '<şirket-id>';  -- veya 'active'
```

Kayıtlar hiçbir zaman kalıcı silinmez (veritabanı sahibi için bile engellidir).

## 7. Yayına hazırlık kontrol listesi

- [x] SMTP (bölüm 3) ve şablonlar
- [x] Turnstile (bölüm 4)
- [x] Yasal sayfalarda veri sorumlusu adı (`apps/admin/src/app/(legal)/legal.ts`)
- [ ] Yasal metinlerin hukukçu incelemesi (sayfalardaki "Taslak" notu inceleme sonrası kaldırılır)
- [ ] `destek@kuzeyfibart.com` posta kutusu (veya yönlendirmesi)
- [ ] Web panelinin `betoniq.kuzeyfibart.com` adresinde yayını (barındırma) ve `NEXT_PUBLIC_SITE_URL`
- [ ] Ayrı canlı Supabase projesi + Supabase ücretli plan (yedekleme)
