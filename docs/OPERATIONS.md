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

1. Cloudflare > Turnstile > site ekleyin (alan adları: `localhost`, `betoniq.app`, `betoniq.kuzeyfibart.com`).
2. Site anahtarını web paneline ortam değişkeni olarak verin: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
3. Gizli anahtarı Supabase Dashboard > Authentication > Attack Protection > CAPTCHA (Turnstile) alanına girin.
4. Kayıt formu widget'ı otomatik gösterir; Supabase token'ı doğrular.

- Web: giriş, kayıt, şifre sıfırlama formlarında widget; mobil: aynı ekranlarda WebView içinde (`react-native-webview`, baseUrl `https://betoniq.app` - Cloudflare widget'ının hostname listesinde olmalı).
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

## 7. Yedekleme ve geri dönüş

- Supabase **Free planda otomatik yedek yoktur**. Canlı proje Pro plana geçirilince günlük yedek (7 gün) otomatik başlar; ek olarak **Point-in-Time Recovery** (Dashboard > Database > Backups) açılması önerilir: müşteri verisi kalite kaydıdır, "dün sabahki hale dön" ihtiyacı doğabilir.
- Geri yükleme: Dashboard > Database > Backups > ilgili yedek/zaman > Restore. Geri yükleme sırasında proje kısa süre kapanır; önce kullanıcılara haber verin.
- **Dosyalar (fotoğraf, belge, logo) veritabanı yedeğine dahil değildir.** Storage nesneleri ayrı yedeklenmelidir (aylık elle indirme veya Pro planda S3 uyumlu yedek betiği). Canlıya geçmeden bu karar verilmeli.
- Kayıtlar hiçbir zaman kalıcı silinmediği için en yaygın kaza (yanlış silme) zaten engellidir; yedek asıl olarak sağlayıcı arızası ve hatalı migration içindir.
- **Geri dönüş provası:** canlıya çıkmadan önce bir kez yedeği ayrı bir test projesine geri yükleyip uygulamanın açıldığını doğrulayın. Denenmemiş yedek, yedek sayılmaz.
- Hatalı migration için: migration'lar yalnızca ileri gider; düzeltmek için yeni bir düzeltme migration'ı yazılır. Riskli migration'dan önce Dashboard'dan elle yedek alın.

## 8. İzleme ve hata takibi

Şu an kodda hata izleme servisi **yok**. Canlıdan önce:

- [ ] **Hata takibi:** Sentry (mobil için `sentry-expo` / `@sentry/react-native`, web için `@sentry/nextjs`). Kişisel veri göndermeyin (`sendDefaultPii: false`); beton verisi ve e-posta hata raporlarına karışmamalı. Not: mobil için geliştirme derlemesi (EAS) gerekir, Expo Go'da yerel kodlu SDK tam çalışmaz.
- [ ] **Erişilebilirlik izleme:** UptimeRobot / Better Stack ile `https://betoniq.kuzeyfibart.com` için 5 dakikalık kontrol (Sentry Uptime ile `https://betoniq.app/login` izleniyor, 2026-12-15); kesintide e-posta/SMS.
- [ ] **Supabase panelleri:** Reports > Database (CPU, bağlantı, disk) ve Auth/API hata oranı; disk %80'i geçerse uyarı e-postası açın.
- [ ] **E-posta teslimi:** Resend panelinde bounce/şikayet oranı; davet ve şifre sıfırlama e-postaları ulaşmıyorsa ilk bakılacak yer.
- Elle bakılabilecek günlükler: Edge Functions logları (bölüm 2), `private.subscription_notices` (bölüm 5), `audit_logs`.

## 9. Sürekli doğrulama (CI)

`.github/workflows/ci.yml` her push ve çekme isteğinde tip denetimi, tüm testleri (hesaplar, doğrulama, veritabanı kuralları) ve web derlemesini çalıştırır. Lint adımı bilgi amaçlıdır: React derleyici kurallarından gelen eski hatalar (render sırasında `Date.now()`, efekt içinde `setState`, ref okuma) temizlenince `continue-on-error` satırı silinip zorunlu yapılır.

Depo henüz bir GitHub uzak deposuna bağlı değil; bağlanınca CI kendiliğinden çalışır. Ayrıca depo bağlandığında `main` dalını korumalı yapın (CI yeşil olmadan birleştirme yok).

## 9b. Web panelinin yayını (Netlify)

- Barındırma: Netlify **Personal** planı (aylık 9 dolar, 1000 kredi). Ücretsiz plan önerilmez: kredi bitince proje durur. Otomatik ek kredi yüklemeyi açık tutun; ilk ay **Usage** sayfasından tüketime bakın.
- `netlify.toml` kökte; `base = apps/admin`. Ortam değişkenleri Netlify > Site configuration > Environment variables:
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` (`https://betoniq.app`), `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. Gizli anahtar girilmez.
- Alan adı: ana adres `betoniq.app` (Hostinger'dan alındı, 2026-12-15). Hostinger DNS'te `@` A kaydı `75.2.60.5`, `www` CNAME `betoniq-admin.netlify.app`; Netlify'da Domain management > ana adres `betoniq.app`, `www.betoniq.app` ana adrese yönlenir, `betoniq.kuzeyfibart.com` ek adres olarak açık kalır (eski bağlantılar için). Sistem e-postaları değişmedi: `bildirim@kuzeyfibart.com` (Resend + Natro DNS), Resend kayıtlarına dokunmayın.
- Yayından sonra Supabase `site_url` ve `additional_redirect_urls` yeni adrese çevrilir (`supabase/config.jsonc`, `config diff` sonra `config push`).

## 10. Yayına hazırlık kontrol listesi

- [x] SMTP (bölüm 3) ve şablonlar
- [x] Turnstile (bölüm 4)
- [x] Yasal sayfalarda veri sorumlusu adı (`apps/admin/src/app/(legal)/legal.ts`)
- [ ] Yasal metinlerin hukukçu incelemesi (sayfalardaki "Taslak" notu inceleme sonrası kaldırılır)
- [ ] `destek@kuzeyfibart.com` posta kutusu (veya yönlendirmesi)
- [ ] Web panelinin `betoniq.app` adresinde yayını (barındırma) ve `NEXT_PUBLIC_SITE_URL`
- [ ] Ayrı canlı Supabase projesi + Supabase ücretli plan (yedekleme, bölüm 7) ve geri dönüş provası
- [ ] Hata takibi ve erişilebilirlik izleme (bölüm 8)
- [ ] GitHub deposu + CI (bölüm 9)
- [ ] Ödeme: mağaza abonelikleri (Google Play Billing / App Store) ve RevenueCat benzeri doğrulama (M03); mağaza hesapları
- [ ] Standartlara dayalı hesapların (dayanım, uygunluk, MB varsayılanı 1,5 g/kg) alanında bir beton/kalite uzmanınca onayı
- [ ] Mağaza gereklilikleri: gizlilik politikası URL'si, hesap silme (hazır), veri güvenliği formu, ekran görüntüleri
- [ ] iOS derlemesi (Apple Developer hesabı, EAS) ve push bildirimleri için geliştirme derlemesi + FCM/APNs
