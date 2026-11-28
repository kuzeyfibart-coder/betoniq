# Güvenlik

## Tehdit modeli (özet)

- Bir kiracının kullanıcısı **başka bir kiracının** verisini okumamalı, değiştirmemeli, kendi verisine bağlayamamalıdır.
- Bir kullanıcı **rolünün izin vermediği** işlemi yapamamalıdır (istemci değiştirilmiş olsa bile).
- Devre dışı bırakılmış üyelik veya askıya alınmış şirket **anında** erişimi kesmelidir.
- Laboratuvar sonuçlarının ve denetim geçmişinin **izlenebilirliği** korunmalıdır.
- Gizli anahtarlar istemcilere **asla** ulaşmamalıdır.

İstemcilerin (mobil uygulama, tarayıcı) tamamen saldırgan kontrolünde olabileceği varsayılır; bu yüzden tüm kararlar PostgreSQL'de verilir.

## Row Level Security

- `public` şemasındaki **her tabloda RLS açıktır** (test ile doğrulanır). Politika yoksa erişim yoktur.
- Politikalar `authenticated` rolüne yazılır. `anon` rolünün hiçbir tabloya ve RPC'ye yetkisi yoktur.
- Kalıp: `company_id IN (SELECT private.<yardımcı>())`

| Yardımcı (`private` şeması) | Döndürdüğü |
| --- | --- |
| `active_company_ids()` | Aktif üyeliği olan, aktif şirketler |
| `staff_company_ids()` | Aynısı, `customer_viewer` hariç |
| `company_ids_with_permission(p)` | Rolü `p` yetkisini veren şirketler |
| `accessible_plant_ids()` | Erişilebilir tesisler (`membership_plants` kısıtı dahil) |
| `customer_scope()` | `customer_viewer` için (şirket, müşteri) çiftleri |
| `visible_profile_ids()` | Kendisi + personeli olduğu şirketlerin üyeleri |

Neden bu yapı:

- **Özyineleme yok**: yardımcılar `SECURITY DEFINER` olduğu için `memberships` tablosunu sahibinin haklarıyla okur; `memberships` politikası kendini çağırmaz.
- **Performans**: küme döndüren alt sorgu satır başına değil, sorgu başına bir kez değerlendirilir.
- **Güvenli tanım**: tüm `SECURITY DEFINER` fonksiyonlar `SET search_path = ''` ile tanımlıdır ve tüm nesneleri şema adıyla çağırır (test ile doğrulanır). Yardımcılar yalnızca `auth.uid()` için cevap verir; parametreyle başka kullanıcı sorgulanamaz.
- `private` şeması Data API'ye açık değildir; `PUBLIC`/`anon` için `EXECUTE` yetkisi kaldırılmıştır.

Alt tablolar (specimen, sonuç, revizyon, olay, EBİS, düzeltici faaliyet) ayrıca **üst kaydın görünürlüğünü** şart koşar (`EXISTS (SELECT 1 FROM samples …)`). Böylece tesis kısıtı ve müşteri kapsamı otomatik olarak alt kayıtlara da uygulanır.

## Roller ve yetkiler

Yetki matrisi `public.role_permissions` tablosundadır (kaynak gerçek). `packages/shared/src/permissions.ts` yalnızca arayüz için aynasıdır; ikisinin eşitliği test edilir.

| Yetki | Yön. | Kalite M. | Lab. Tek. | Saha Op. | Üretim Op. | Bağ. Lab. | Müşteri |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| company.manage / members.manage / plants.manage | ✓ | | | | | | |
| settings.manage | ✓ | ✓ | | | | | |
| customers.write / projects.write | ✓ | ✓ | | | | ✓ | |
| deliveries.write | ✓ | ✓ | | | ✓ | | |
| samples.write | ✓ | ✓ | ✓ | ✓ | | ✓ | |
| lab.write | ✓ | ✓ | ✓ | | | ✓ | |
| lab.approve | ✓ | ✓ | | | | | |
| devices.manage | ✓ | ✓ | ✓ | | | ✓ | |
| aggregate.write | ✓ | ✓ | ✓ | | | ✓ | |
| field.write | ✓ | ✓ | | ✓ | | | |
| quality.write | ✓ | ✓ | ✓ | ✓ | | ✓ | |
| documents.write | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | |
| reports.manage | ✓ | ✓ | | | | | |
| reports.run | ✓ | ✓ | ✓ | | | ✓ | |
| ebis.write | ✓ | ✓ | ✓ | | | ✓ | |
| audit.read | ✓ | ✓ | | | | | |

- Tüm aktif personel (müşteri görüntüleyici hariç) şirket verisini okuyabilir; yazma yetkiye bağlıdır.
- `customer_viewer`: yalnızca bağlı olduğu müşterinin `customers`, `projects`, `deliveries`, `samples` kayıtlarını görür. Laboratuvar, kalite, audit ve personel verisini göremez. Müşteri portalı kuralları (ör. yalnızca onaylı sonuçlar) sonraki milestone'dadır.
- `independent_lab_user`: bağımsız laboratuvar kiracısındaki laboratuvar personeli olarak yorumlanmıştır (müşteri/proje kaydı + laboratuvar yetkileri).
- Bir kullanıcı birden çok şirkete farklı rollerle üye olabilir; yetkiler şirket bazında değerlendirilir.

## Ek korumalar

- **Rol yükseltme**: üyelikleri yalnızca `members.manage` değiştirebilir; şirketteki son aktif yönetici düşürülemez/devre dışı bırakılamaz.
- **Sütun bazlı yetkiler**: `companies.status` (askıya alma) yalnızca platformdadır; `profiles.email` salt okunur; `notifications` yalnızca `read_at`; `number_sequences` sayaçları yalnızca numaralandırma fonksiyonuyla ilerler.
- **Silme**: kritik tablolarda `DELETE` yetkisi verilmez ve tetikleyici kalıcı silmeyi herkes için engeller.
- **Onay**: deney oturumunu `approved` yapmak `lab.approve` gerektirir (tetikleyici).
- **Storage**: `company-assets` ve `documents` bucket'ları **özeldir** (public değil). Yol `<company_id>/…` olmak zorunda; politikalar ilk klasörü kullanıcının şirketleriyle karşılaştırır. SVG logo kabul edilmez (script enjeksiyonu riski). Dosyalar imzalı URL ile sunulur.

## Self-servis ve abonelik (Milestone 02)

- **Açık kayıt** açıktır; e-posta doğrulaması zorunludur. Kayıt formu Cloudflare Turnstile'ı destekler (anahtarlar girildiğinde etkinleşir, bkz. OPERATIONS.md).
- **Salt okunur mod** veritabanında uygulanır (`requires_subscription` + `is_company_writable`); istemci atlatamaz. Abonelik tablosuna istemcilerin yazma yetkisi yoktur.
- **Deneme kötüye kullanımı:** kullanıcı başına tek deneme şirketi; plan sınırları tetikleyicilerle.
- **Ödeme yönlendirmesi yok:** satın alma yalnızca mağaza üzerinden (M03); web ve mobilde harici ödeme bağlantısı bulunmaz.

## Edge Functions ve service_role sınırı

- `service_role` anahtarı **yalnızca** Edge Function ortamındadır (Supabase otomatik sağlar). Web, mobil ve depo bu anahtarı görmez.
- Fonksiyonlar çağıranı `auth.getUser()` ile doğrular; yetki kontrolünü çağıranın kendi istemcisiyle veritabanında yapar (`my_permissions`).
- `invite-member`: service role yalnızca Auth kullanıcısı oluşturmak/aramak için kullanılır; **üyelik kayıtları çağıranın JWT'siyle yazılır**, böylece RLS, rol kuralları, plan ve davet sınırları ile audit log aynen uygulanır.
- `delete-account`: önce `prepare_account_deletion()` kullanıcı olarak çalışır (son yönetici kontrolü + anonimleştirme), sonra Auth kullanıcısı soft-delete edilir.
- Davet bağlantıları `/auth/callback` sayfasına döner; URL parçasındaki token'lar yalnızca oturum çerezine çevrilmek için tarayıcıda okunur ve adres çubuğundan hemen silinir.

## Audit log

- `audit_logs` kritik tablolardaki her `INSERT/UPDATE/DELETE` için tetikleyiciyle yazılır: şirket, kullanıcı (`auth.uid()`), veritabanı rolü, tablo, kayıt ID, işlem, önceki/yeni değerler (UPDATE'te yalnızca değişen alanlar), değişen alan listesi, zaman.
- Yalnızca eklemelidir: `UPDATE`, `DELETE` ve `TRUNCATE` tetikleyicilerle **herkes için** (veritabanı sahibi dahil) engellenir; `authenticated` rolünün yazma yetkisi yoktur.
- Okuma yalnızca `audit.read` yetkisiyle ve kendi şirketleri için.
- `company_id` için yabancı anahtar yoktur: denetim geçmişi kayıtlardan bağımsız yaşar.

## Anahtarlar ve ortam

- İstemcilerde yalnızca `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. `parsePublicSupabaseEnv` `sb_secret_…` anahtarlarını ve `role = service_role` içeren JWT'leri reddeder.
- `.env*` dosyaları git tarafından yok sayılır; depoda yalnızca `.env.example` bulunur.
- Mobil oturum tokenları Android Keystore destekli `expo-secure-store`'da (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`) tutulur; `allowBackup: false`.
- Web oturumu `@supabase/ssr` çerezleriyle; sunucuda kimlik `getUser()` / `getClaims()` ile doğrulanır (`getSession()` sunucuda güvenilmez).

## Kimlik doğrulama yapılandırması

- Self-servis: açık kayıt açık (`enable_signup: true`), e-posta doğrulaması zorunlu. Personel, şirket yöneticisi tarafından davet edilir.
- Şifre politikası: en az 10 karakter, harf + rakam (Supabase Auth ve `packages/validation` uyumlu).
- **Cihazlar arası şifre sıfırlama** (ör. mobilde istenip masaüstünde açılan bağlantı) için *Reset Password* şablonundaki bağlantı şu olmalıdır:
  `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/update-password`
  Şablon `supabase/templates/recovery.html` dosyasında hazırdır; `config.jsonc` içindeki `auth.email.template.recovery` bloğu açılıp `npx supabase config push` ile yüklenir.
  ⚠️ **Supabase ücretsiz planında özel SMTP tanımlanmadan e-posta şablonu değiştirilemez** (API `entitlement_required` döner). Şablon değişene kadar varsayılan PKCE akışı geçerlidir: web panelinden istenen sıfırlama, **aynı tarayıcıda** açılırsa çalışır (`/auth/confirm` `code` parametresini işler). Mobilden istenen sıfırlamanın masaüstünde açılması, şablon değişene kadar çalışmayabilir.
  Ayrıca Supabase'in varsayılan e-posta servisi düşük saatlik limitlidir ve yalnızca organizasyon ekip üyelerinin adreslerine gönderir; production için özel SMTP (ör. Resend, SendGrid) gereklidir.
- Production'da `site_url` ve `additional_redirect_urls` gerçek alan adına ayarlanmalıdır.

## Testler

`packages/db-tests` (Vitest + PGlite), production'a giden migration dosyalarının aynısını çalıştırır:

- `schema.test.ts`: tüm tablolar mevcut, her tabloda RLS açık, UUID anahtarlar, `timestamptz`, `anon` yetkisizliği, `SECURITY DEFINER` + `search_path`, private yardımcılara `anon` erişimi yok, rol matrisi = shared paket, silme/audit tetikleyicileri.
- `tenant-isolation.test.ts`:
  1. Kendi şirketine erişim (okuma, yazma, `created_by` taklit edilemez)
  2. Başka şirkete erişim (okuma/yazma/güncelleme/üyelik ekleme/storage/üyeliksiz kullanıcı/anon)
  3. Devre dışı üyelik (erişim yok, anında kesilme, askıya alınan şirket)
  4. Çoklu şirket üyeliği (şirket bazlı yetkiler, bileşik FK ile çapraz bağ engeli, kayıt taşıma engeli)
  5. Yetkisiz oluşturma/değiştirme (rol bazlı reddetme, rol yükseltme, son yönetici, şirket durumu, kalıcı silme, onay yetkisi)
  - Tesis kısıtı, müşteri görüntüleyici kapsamı, numune numaralandırma, olay geçmişi, sonuç revizyonları, EBİS kaydı, audit log.

- `self-service.test.ts` (Milestone 02): kayıt/koşul sürümü, deneme başlangıcı, tek deneme şirketi, abonelik tablosunun salt okunurluğu, süresi biten denemede okuma açık/yazma kapalı, gecikmede ek süre, numaralandırmanın da durması, tesis/kullanıcı plan sınırları, tesis kodu değişmezliği, son aktif tesis, davetin kabul edilmeden erişim vermemesi, davetin yalnızca sahibince ve süresi içinde kabulü, ret, rol kuralları, başka şirketin tesisiyle kısıt engeli, günlük davet sınırı, ekip listesinin yalnızca personele görünmesi, hesap silme anonimleştirmesi, son yönetici engeli, şirket kapatma.

### Doğrulanamayanlar (bu ortamda)

- Testler gerçek Supabase yerine PGlite + Supabase şimi üzerinde çalıştırıldı. Şim `auth.uid()`, rolleri ve `storage.objects` RLS'ini taklit eder; gerçek Supabase Storage API'si ve GoTrue davranışı test edilmedi. `TEST_DATABASE_URL` ile aynı testler gerçek yerel Supabase'e karşı çalıştırılabilir (Docker gerekir).
- `supabase db reset` / `supabase start` (Docker yok) ve uzak projeye `db push` yapılmadı.
