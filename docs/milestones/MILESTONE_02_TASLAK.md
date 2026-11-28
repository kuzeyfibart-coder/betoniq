# BetonIQ — Milestone 02 (TASLAK)

## Kullanıcı, tesis ve platform yönetimi

> **Durum:** Taslak. Onaylanmadan uygulamaya geçilmez. "Karar bekleyenler" bölümündeki sorular yanıtlandıktan sonra kesinleşir.

---

## 1. Amaç

Milestone 01'de kurulan altyapı üzerine, BetonIQ'nun **gerçek müşterilere açılabilmesi için gereken yönetim katmanını** eklemek:

- BetonIQ sahibi (platform yöneticisi) yeni müşteri şirketlerini SQL'e girmeden açabilmeli.
- Şirket yöneticisi kendi personelini e-postayla davet edip rollerini ve tesis erişimlerini yönetebilmeli.
- Tesisler panelden eklenip düzenlenebilmeli.
- Davet ve şifre sıfırlama e-postaları gerçekten çalışmalı.

İş modülleri (numune, laboratuvar, agrega, saha, DÖF, raporlama) **bu milestone'un kapsamında değildir.**

---

## 2. Kapsam

### 2.1 Platform yöneticisi

**Veritabanı**

- `private.platform_admins (user_id uuid primary key references auth.users, created_at, note)`
  - `private` şemasında durur; Data API'ye açık değildir.
  - Kayıtlar yalnızca SQL ile (migration veya Studio) eklenir. Arayüzden platform yöneticisi atanamaz.
- `private.is_platform_admin() returns boolean`
  - `SECURITY DEFINER`, `search_path = ''`, yalnızca `auth.uid()` için cevap verir.
- RPC'ler (`public`, `SECURITY DEFINER`, içeride `is_platform_admin()` kontrolü, yalnızca `authenticated`'a `EXECUTE`):

| RPC | Ne yapar |
| --- | --- |
| `platform_list_companies()` | Şirket adı, türü, durumu, açılış tarihi, aktif üye sayısı, tesis sayısı. **Şirket iş verisi döndürmez.** |
| `platform_create_company(name, type, plant_name, plant_code)` | Şirket + ayarlar + numaralandırma + ilk tesis. Platform yöneticisini şirkete üye **yapmaz**. |
| `platform_set_company_status(company_id, status, reason)` | `active` / `suspended` / `archived`. Gerekçe zorunlu, audit log'a yazılır. |

**İlke:** Platform yöneticisi şirketleri yönetir ama **müşterinin iş verisini (numune, sonuç, DÖF vb.) göremez.** RLS politikalarında platform yöneticisi için istisna yoktur. Destek gerekiyorsa müşteri onu açıkça davet eder.

**Mevcut `create_company` RPC'si:** Şu an giriş yapmış herkes şirket açabiliyor. Bu RPC ya kaldırılacak ya da yalnızca platform yöneticisine açılacak (bkz. Karar 2).

**Web**

- `/platform` bölümü. Yalnızca platform yöneticisi görür; diğer kullanıcılar 404 alır.
- Şirket listesi: arama, durum filtresi, üye ve tesis sayıları.
- **Yeni şirket** formu: şirket bilgileri, ilk tesis ve ilk yöneticinin e-postası. Kaydedince ilk yöneticiye davet gider (bkz. 2.2).
- Şirket detayında askıya alma, arşivleme ve yeniden etkinleştirme. Her biri onay penceresi ve gerekçe ister.

### 2.2 Kullanıcı daveti

**Akış**

1. Yönetici, **Ekip → Davet et** ekranında e-posta, rol ve isteğe bağlı tesis kısıtını girer.
2. Web sunucusu, kullanıcının oturum token'ıyla `invite-member` Edge Function'ını çağırır.
3. Fonksiyon şunları yapar:
   - Çağıranın token'ını doğrular ve şirkette `members.manage` yetkisi olduğunu **veritabanından** kontrol eder. Bu kontrol kullanıcının kendi istemcisiyle yapılır, RLS'e tabidir.
   - Rol kurallarını uygular (bkz. Karar 3): yalnızca `company_admin` başka bir `company_admin` atayabilir; `customer_viewer` bu milestone'da davet edilemez.
   - E-posta Auth'ta yoksa `auth.admin.inviteUserByEmail` çağırır. **`service_role` anahtarı yalnızca bu adımda ve yalnızca Edge Function ortamında kullanılır.**
   - Üyeliği `status = 'invited'` ile **kullanıcının kendi istemcisiyle** ekler. Böylece RLS ve audit log normal şekilde çalışır.
   - Tesis kısıtı seçildiyse `membership_plants` satırlarını ekler.
4. Yeni kullanıcı e-postadaki bağlantıyla web'de **şifresini belirler** (`/auth/confirm` → `/set-password`).
5. Mevcut kullanıcı (başka bir şirkette zaten hesabı olan) e-posta değil, giriş yaptığında **bekleyen davet** görür.
6. Davetli, şirket seçim ekranında **Kabul et** dediğinde `accept_invitation(membership_id)` RPC'si üyeliği `active` yapar. Bu RPC yalnızca davetin sahibi için çalışır.

**Kurallar**

- Davetler 7 gün geçerlidir (`invited_at` + 7 gün). Süresi geçen davet kabul edilemez; yönetici **yeniden gönder** diyebilir.
- Yönetici bekleyen daveti iptal edebilir. Kayıt silinmez, `disabled` yapılır ve gerekçe yazılır.
- Şirket başına günlük davet sınırı uygulanır (öneri: 50). Amaç kötüye kullanımı ve e-posta itibarını korumak.
- Aynı e-postaya aynı şirketten ikinci davet gönderilemez. Bunu mevcut `unique (company_id, user_id)` kısıtı zaten sağlıyor.

### 2.3 Üyelik ve rol yönetimi (web)

**Ekip** sayfası (`members.manage` yetkisiyle düzenlenir, diğer personel yalnızca görür):

- Liste: ad, e-posta, rol, durum (davetli / aktif / devre dışı), tesis kısıtı, son giriş.
- **Rol değiştirme.** Mevcut kural korunur: şirketteki son aktif yönetici düşürülemez.
- **Devre dışı bırakma ve yeniden etkinleştirme.** Gerekçe zorunlu; erişim anında kesilir (M01'de test edildi).
- **Tesis kısıtı düzenleme.** Hiç tesis seçilmezse tüm tesisler erişilebilir (M01 davranışı).
- Kullanıcı kendi rolünü yükseltemez ve kendini devre dışı bırakamaz.

### 2.4 Tesis yönetimi (web)

**Tesisler** sayfası (`plants.manage` yetkisi):

- Liste, ekleme ve düzenleme: ad, kod, adres, il, ilçe, telefon.
- **Arşivleme:** `is_active = false`. Arşivlenen tesis yeni kayıtlarda seçilemez, geçmiş kayıtlarda görünmeye devam eder.
- **Tesis kodu oluşturulduktan sonra değiştirilemez.** Numaralandırmada ve raporlarda kullanılacağı için tetikleyiciyle korunur.
- Şirketin son aktif tesisi arşivlenemez.

### 2.5 E-posta altyapısı (SMTP)

- Supabase Auth'a özel bir SMTP sağlayıcısı bağlanır (öneri: **Resend**). Ayarlar `config.jsonc` içinde tutulur, şifre ortam değişkeninden okunur ve `supabase config push` ile yüklenir. Anahtar depoya girmez.
- M01'de hazırlanan `supabase/templates/recovery.html` yüklenir. Şifre sıfırlama böylece cihazlar arasında da çalışır.
- Türkçe **davet** şablonu eklenir (`supabase/templates/invite.html`).
- Gönderen adresi, BetonIQ'ya ait doğrulanmış bir alan adından olur (bkz. Karar 1).

### 2.6 Şirket ayarlarına küçük eklemeler

- **Logo yükleme.** Özel `company-assets` bucket'ına PNG, JPEG veya WebP (en fazla 2 MB, SVG kabul edilmez). Yol `<company_id>/logo-<zaman>.png`. Logo imzalı URL ile web kenar çubuğunda ve mobilde gösterilir.
- **Numaralandırma ayarları ekranı.** Numune ve DÖF için ön ek, biçim ve hane sayısı ayarlanır, canlı önizleme gösterilir. Sayaçlar ekrandan değiştirilemez (M01'deki sütun yetkisi korunur).

### 2.7 Mobil

- Şirket seçim ekranında **bekleyen davetler** ve **Kabul et** düğmesi.
- Profil ekranında rol ve tesis kısıtı (salt okunur).
- Şirket logosu (varsa) üst bölümde gösterilir.
- Üyelik devre dışı kalınca veya şirket askıya alınınca kullanıcı açıklayıcı bir Türkçe mesajla şirket seçimine yönlendirilir.

---

## 3. Kapsam dışı

- `customer_viewer` daveti ve müşteri portalı. Müşteri kayıtları ve kuralları netleşince ele alınacak.
- Faturalandırma, abonelik ve kullanıcı sayısı limitleri.
- SSO, iki adımlı giriş (MFA) zorunluluğu, sosyal girişler.
- Platform yöneticisinin müşteri verisini görmesi ("destek modu").
- Numune, laboratuvar, agrega, saha kontrol, DÖF, raporlama ve EBİS ekranları.
- Native Android build ve Play Store yayını. Ayrı bir operasyon milestone'unda ele alınması önerilir.

---

## 4. Güvenlik kuralları

- `service_role` anahtarı **yalnızca** Edge Function ortam değişkeninde bulunur. Web, mobil ve depo asla görmez.
- Edge Function'da yetki kontrolü, çağıranın kendi token'ıyla ve veritabanı fonksiyonlarıyla yapılır. İstemciden gelen rol veya şirket bilgisine güvenilmez.
- Gizli anahtarla yapılan tek işlem Auth kullanıcısı oluşturmak/davet etmektir. Üyelik kayıtları kullanıcının istemcisiyle yazılır.
- Platform RPC'leri `is_platform_admin()` kontrolü olmadan hiçbir şey yapmaz. `anon` rolüne `EXECUTE` yetkisi verilmez.
- Yeni tablo ve sütunlar migration içinde **açık GRANT** ile yetkilendirilir (M01'de öğrenilen ders).
- Tüm davet, rol, durum ve tesis değişiklikleri audit log'a yazılır.
- Kayıtlar kalıcı silinmez; iptal ve arşiv durum alanlarıyla yapılır.

---

## 5. Testler

Milestone 01'deki PGlite test paketi genişletilir:

1. **Platform yöneticisi**
   - Platform yöneticisi olmayan kullanıcı `platform_*` RPC'lerini çağıramaz.
   - Platform yöneticisi, üyesi olmadığı şirketin iş verisini (numune, sonuç, audit) okuyamaz.
   - Şirket askıya alınınca o şirketin tüm üyelerinin erişimi anında kesilir.
2. **Davet**
   - `members.manage` yetkisi olmayan kullanıcı davet ekleyemez.
   - Kalite müdürü `company_admin` atayamaz.
   - Davetli üyelik, kabul edilmeden erişim vermez.
   - Kullanıcı yalnızca kendi davetini kabul edebilir; süresi geçmiş davet kabul edilemez.
   - Başka bir şirketin tesisi tesis kısıtı olarak eklenemez (bileşik FK).
3. **Rol ve üyelik**
   - Kullanıcı kendi rolünü yükseltemez ve kendini devre dışı bırakamaz.
   - Son aktif yönetici düşürülemez (M01 testi korunur).
4. **Tesis**
   - Tesis kodu değiştirilemez; son aktif tesis arşivlenemez.
5. **Edge Function**
   - Yetki kontrolü, rol kuralları ve hata yanıtları için birim testleri.
   - Bulut test projesinde uçtan uca davet denemesi.

**Doğrulama:** `npm run check` (typecheck, lint, tüm testler) ve gerçek Supabase projesinde elle akış testi. Çalıştırılamayan her şey açıkça belgelenir.

---

## 6. Dokümantasyon

- `docs/SECURITY.md`: platform yöneticisi modeli, Edge Function ve `service_role` sınırı, davet güvenliği.
- `docs/DATABASE.md`: yeni tablolar, RPC'ler ve migration'lar.
- `docs/ARCHITECTURE.md`: Edge Function katmanı ve davet akış şeması.
- `docs/OPERATIONS.md` (yeni):
  - SMTP kurulumu, Edge Function dağıtımı ve gizli anahtar yönetimi.
  - İlk platform yöneticisinin nasıl ekleneceği.
- `docs/DEVELOPMENT_ROADMAP.md`: M02 tamamlanma kriterleri.

---

## 7. Tamamlanma kriterleri

| # | Kriter |
| --- | --- |
| 1 | Platform yöneticisi panelden yeni şirket açabiliyor; ilk yöneticiye davet gidiyor |
| 2 | Platform yöneticisi şirketi askıya alıp yeniden açabiliyor; iş verisini göremiyor |
| 3 | Şirket yöneticisi personel davet edebiliyor; yeni kullanıcı şifresini belirleyip giriş yapabiliyor |
| 4 | Mevcut bir kullanıcı ikinci şirketin davetini web ve mobilde kabul edebiliyor |
| 5 | Rol değiştirme, devre dışı bırakma ve tesis kısıtı panelden yönetilebiliyor |
| 6 | Tesis ekleme, düzenleme ve arşivleme çalışıyor; kod değiştirilemiyor |
| 7 | Şifre sıfırlama e-postası cihazlar arasında çalışıyor |
| 8 | Logo yüklenip web ve mobilde görünüyor |
| 9 | Yeni testler yazıldı ve geçiyor; mevcut testler bozulmadı |
| 10 | `service_role` anahtarı hiçbir istemci kodunda ve depoda bulunmuyor |
| 11 | Dokümantasyon güncel |

---

## 8. Karar bekleyenler

1. **E-posta alan adı.** BetonIQ için bir alan adınız var mı (örneğin `betoniq.com.tr`)?
   - SMTP sağlayıcıları başkalarına e-posta göndermek için doğrulanmış bir alan adı ister.
   - Alan adı yoksa davetler yalnızca sizin adresinize gidebilir; gerçek davet testi yapılamaz.
2. **Şirket açma yetkisi.** Yeni şirketi yalnızca platform yöneticisi mi açsın? Öneri: evet. Mevcut `create_company` RPC'si kapatılır.
3. **Yönetici atama.** Yalnızca `company_admin` başka bir `company_admin` atayabilsin mi? Öneri: evet.
4. **Davet süresi ve sınırı.** 7 gün ve şirket başına günde 50 davet uygun mu?
5. **Tesis kodu.** Oluşturulduktan sonra kilitlensin mi? Öneri: evet.
6. **Test ve canlı ortam ayrımı.** Mevcut Supabase projesi test ortamı olarak kalsın, gerçek müşteriler için ayrı bir canlı proje açılsın mı? Öneri: evet, ama canlı projeyi ilk müşteriden hemen önce açmak yeterli.

---

## 9. Riskler

- **Edge Function dağıtımı.** Bu makinede Docker yok. Kurulu Supabase CLI'da `functions deploy --use-api` seçeneği var; fonksiyonlar Docker olmadan sunucu tarafında paketlenir. Ancak fonksiyonu yerelde çalıştırmak (`functions serve`) Docker ister, bu yüzden uçtan uca testler bulut test projesinde yapılacak.
- **E-posta teslimi.** Alan adının SPF/DKIM kayıtları doğru yapılmazsa davetler spam klasörüne düşebilir.
- **Ücretsiz plan sınırları.** Supabase ücretsiz planında Edge Function çağrı ve e-posta limitleri vardır. Test için yeterli; canlı kullanım için plan yükseltmesi değerlendirilmeli.
