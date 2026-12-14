# Veritabanı

PostgreSQL 17 (Supabase). Tüm değişiklikler sürüm kontrollü migration dosyalarıyla yapılır: `supabase/migrations/`.

| Migration | İçerik |
| --- | --- |
| `…0100_foundation_access.sql` | `private` şeması, genel tetikleyiciler, roller, `companies`, `plants`, `profiles`, `memberships`, `membership_plants`, `company_settings`, yetki kataloğu ve rol matrisi, erişim yardımcı fonksiyonları |
| `…0200_operations_samples_lab.sql` | `customers`, `projects`, `deliveries`, `number_sequences`, `samples`, `sample_specimens`, `sample_events`, `devices`, `test_methods` (+ global metotlar), `test_sessions`, `test_results`, `test_result_revisions` |
| `…0300_aggregate_field_quality_system.sql` | `aggregate_sources`, `aggregate_tests`, `field_inspections`, `nonconformities`, `corrective_actions`, `documents`, `report_templates`, `report_runs`, `ebis_records`, `notifications`, `audit_logs`, silme korumaları, audit tetikleyicileri |
| `…0400_rls_policies_grants.sql` | Tüm tablolarda RLS politikaları, ayrıcalıklar, sütun bazlı yetkiler |
| `…0500_storage_rpc.sql` | Özel storage bucket'ları ve politikaları, `create_company`, `my_companies`, `my_permissions` RPC'leri |
| `…0700_self_service_subscriptions_team.sql` | Self-servis: `company_subscriptions` (deneme/abonelik), salt okunur mod, plan sınırları, tesis kuralları, davet kuralları ve RPC'leri, hesap silme, şirket kapatma |
| `…0600_explicit_table_grants.sql` | Tablo yetkilerinin açıkça verilmesi (yeni Supabase projeleri tabloları varsayılan olarak Data API'ye açmaz) ve 0400 kısıtlarının yeniden uygulanması |

Yeni migration: `npm run db:new-migration -- <ad>`. **Uygulanmış bir migration dosyası değiştirilmez**; düzeltmeler yeni migration ile yapılır.

**Her yeni tablo yetkilerini açıkça vermelidir.** 2026 sonrası açılan Supabase projelerinde `public` şemasındaki yeni tablolar `authenticated`/`service_role` rollerine otomatik `SELECT/INSERT/UPDATE/DELETE` yetkisi almaz; migration'da `GRANT … TO authenticated, service_role` yazılmazsa uygulama `permission denied for table …` hatası verir. Test şimi (`packages/db-tests/src/shim/supabase-shim.sql`) bu varsayılanı taklit eder, bu yüzden eksik yetki testlerde yakalanır.

## Genel kurallar

- **Birincil anahtar**: her tabloda `uuid` (`gen_random_uuid()`); yalnızca `permissions` (metin anahtar) ve `role_permissions` (bileşik anahtar) referans tablolarıdır.
- **Zaman**: tüm zaman damgaları `timestamptz` (UTC saklanır). Takvim günleri (`planned_on`, `transaction_date`, `calibration_due_on`) `date`'tir. Şirket saat dilimi `company_settings.timezone` (varsayılan `Europe/Istanbul`).
- **Kiracı (tenant) sahipliği**: kiracıya ait her satırda `company_id NOT NULL`. Tesis bazlı kayıtlarda `plant_id`.
- **Şirketler arası ilişki engeli**: kiracı tablolarında `UNIQUE (company_id, id)` bulunur ve çocuk tablolar **bileşik yabancı anahtar** kullanır: `FOREIGN KEY (company_id, customer_id) REFERENCES customers (company_id, id)`. A şirketine ait bir numune, B şirketinin müşterisine veritabanı seviyesinde bağlanamaz. Proje-müşteri tutarlılığı için `(company_id, customer_id, project_id)` üçlü anahtarı kullanılır.
- **`company_id` değiştirilemez**: `private.stamp_row()` tetikleyicisi, satırın başka kiracıya taşınmasını engeller.
- **Kim/ne zaman**: `created_at`, `updated_at`, `created_by`, `updated_by` tetikleyiciyle doldurulur; istemci `created_by` değerini taklit edemez.
- **Silme politikası**: kritik kayıtlar kalıcı silinemez (`tg_00_no_hard_delete`), veritabanı sahibi için bile. Yerine `deleted_at`/`deleted_by` (arşiv), `status = 'cancelled'` veya `status = 'invalidated'` kullanılır. Kullanıcı referansları `ON DELETE RESTRICT`'tir: geçmişi olan bir kullanıcı silinemez, üyeliği devre dışı bırakılır.
- **Kontrol kısıtları**: durum alanları, beton sınıfı (`C30/37`), kıvam sınıfı (`S1–S5`), vergi no, renk kodları, metin uzunlukları vb. `CHECK` ile doğrulanır.

## Şema özeti

### Şirket ve erişim

| Tablo | Not |
| --- | --- |
| `companies` | Kiracı. `company_type`: `ready_mix_plant` / `independent_lab`. `status` yalnızca platform tarafından değiştirilir. |
| `plants` | Tesis / şube. `(company_id, code)` benzersiz. |
| `profiles` | `auth.users` ile 1:1, kayıtta tetikleyiciyle oluşur; e-posta auth'tan senkronlanır. |
| `memberships` | Kullanıcı–şirket–rol. Yalnızca `status = 'active'` erişim verir. `customer_viewer` için `customer_id` zorunlu. Şirkette en az bir aktif yönetici kalmak zorunda. |
| `membership_plants` | Opsiyonel tesis kısıtı (satır yoksa tüm tesisler). |
| `company_settings` | Görünen ad, logo, iletişim, rapor markalama. Şirketle birlikte otomatik oluşur. |
| `permissions`, `role_permissions` | Yetki kataloğu ve rol matrisi (global referans veri). |

### Müşteri ve operasyon

`customers` → `projects` (şantiye; yapı ruhsatı, yapı denetim firması) → `deliveries` (irsaliye; tesis, beton sınıfı, m³, plaka).

### Numune yönetimi

```
samples (numune SETİ)
 ├── sample_specimens   (tekil küp / silindir / karot)
 ├── test_sessions      (deney oturumu: 7 gün, 28 gün …)
 │     └── test_results (tekil ölçüm; isteğe bağlı olarak bir specimen'a bağlı)
 │           └── test_result_revisions (değişiklik öncesi anlık görüntüler)
 ├── sample_events      (yalnızca eklemeli geçmiş)
 └── ebis_records       (manuel EBİS takibi)
```

- **Kaynak**: `source_type = internal | external`. Dış kaynaklı numunelerde `external_source_name` zorunlu (bağımsız laboratuvara gelen numuneler, dış laboratuvarda test edilenler).
- **Numaralandırma**: `number_sequences` (kapsam: `sample`, `nonconformity`). Biçim belirteçleri `{PREFIX} {YYYY} {YY} {SEQ}`, dolgu uzunluğu, yıllık sıfırlama. Tesise özel satır şirket geneli satırı geçersiz kılar. `sample_no` boş bırakılırsa tetikleyici üretir (ör. `NMN-2026-00001`); satır kilidiyle eşzamanlı güvenlidir.
- **Geçmiş**: numune oluşturma, durum değişiklikleri, specimen ekleme, deney oturumu ve EBİS kayıtları `sample_events`'e tetikleyiciyle yazılır. Kullanıcılar yalnızca `note` olayı ekleyebilir.

### Laboratuvar

- `test_methods`: `company_id IS NULL` satırlar BetonIQ'nun global metotlarıdır (TS EN 12390-3 basınç dayanımı, TS EN 12350-2 slump, TS EN 12350-6/7, TS EN 933-1, TS EN 1097-6). Şirketler kendi metotlarını ekleyebilir. `raw_schema` beklenen ham alanları, `calculation_method` + `calculation_version` hesaplama yöntemini tanımlar.
- `test_results`: **ham ölçümler** `raw_measurements` (jsonb) içinde, **hesaplanan değerler** `calc_value`, `calc_unit`, `calc_details` alanlarında ayrı tutulur. Hesaplanan değer varsa `calculation_method`, `calculation_version`, `calculated_at` zorunludur.
- **Revizyonlar**: ölçüm/hesap/durum alanlarındaki her değişiklikte eski satır `test_result_revisions`'a yazılır ve `revision_no` artar. Kesinleşmiş (`final`) bir sonucu değiştirmek için `change_reason` zorunludur; gerekçe revizyon kaydına taşınır. Sonuçlar silinemez, `invalidated` yapılır (`invalidation_reason` zorunlu).
- **Onay**: `test_sessions.status = 'approved'` yalnızca `lab.approve` yetkisiyle.
- `devices`: kalibrasyon aralığı, son/sonraki kalibrasyon tarihleri, sertifika dokümanı.

### Agrega, saha, kalite

- `aggregate_sources`, `aggregate_tests` (ham/hesaplanan ayrımı ve hesap sürümü burada da var; `conformity`).
- `field_inspections` (saha ölçümleri jsonb, konum, sonuç).
- `nonconformities` (DÖF; kaynak türü, numune/sonuç/saha/agrega bağlantıları, ciddiyet, kök neden, otomatik `nc_no`), `corrective_actions` (sorumlu, termin, doğrulama).

### Sistem

- `documents`: storage nesnelerinin meta verisi; yol `<company_id>/…` ile başlamak zorunda.
- `report_templates`, `report_runs`: markalı rapor altyapısı (şablon sürümü + anlık görüntü).
- `ebis_records`: **arayüzden kaldırıldı, tablo eski kayıtlar için duruyor**; eskiden yalnızca manuel EBİS takibi (`sample_id`, `ebis_reference`, `transaction_type`, `transaction_date`, `status`, `notes`, `created_by`). Resmi EBİS entegrasyonu yoktur ve bu tablo böyle bir bağlantı iddia etmez.
- `notifications`: kullanıcıya özel bildirimler (yalnızca `read_at` güncellenebilir).
- `audit_logs`: yalnızca eklemeli denetim kaydı (bkz. SECURITY.md).

### Abonelik ve salt okunur mod (Milestone 02)

- `company_subscriptions`: her şirket için bir satır; şirket açılınca **7 günlük deneme** başlar. Alanlar: `plan` (`trial`, `plant_1`, `plant_3`, `unlimited`), `status` (`trialing`, `active`, `past_due`, `canceled`, `expired`), `trial_ends_at`, `current_period_end`, `grace_ends_at`, `max_plants`, `max_members`, `ever_paid`, mağaza alanları. İstemciler **yalnızca okuyabilir**; değişiklikleri sunucu (M03'te mağaza webhook'u) yapar.
- `private.is_company_writable(company)`: deneme süresi içinde, aktif/iptal edilmiş ama ödenmiş dönem içinde veya gecikmede ek süre içindeyse `true`.
- `permissions.requires_subscription`: operasyonel yazma yetkileri (numune, laboratuvar, DÖF, doküman, rapor, EBİS …) abonelik gerektirir. `private.company_ids_with_permission()` bu kuralı uygular; bu yardımcıyı kullanan **tüm yazma politikaları, storage politikaları ve numaralandırma** tek noktadan salt okunur moda geçer. Okuma, ekip/tesis/ayar yönetimi ve audit okuma açık kalır.
- Plan sınırları tetikleyicilerle: aktif tesis sayısı (`max_plants`), davetli+aktif kullanıcı sayısı (`max_members`).
- Bir kullanıcı, ödeme yapılmış bir şirketi olmadan ikinci bir deneme şirketi açamaz.

### Tesis ve üyelik kuralları

- Tesis kodu oluşturulduktan sonra değiştirilemez; şirketin son aktif tesisi arşivlenemez.
- Davet: `status = 'invited'`, 7 gün geçerli (`invitation_expires_at`), şirket başına 24 saatte en fazla 50 davet; davetli üyelik kabul edilene kadar erişim vermez.
- `company_admin` rolünü yalnızca bir `company_admin` verebilir; kullanıcı kendi rolünü değiştiremez ve kendini devre dışı bırakamaz.

### Hesap silme

`prepare_account_deletion()` profili anonimleştirir (`full_name = 'Silinmiş kullanıcı'`, e-posta/telefon/unvan silinir, `deleted_at`) ve aktif şirketlerdeki üyelikleri kapatır; ardından `delete-account` Edge Function'ı Auth kullanıcısını soft-delete eder. Kalite kayıtları anonim profile bağlı kalır. Aktif bir şirketin tek yöneticisi hesabını silemez.

## RPC'ler

| Fonksiyon | Açıklama |
| --- | --- |
| `create_company(name, type, plant_name?, plant_code?)` | Şirket + ayarlar + numaralandırma + (opsiyonel) ilk tesis; çağıran `company_admin` olur. |
| `my_companies()` | Kullanıcının aktif üyelikleri (RLS altında). |
| `my_permissions(company_id)` | Kullanıcının o şirketteki yetkileri (arayüz ipucu; salt okunur modu yansıtır). |
| `my_subscription(company_id)` | Plan, durum, deneme/dönem sonu, yazılabilirlik, sınırlar ve kullanım. |
| `my_invitations()` | Kullanıcının bekleyen davetleri. |
| `accept_invitation(membership_id)` / `decline_invitation(membership_id)` | Daveti kabul / ret (yalnızca davetin sahibi). |
| `company_members(company_id)` | Ekip listesi (son giriş ve tesis kısıtı dahil; yalnızca şirket personeli). |
| `prepare_account_deletion()` | Hesap silmenin veritabanı adımı. |
| `close_company(company_id, reason)` | Şirketi kapatır (arşiv) ve aboneliği iptal eder; yalnızca `company.manage`. |
