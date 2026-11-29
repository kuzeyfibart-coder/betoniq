# BetonIQ marka rehberi

**Yön C — "Mühendislik Zekâsı".** Ayrıntılı sunum: `docs/design/marka-c.html`.

## Simge ve logo

- **Simge "Numune & grafik":** lacivert zemin üzerinde silindir numune (camgöbeği üst yüz) ve yükselen limon çizgi.
- **Kaynak dosyalar:** `brand/*.svg`. PNG'ler `node scripts/render-brand.mjs` ile üretilir. Elle PNG düzenlenmez.
- **Kelime işareti:** "Beton" + camgöbeği "IQ", Space Grotesk 700. Alt slogan: *Betonunuzun zekâsı.*

## Renkler

| Ad | Değer | Kullanım |
| --- | --- | --- |
| Gece mavisi 900 | `#0D1B2A` | Kenar menü, koyu yüzeyler, metin |
| Gece mavisi 700 | `#1B3A5C` | İkincil koyu yüzey |
| Camgöbeği 500 | `#21C4C4` | Ana düğme, vurgu, odak halkası |
| Camgöbeği 600 | `#0F7C80` | Beyaz zemin üzerinde metin bağlantıları (AA kontrast) |
| Limon 400 | `#C8F04A` | Yalnızca öne çıkan veri (grafik çizgisi, "uygun" sonucu) |
| Buz 100 | `#EEF4F8` | Sayfa zemini |
| Arduvaz 500 | `#5F7487` | İkincil metin |

Belirteçlerin kaynağı: web `apps/admin/src/app/globals.css` (`@theme`) ve mobil `packages/shared/src/theme.ts`. İkisi aynı değerleri taşır.

## Yazı tipi

- **Başlıklar:** Space Grotesk (500 / 700)
- **Metin ve formlar:** Inter (400 / 500 / 600)
- **Sayılar:** tablolarda `tabular-nums`

## Fotoğraf dili

- **Konular:** gerçek beton işi. Döküm anı (yakın çekim), beton pompası, transmikser, laboratuvar.
- **İnsan:** ustalar yüzleri görünmeden; ayaklar, eller, siluetler. Kimlik ve izin sorunu doğmaz, odak işte kalır.
- **Logo:** pompa ve mikserlerde marka logosu öne çıkan fotoğraflar seçilmez.
- **Okunabilirlik:** fotoğrafların üzerine lacivert degrade bindirilir, metin her zaman okunur kalır.
- **Boyut:**
  - Web: `apps/admin/public/img/*.webp`, en fazla 1800 px genişlik; `next/image` ayrıca optimize eder.
  - Mobil: `apps/mobile/assets/images/photos/*.jpg`, en fazla 1080 px genişlik.

## Uygulamada kullanılan fotoğraflar

### A. Unsplash fotoğrafları (lisansı belli)

**Unsplash Lisansı** ile yayımlanmış ücretsiz fotoğraflar (Unsplash+ değil).
- **İzin verilen:** ticari kullanım. Atıf zorunlu değildir ama takdir edilir.
- **Yasak olan:** fotoğrafı değiştirmeden tek başına satmak, rakip bir görsel hizmeti kurmak.

Lisans: https://unsplash.com/license. İndirme tarihi: 2026-11-29.

| Dosya | Konu | Nerede | Fotoğrafçı | Kaynak |
| --- | --- | --- | --- | --- |
| `pompa-gunbatimi` | Gün batımında beton pompası bomu ve ustalar (siluet) | Web ve mobil giriş ekranı | Yuheng Ouyang | https://unsplash.com/photos/Js03-hENuCI |
| `dokum-donati` | Donatı üzerine dökülen taze beton, yakın çekim | Web panel karşılama, mobil ana ekran üst kart | d c | https://unsplash.com/photos/jOqPbUzv-PY |
| `dokum-oluk` | Oluktan akan taze beton, ustanın botları | Mobil kayıt ekranı | Samuel Cruz | https://unsplash.com/photos/m7JngCMSQvc |
| `ayak-beton` | Taze betonun içinde çalışan ustanın bacakları | Mobil "hesap oluşturuldu" ekranı | d c | https://unsplash.com/photos/YbWBs64I0cI |
| `ayak-doseme` | Döşeme dökümünde donatı üzerinde usta ayakları | Mobil şifre sıfırlama ekranı | d c | https://unsplash.com/photos/rnqRdfYyywM |

### B. Sahibin sağladığı fotoğraflar (⚠️ lisans doğrulanmalı)

2026-11-29'da sahip tarafından verildi. Kaynakları ve kullanım hakları henüz belgelenmedi. Düşük çözünürlüklüdür (500–750 px), bu yüzden yalnızca kart boyutunda kullanılır.

> ⚠️ **Mağazaya çıkmadan önce (Milestone 04):** her biri için şunlardan biri belgelenmeli. Aksi halde lisanslı bir fotoğrafla değiştirilmeli.
> - Sahibin kendi çekimi,
> - satın alınmış stok lisansı,
> - ticari kullanıma açık ücretsiz bir kaynak.
>
> İnternetten bulunan görseller genellikle telif hakkı altındadır.

| Dosya | Konu | Nerede | Kaynak / lisans |
| --- | --- | --- | --- |
| `numune-kupler` | Küp beton numuneleri | "Numuneler" kartı (web + mobil) | ⚠️ belirtilecek |
| `lab-kup-eldiven` | Eldivenle küp numunenin cihaza yerleştirilmesi | "Laboratuvar" kartı (web + mobil) | ⚠️ belirtilecek |
| `saha-botlar` | Mikser oluğundan döküm, ustanın botları | "Saha kontrol" kartı (web + mobil) | ⚠️ belirtilecek |
| `dokum-oluk-yakin` | Oluktan akan taze beton, yakın çekim | "Uygunluk ve DÖF" kartı (web + mobil) | ⚠️ belirtilecek |

Tasarım sunumunda kullanılan diğer fotoğraflar: `docs/design/KAYNAKLAR.md`.

**Plan:** zamanla bütün fotoğrafların yerine sahibin kendi şantiye, pompa ve laboratuvar fotoğrafları konacak. Yeni fotoğraf eklenince bu tablolara satır eklenir.
