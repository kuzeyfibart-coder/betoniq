# Mimari

## Genel bakış

```
┌──────────────────────┐      ┌───────────────────────────┐
│ Android (Expo / RN)  │      │ Web paneli (Next.js)      │
│ - Expo Router        │      │ - App Router + Proxy      │
│ - SecureStore oturum │      │ - Server Actions / DAL    │
└──────────┬───────────┘      └─────────────┬─────────────┘
           │  publishable key + kullanıcı JWT (HTTPS)
           ▼                                ▼
┌──────────────────────────────────────────────────────────┐
│ Supabase                                                 │
│  Auth ── PostgREST (Data API) ── Storage (özel bucket)   │
│                 │                                        │
│           PostgreSQL + Row Level Security                │
│   (yetki kararları VERİTABANINDA verilir)                │
└──────────────────────────────────────────────────────────┘
```

Temel ilke: **yetkilendirme veritabanındadır.** İstemciler (mobil ve web) yalnızca publishable anahtarla ve kullanıcının JWT'siyle konuşur; her sorgu PostgreSQL RLS politikalarından geçer. Arayüzdeki yetki kontrolleri (buton gizleme vb.) yalnızca kullanıcı deneyimi içindir.

Hiçbir istemci `service_role` anahtarı kullanmaz. Auth yönetici işlemleri gerektiren akışlar Supabase Edge Function'larındadır (`supabase/functions/`): `invite-member` (personel daveti) ve `delete-account` (hesap silme). Fonksiyonlar çağıranın JWT'sini doğrular, yetkiyi veritabanında kontrol eder ve veri yazımlarını çağıranın istemcisiyle (RLS altında) yapar; gizli anahtar yalnızca Auth kullanıcısı oluşturma/silme için kullanılır.

## Self-servis akışlar (Milestone 02)

```
Kayıt (/kayit veya mobil "Hesap oluştur")
  → e-posta doğrulama → /auth/confirm (veya /auth/callback)
  → şirket yok + davet yok → kurulum sihirbazı (/onboarding, mobil create-company)
  → create_company(): şirket + ilk tesis + 14 gün deneme, kullanıcı company_admin
  → Ekip → Davet et → invite-member → davet e-postası
       yeni kullanıcı: /auth/callback → /set-password (şifre + ad, davet otomatik kabul)
       mevcut kullanıcı: şirket seçiminde "Daveti kabul et"
  → deneme biter → salt okunur mod (veritabanında) → abonelik (M03, mağaza içi)
```

## Monorepo

| Paket | Sorumluluk |
| --- | --- |
| `apps/mobile` | Android uygulaması. Expo SDK 58, React Native 0.88, Expo Router, React Compiler. |
| `apps/admin` | Web yönetim paneli. Next.js 16 (Cache Components + Partial Prefetching), Tailwind CSS 4. |
| `packages/shared` | Rol/yetki matrisi (DB'nin aynası), Türkçe etiketler, tasarım tokenları, Supabase tipleri. |
| `packages/validation` | zod şemaları: istemci ortam doğrulaması, giriş, şifre, şirket ayarları, profil. |
| `packages/db-tests` | Migration'ları PGlite üzerinde uygulayıp RLS'i test eden Vitest paketi. |

Paylaşılan paketler TypeScript kaynağı olarak tüketilir (derleme adımı yok): Next.js `transpilePackages`, Metro ise workspace paketlerini doğrudan çözümler.

## Mobil uygulama (`apps/mobile`)

```
src/app/_layout.tsx                kök: ortam kontrolü, AuthProvider, CompanyProvider, korumalı yığın
src/app/(auth)/login.tsx           giriş
src/app/(auth)/forgot-password.tsx şifre sıfırlama isteği
src/app/(app)/_layout.tsx          şirket seçilmeden sekmeler açılmaz (Stack.Protected)
src/app/(app)/select-company.tsx   şirket seçimi
src/app/(app)/(tabs)/index.tsx     panel (yer tutucu)
src/app/(app)/(tabs)/profile.tsx   profil, şirket değiştirme, abonelik, hesap silme, çıkış
src/app/(auth)/signup.tsx          self-servis kayıt
src/app/(app)/create-company.tsx   şirket kurulumu (deneme başlar)
src/app/(app)/subscription.tsx     abonelik durumu (satın alma M03)
src/lib/env.ts                     EXPO_PUBLIC_* doğrulaması (service_role reddedilir)
src/lib/supabase.ts                Supabase istemcisi, foreground'da token yenileme
src/lib/secure-storage.ts          oturumun Android Keystore'da (expo-secure-store) parçalı saklanması
src/providers/*                    oturum ve aktif şirket durumu
```

- **Navigasyon koruması**: `Stack.Protected` ile oturum yoksa yalnızca `(auth)`, şirket seçilmemişse yalnızca `select-company` erişilebilir.
- **Aktif şirket**: `my_companies()` RPC'si ile listelenir; son seçim `profiles.last_company_id` alanında saklanır (DB tetikleyicisi üyeliği doğrular). Tek şirket varsa otomatik seçilir.
- **Çevrimdışı**: desteklenmez; ağ hataları Türkçe mesajla gösterilir.
- **iOS**: `app.json` içinde `bundleIdentifier` tanımlı; ekranlar platform bağımsız (`NativeTabs` iOS'ta SF Symbols, Android'de Material ikonları kullanır).

## Web paneli (`apps/admin`)

```
src/proxy.ts                       oturum çerezini yeniler, oturumsuz isteği /login'e yönlendirir (iyimser kontrol)
src/lib/auth.ts                    Data Access Layer: getCurrentUser, requireActiveCompany, safeNextPath
src/lib/supabase/server.ts         istek bazlı Supabase istemcisi (çerezler, publishable key)
src/app/actions/*.ts               Server Actions: giriş/çıkış, şifre, şirket seçimi, ayarlar, profil
src/app/auth/confirm/route.ts      e-posta bağlantıları (token_hash ve PKCE code)
src/app/(auth)/*                   giriş, şifremi unuttum, yeni şifre
src/app/select-company             şirket seçimi (httpOnly çerez + profiles.last_company_id)
src/app/(dashboard)/*              kabuk (sidebar + üst bar, deneme/salt okunur bandı), panel, ekip, tesisler,
                                   şirket ayarları (logo, dışa aktarma, şirketi kapat), abonelik, profil (hesap silme)
src/app/(auth)/kayit, set-password self-servis kayıt, davetli kullanıcının şifre belirlemesi
src/app/onboarding                 şirket kurulum sihirbazı
src/app/auth/callback              URL parçasında token taşıyan e-posta bağlantıları (davet)
src/app/(legal)/*                  gizlilik, kullanım koşulları, KVKK (taslak)
src/lib/functions.ts               Edge Function çağrısı + hata mesajları
```

- **Cache Components**: oturuma bağlı her bileşen `<Suspense>` içinde akış olarak gelir; kabuk statik ön-render edilir (`◐ Partial Prerender`).
- **Aktif şirket çerezi** (`betoniq_company`) yalnızca bir ipucudur: her istekte `my_companies()` ile (RLS altında) yeniden doğrulanır. Geçersizse kullanıcı şirket seçimine yönlendirilir.
- **Açık yönlendirme koruması**: `next` parametresi yalnızca `/` ile başlayan göreli yollara izin verir.
- **Güvenlik başlıkları**: `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS (`next.config.ts`).

## Tasarım dili

Endüstriyel: grafit/beton grisi yüzeyler, emniyet-amber vurgu rengi (`#F59E0B`). Tokenlar `packages/shared/src/theme.ts` dosyasında tanımlı; web'de `globals.css` içindeki `@theme` bunların aynasıdır.

## Şirket markalama

`company_settings` (görünen ad, logo yolu, adres, iletişim, rapor başlığı/alt bilgisi, imza etiketleri, marka renkleri) ve `report_templates` (rapor türü bazlı şablon, sürüm, markalama JSON'u). `report_runs` üretim anındaki şablonun anlık görüntüsünü (`template_snapshot`) saklar; böylece eski raporlar yeniden üretilebilir. Logolar özel `company-assets` bucket'ında `<company_id>/…` yolunda tutulur. PDF üretici sonraki milestone kapsamındadır.
