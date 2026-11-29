# Geliştirme Yol Haritası

## Milestone 01: Temel altyapı, veritabanı mimarisi ve güvenlik

**Durum: ✅ Kabul edildi (2026-11-28).**

| # | Tamamlanma kriteri | Durum |
| --- | --- | --- |
| 1 | Depo yapısı oluşturuldu | ✅ npm workspaces monorepo |
| 2 | Android projesi başlatıldı | ✅ Expo SDK 58; typecheck + lint temiz; `expo export --platform android` ile JS bundle (Hermes) üretildi. ⚠️ Emülatör/cihazda native build denenmedi. |
| 3 | Web projesi başlatıldı | ✅ Next.js 16; typecheck + lint temiz; `next build` başarılı; `/login` render ve oturumsuz yönlendirme elle doğrulandı |
| 4 | Uygulamalar Supabase projesine bağlanabiliyor | ✅ Web: gerçek Supabase projesinde giriş, şirket seçimi, şirket ayarları ve profil kaydı doğrulandı (audit log kayıtları oluştu). Mobil (Expo Go, Android): giriş, otomatik şirket seçimi ve profil güncelleme gerçek Supabase'te doğrulandı. |
| 5 | Migration'lar oluşturuldu | ✅ 6 migration dosyası, bulut projeye `db push` ile uygulandı |
| 6 | RLS politikaları uygulandı | ✅ Tüm tablolarda |
| 7 | Tenant izolasyon testleri yazıldı ve çalıştırıldı | ✅ PGlite üzerinde çalıştırıldı (gerçek Supabase'te değil) |
| 8 | Ortam değişkenleri dokümante edildi | ✅ `.env.example`, README |
| 9 | Dokümantasyon | ✅ README + docs/ |
| 10 | Kritik tip/lint hatası yok | ✅ |

### Durum (2026-11-28)

- **Git**: kuruldu, depo başlatıldı.
- **Supabase**: bulut proje bağlandı (`supabase link`), 6 migration uygulandı, Auth ayarları `config push` ile yüklendi (açık kayıt kapalı, şifre ≥ 10 + harf/rakam, yönlendirme adresleri). İlk şirket ve yönetici oluşturuldu.
- **Doğrulanmadı**: şifre sıfırlama e-postası ve storage (logo) yükleme uçtan uca; e-posta şablonu ücretsiz planda SMTP olmadan değiştirilemiyor (bkz. SECURITY.md).
- **Docker**: yok; `supabase start` / `db reset` ve gerçek Postgres'te `test:db` çalıştırılmadı.
- **Android native build**: `npx expo run:android` / EAS build denenmedi.

### Milestone 01'i kapatmak için yapılacaklar

1. Git kurup depoyu başlatın, ilk commit.
2. Supabase projesi oluşturun → `supabase link` → `npm run db:push`.
3. `apps/admin/.env.local` ve `apps/mobile/.env` dosyalarını doldurun.
4. Studio'dan bir kullanıcı oluşturup `create_company` ile ilk şirketi açın (bkz. `supabase/seed.sql`).
5. Web'de giriş → şirket seçimi → ayarlar kaydetme; mobilde giriş → şirket seçimi → profil.
6. Şifre sıfırlama e-posta şablonunu güncelleyin (bkz. SECURITY.md).
7. `npm run db:types` ile tam tip dosyasını üretin.
8. Docker varsa: `$env:TEST_DATABASE_URL=…; npm run test:db` ile testleri gerçek Supabase'e karşı da koşturun.

## Milestone 02: Self-servis kayıt, deneme süresi ve ekip yönetimi

**Durum: ✅ Kabul edildi (2026-11-29).** Yazılım dışı açık iş: yasal metinlerin hukukçu incelemesi. Kapsam: `docs/milestones/MILESTONE_02_TASLAK.md`.

| # | Tamamlanma kriteri | Durum |
| --- | --- | --- |
| 1 | Web/mobil kayıt + e-posta doğrulama | ✅ Kodlandı. ⚠️ Gerçek e-postayla uçtan uca denenmedi (SMTP yok; Supabase'in hazır servisi yalnızca ekip üyelerine gönderir) |
| 2 | Kurulum sihirbazı, deneme başlangıcı | ✅ Veritabanı testli; web ve mobil ekranlar hazır |
| 3 | Deneme bitince salt okunur mod (DB seviyesinde) | ✅ Testli |
| 4 | Personel daveti, şifre belirleme | ✅ Gerçek e-postayla uçtan uca doğrulandı (2026-11-29): davet e-postası geldi, davetli şifre belirledi, üyelik otomatik kabul edildi (laboratuvar teknisyeni, aktif), audit kaydı oluştu |
| 5 | Mevcut kullanıcının davet kabulü (web + mobil) | ✅ Testli (DB), ekranlar hazır |
| 6 | Rol, devre dışı bırakma, tesis kısıtı | ✅ |
| 7 | Tesis ekleme/düzenleme/arşivleme, plan sınırı | ✅ Testli |
| 8 | Hesap silme (web + mobil), kayıtlar korunur | ✅ DB testli, Edge Function bulutta |
| 9 | Gizlilik, koşullar, KVKK sayfaları (taslak) | ✅ Veri sorumlusu adı eklendi. Hukukçu incelemesi ve internette yayın (barındırma) bekliyor |
| 10 | E-postalar gerçek alan adından | ✅ Resend + Natro DNS, alan adı doğrulandı, Türkçe şablonlar yüklendi - gerçek şifre sıfırlama e-postası Türkçe olarak bildirim@kuzeyfibart.com adresinden geldi (2026-11-29) |
| 11 | Testler | ✅ 70 DB + 10 doğrulama testi |
| 12 | service_role istemcide yok; harici ödeme yönlendirmesi yok | ✅ |
| 13 | Dokümantasyon | ✅ OPERATIONS.md eklendi |

**Elle test (2026-11-28, gerçek Supabase):** Web - ekip listesi, tesis ekleme/arşivleme ve son tesis engeli, abonelik sayfası, salt okunur mod bandı (deneme geçici olarak bitirilerek), CSV dışa aktarma, logo yükleme (özel depolama, herkese açık erişim 400) ✅. Mobil (Expo Go) - giriş, şirket seçimi, abonelik ekranı, profil ✅. Şifre sıfırlama bağlantısı farklı tarayıcıda açılınca çalışmıyordu; implicit akışa geçilerek düzeltildi (gerçek e-postayla yeniden denenmedi - saatlik e-posta sınırı).

**Hesap silme (elle, gerçek Supabase):** test hesabı web panelinden silindi; profil anonimleşti (ad "Silinmiş kullanıcı", e-posta/telefon boş), üyelik "Hesap silindi" ile kapandı, Auth kullanıcısı soft-delete edildi, şirket kayıtları ve audit geçmişi korundu ✅.

**Bot koruması:** Cloudflare Turnstile web ve mobil giriş/kayıt/şifre sıfırlamada; Supabase CAPTCHA açık, token'sız istekler reddediliyor ✅ (Chrome ve telefonda elle doğrulandı).

**Deneme bitiş hatırlatmaları:** pg_cron her gün 06:00 UTC; 7/3/1 gün kala ve bitişte yöneticilere Türkçe e-posta (Resend HTTP API, anahtar Vault'ta `resend_api_key`). Gerçek gönderim doğrulandı (2026-11-29, Resend 200) ✅.

Ertelenenler: logo yükleme mobilde (görüntüleme web'de).

## Sonraki milestone önerileri

İş modeli: self-servis SaaS. Firmalar kendileri kayıt olur; şirket yöneticisi aboneliği mobil uygulamadan **Google Play / App Store uygulama içi abonelikle** satın alır. Abonelik şirkete bağlanır, tüm personel web ve mobilde kullanır.

1. **Self-servis kayıt, deneme süresi ve ekip yönetimi** (taslak: `docs/milestones/MILESTONE_02_TASLAK.md`): açık kayıt + kurulum sihirbazı, deneme süresi ve abonelik durumu (salt okunur mod), davet akışı, rol ve tesis yönetimi, gerçek e-posta, hesap silme, yasal sayfalar.
1. **Marka kimliği, yeni tasarım ve çok dil** (M03, taslak: `docs/milestones/MILESTONE_03_TASLAK.md`): simge/logo/renk/yazı tipi, beton dünyasından görsellerle yeniden tasarım (web + mobil), Türkçe + İngilizce.
1. **Google Play'de satış** (M04, taslak: `docs/milestones/MILESTONE_04_TASLAK.md`): web panelinin barındırılması, EAS ile Android sürümü, RevenueCat ile Google Play abonelikleri ve webhook, kapalı test ve mağaza sayfası, canlı ortam hazırlığı.
2. **Numune modülü**: mobilde numune alma (irsaliye/proje seçimi, saha ölçümleri, specimen üretimi), numune listesi ve geçmiş, numaralandırma ayarları ekranı.
3. **Laboratuvar modülü**: kırım planı (7/28 gün), sonuç girişi, sürümlü hesaplama kütüphanesi (`packages/calculations`, `compressive_strength@1.0.0` vb.), onay akışı, revizyon görüntüleme.
4. **Cihaz ve kalibrasyon**: kalibrasyon takvimi, sertifika yükleme, bildirimler.
5. **Agrega ve saha kontrol** modülleri.
6. **DÖF**: uygunsuzluk açma (sonuçtan otomatik öneri), düzeltici faaliyet takibi.
7. **Raporlama**: logo yükleme, şablon düzenleyici, sunucu tarafı PDF üretimi (`report_runs`, imzalı URL).
8. **Manuel EBİS takibi** ekranları.
9. **Müşteri portalı**: `customer_viewer` için onaylı sonuçları görme kuralları.
10. **Operasyon**: CI (typecheck/lint/test + gerçek Postgres'te db-tests), hata izleme, yedekleme/geri yükleme prosedürü, iOS build.
