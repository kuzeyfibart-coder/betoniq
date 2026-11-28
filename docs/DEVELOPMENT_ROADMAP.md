# Geliştirme Yol Haritası

## Milestone 01: Temel altyapı, veritabanı mimarisi ve güvenlik

| # | Tamamlanma kriteri | Durum |
| --- | --- | --- |
| 1 | Depo yapısı oluşturuldu | ✅ npm workspaces monorepo |
| 2 | Android projesi başlatıldı | ✅ Expo SDK 58; typecheck + lint temiz; `expo export --platform android` ile JS bundle (Hermes) üretildi. ⚠️ Emülatör/cihazda native build denenmedi. |
| 3 | Web projesi başlatıldı | ✅ Next.js 16; typecheck + lint temiz; `next build` başarılı; `/login` render ve oturumsuz yönlendirme elle doğrulandı |
| 4 | Uygulamalar Supabase projesine bağlanabiliyor | ⚠️ İstemci yapılandırması ve ortam doğrulaması hazır; **gerçek bir Supabase projesi olmadığı için bağlantı doğrulanmadı** |
| 5 | Migration'lar oluşturuldu | ✅ 5 migration dosyası |
| 6 | RLS politikaları uygulandı | ✅ Tüm tablolarda |
| 7 | Tenant izolasyon testleri yazıldı ve çalıştırıldı | ✅ PGlite üzerinde çalıştırıldı (gerçek Supabase'te değil) |
| 8 | Ortam değişkenleri dokümante edildi | ✅ `.env.example`, README |
| 9 | Dokümantasyon | ✅ README + docs/ |
| 10 | Kritik tip/lint hatası yok | ✅ |

### Bu ortamda yapılamayanlar

- **Git**: makinede git kurulu değil; depo `git init` edilmedi.
- **Docker**: `supabase start` / `db reset` çalıştırılamadı.
- **Supabase projesi**: URL/anahtar yok; giriş, şifre sıfırlama e-postası, storage yükleme uçtan uca denenmedi.
- **Android native build**: `npx expo run:android` / EAS build denenmedi (Android SDK/emülatör kontrol edilmedi).

### Milestone 01'i kapatmak için yapılacaklar

1. Git kurup depoyu başlatın, ilk commit.
2. Supabase projesi oluşturun → `supabase link` → `npm run db:push`.
3. `apps/admin/.env.local` ve `apps/mobile/.env` dosyalarını doldurun.
4. Studio'dan bir kullanıcı oluşturup `create_company` ile ilk şirketi açın (bkz. `supabase/seed.sql`).
5. Web'de giriş → şirket seçimi → ayarlar kaydetme; mobilde giriş → şirket seçimi → profil.
6. Şifre sıfırlama e-posta şablonunu güncelleyin (bkz. SECURITY.md).
7. `npm run db:types` ile tam tip dosyasını üretin.
8. Docker varsa: `$env:TEST_DATABASE_URL=…; npm run test:db` ile testleri gerçek Supabase'e karşı da koşturun.

## Sonraki milestone önerileri

1. **Kullanıcı ve tesis yönetimi**: davet akışı (Edge Function, service role sunucu tarafında), üyelik/rol düzenleme ekranı, tesis CRUD, tesis kısıtı yönetimi.
2. **Numune modülü**: mobilde numune alma (irsaliye/proje seçimi, saha ölçümleri, specimen üretimi), numune listesi ve geçmiş, numaralandırma ayarları ekranı.
3. **Laboratuvar modülü**: kırım planı (7/28 gün), sonuç girişi, sürümlü hesaplama kütüphanesi (`packages/calculations`, `compressive_strength@1.0.0` vb.), onay akışı, revizyon görüntüleme.
4. **Cihaz ve kalibrasyon**: kalibrasyon takvimi, sertifika yükleme, bildirimler.
5. **Agrega ve saha kontrol** modülleri.
6. **DÖF**: uygunsuzluk açma (sonuçtan otomatik öneri), düzeltici faaliyet takibi.
7. **Raporlama**: logo yükleme, şablon düzenleyici, sunucu tarafı PDF üretimi (`report_runs`, imzalı URL).
8. **Manuel EBİS takibi** ekranları.
9. **Müşteri portalı**: `customer_viewer` için onaylı sonuçları görme kuralları.
10. **Operasyon**: CI (typecheck/lint/test + gerçek Postgres'te db-tests), hata izleme, yedekleme/geri yükleme prosedürü, iOS build.
