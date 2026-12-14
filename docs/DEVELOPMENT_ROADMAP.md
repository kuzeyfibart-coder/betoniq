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

## Milestone 03: Marka kimliği, yeni tasarım ve çok dil

**Durum: ✅ Tamamlandı (2026-11-30), kabul bekliyor.** Kapsam ve kriterler: `docs/milestones/MILESTONE_03_TASLAK.md` (bölüm 4.1).

- Yön C "Mühendislik Zekâsı", "Numune & grafik" simgesi, dayanım eğrisi imza öğesi (`docs/BRAND.md`).
- Web ve mobil bütün ekranlar fotoğraflı yeni tasarımda; beton ikon seti, başlangıç rehberi, boş durum çizimleri.
- Türkçe + İngilizce: web, mobil, e-postalar, yasal taslaklar (`docs/I18N.md`).

## Yol haritası (2026-11-30'da yeniden sıralandı)

Modüller **betonun yolculuğu** sırasıyla yapılır: malzeme girer → beton üretilir ve sevk edilir → şantiyede numune alınır → laboratuvarda kırılır → sonuç değerlendirilir. Her modül bir öncekinin kaydını kullanır; bir kırım sonucundan geriye doğru numune → sevkiyat → reçete → malzeme partisine kadar iz sürülebilir.

**Satış en sonda:** bütün menüler açılmadan uygulama mağazaya çıkmaz (kullanıcı deneme süresinde sistemi baştan sona görebilmeli; Google Play minimum işlevsellik kuralı).

| Milestone | Modül | Özet | Taslak |
| --- | --- | --- | --- |
| **M04** | Malzeme | Malzeme tanımları (agrega, çimento, katkılar, su, lif); elek analizi ve metilen mavisi (birinci öncelik); nem, yoğunluk/su emme, yığın yoğunluğu | `MILESTONE_04_TASLAK.md` |
| **M05** | Beton reçeteleri ve sevkiyat | Reçeteler (TS 802), müşteri ve şantiye, irsaliye/sevkiyat kaydı | yazılacak |
| **M06** | Numune ve taze beton | Şantiyede numune alma, çökme/sıcaklık/hava, numune setleri, kür takibi; mobil "Numune al" | yazılacak |
| **M07** | Laboratuvar ve kırım | 7/28 gün kırım takvimi, sonuç girişi ve dayanım hesabı (`packages/calculations`), uygunluk değerlendirmesi, cihaz ve kalibrasyon; mobil "Kırım" | yazılacak |
| **M08** | Kalite ve raporlar | DÖF (uygunsuz sonuçtan otomatik, telefonda görünür), PDF deney raporları (şirket logosu, renkleri ve uygunluk kararı); EBİS kapsam dışı bırakıldı | büyük ölçüde tamam |
| **M09** | Google Play'de satış | Web panelinin yayını, EAS ile Android sürümü, RevenueCat abonelik, kapalı test, mağaza sayfası | `MILESTONE_09_TASLAK.md` |

### Menü yapısı (hedef)

| Bölüm | Menüler | M |
| --- | --- | --- |
| Genel | Panel | - |
| 1. Malzeme | Malzemeler, Elek analizi, Metilen mavisi, Diğer agrega deneyleri | M04 |
| 2. Üretim | Beton reçeteleri, Sevkiyatlar, Müşteriler ve şantiyeler | M05 |
| 3. Numune | Numune alma, Kür takibi | M06 |
| 4. Laboratuvar | Kırım takvimi, Kırım sonuçları, Uygunluk değerlendirmesi, Cihazlar ve kalibrasyon | M07 |
| 5. Kalite | DÖF, Raporlar | M08 |
| Yönetim | Ekip, Tesisler, Şirket ayarları, Abonelik, Profil | mevcut |

- **Rol bazlı görünürlük:** Laborant Malzeme, Numune ve Laboratuvar bölümlerini görür. Saha operatörü yalnızca Numune'yi görür. Üretim operatörü Malzeme ve Sevkiyatlar bölümlerini görür. Kalite müdürü ve yönetici hepsini görür.
- **Mobil alt sekmeler:** Panel, Numune al, Kırım, Profil. Masa başı işler (reçete, tedarikçi, rapor) webde kalır.

### Satış öncesi karar bekleyenler (M09)

1. **Deneme süresi:** sahip 3-4 gün istedi; öneri 7 gün + hazır örnek veri içeren tanıtım şirketi (kullanıcı 28 günlük döngüyü ilk dakikada görebilsin).
2. **Paket:** tek "sınırsız" paket mi, tesis sayısına göre planlar mı?
