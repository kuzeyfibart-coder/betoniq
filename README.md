# BetonIQ

Hazır beton tesisleri ve bağımsız beton laboratuvarları için **beton kalite yönetim SaaS** platformu.

- **Android uygulaması**: Expo + React Native + TypeScript (Expo Router). Mimari iOS'a hazır.
- **Web yönetim paneli**: Next.js (App Router) + TypeScript, masaüstü öncelikli.
- **Arka uç**: Supabase (Auth, PostgreSQL, Storage, Row Level Security).
- **Dil**: Türkçe. **Çevrimdışı mod yok**: internet bağlantısı zorunludur.
- **EBİS**: Uygulamada EBİS ekranı yoktur ve resmi EBİS sistemiyle entegrasyon **yoktur**. (Veritabanındaki eski `ebis_records` tablosu duruyor; arayüzde kullanılmıyor.)

> Durum: **Milestone 01: Temel altyapı.** Numune, laboratuvar, agrega, saha ve DÖF iş modülleri henüz geliştirilmedi; veritabanı şeması ve güvenlik modeli bunlar için hazır. Bkz. [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md).

## Depo yapısı

```
apps/mobile          Android uygulaması (Expo SDK 58, Expo Router, TS strict)
apps/admin           Web yönetim paneli (Next.js 16, Tailwind CSS 4)
packages/shared      Roller, yetkiler, Türkçe etiketler, tasarım tokenları, DB tipleri
packages/validation  Ortak zod şemaları (ortam değişkenleri, giriş, şirket ayarları)
packages/db-tests    Migration + RLS + çok kiracılı izolasyon testleri (Vitest + PGlite)
supabase/            config.jsonc, migrations/, seed.sql
docs/                Mimari, veritabanı, güvenlik, yol haritası
```

Paket yöneticisi: **npm workspaces** (npm ≥ 10, Node ≥ 20.19; geliştirmede Node 22 LTS önerilir, bkz. `.nvmrc`).

## Kurulum

```powershell
npm install
```

### Ortam değişkenleri

Örnek dosya: [.env.example](.env.example). Gerçek değerleri **kopyalara** yazın; bu dosyalar git tarafından yok sayılır.

| Dosya | Değişkenler |
| --- | --- |
| `apps/admin/.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` |
| `apps/mobile/.env` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `EXPO_PUBLIC_PASSWORD_RESET_URL` |
| (opsiyonel) kabuk | `TEST_DATABASE_URL`: DB testlerini gerçek bir Postgres'e karşı çalıştırmak için |

İstemcilere **yalnızca** publishable (`sb_publishable_…`) veya eski `anon` anahtar verilir. `service_role` / `sb_secret_…` anahtarları istemci ortamında tespit edilirse uygulama başlamaz (`packages/validation/src/env.ts`).

### Veritabanı

Yerel Supabase (Docker gerekir):

```powershell
npm run db:start
```

```powershell
npm run db:reset
```

`db:reset` tüm `supabase/migrations/*.sql` dosyalarını sırayla uygular ve `seed.sql`'i çalıştırır. Uzak projeye uygulamak için:

```powershell
npx supabase link --project-ref <proje-ref>
```

```powershell
npm run db:push
```

Şema değiştikten sonra TypeScript tiplerini yeniden üretin (yerel stack çalışırken):

```powershell
npm run db:types
```

İlk şirketin ve yöneticinin oluşturulması: [supabase/seed.sql](supabase/seed.sql) içindeki adımlar.

## Geliştirme komutları

| Komut | Açıklama |
| --- | --- |
| `npm run dev:admin` | Web paneli: http://localhost:3000 |
| `npm run dev:mobile` | Expo geliştirme sunucusu |
| `npm run android` | Android emülatör / cihazda aç |
| `npm run build:admin` | Web paneli production build |
| `npm run typecheck` | Tüm paketlerde TypeScript kontrolü |
| `npm run lint` | ESLint (admin: eslint-config-next, mobile: eslint-config-expo) |
| `npm test` | Birim + veritabanı testleri |
| `npm run test:db` | Sadece RLS / tenant izolasyon testleri |
| `npm run check` | typecheck + lint + test |

Native modül eklendiğinde (ör. `expo-secure-store`) Expo Go yerine **development build** gerekir:

```powershell
cd apps/mobile; npx expo run:android
```

veya EAS ile: `npx eas-cli@latest build --profile development --platform android`.

## Testler

`npm run test:db`, gerçek migration dosyalarını gömülü **PGlite** (WASM PostgreSQL) üzerinde, Supabase'in `auth`/`storage` şemalarını taklit eden küçük bir şim ile çalıştırır. Docker gerektirmez. Kapsam: kendi şirketine erişim, başka şirkete erişim denemeleri, devre dışı üyelik, çoklu şirket üyeliği, yetkisiz kayıt oluşturma/değiştirme, tesis kısıtı, müşteri görüntüleyici kapsamı, numune numaralandırma, sonuç revizyonları, audit log değiştirilemezliği, storage izolasyonu. Ayrıntı: [docs/SECURITY.md](docs/SECURITY.md#testler).

Aynı testleri gerçek bir yerel Supabase veritabanına karşı çalıştırmak için (yalnızca **atılabilir** veritabanı):

```powershell
$env:TEST_DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:54322/postgres'; npm run test:db
```

## Dokümantasyon

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): uygulama mimarisi
- [docs/DATABASE.md](docs/DATABASE.md): şema, ilişkiler, veri kuralları
- [docs/SECURITY.md](docs/SECURITY.md): çok kiracılı güvenlik, RLS, roller, audit
- [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md): milestone durumu ve sonraki adımlar
