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

Tamamı **Unsplash Lisansı** ile yayımlanmış ücretsiz fotoğraflardır (Unsplash+ değil). Lisans ticari kullanıma izin verir; atıf zorunlu değildir ama takdir edilir. Yasak olanlar:
- fotoğrafı değiştirmeden tek başına satmak,
- rakip bir görsel hizmeti kurmak.

Lisans metni: https://unsplash.com/license. İndirme tarihi: 2026-11-29.

| Dosya | Konu | Fotoğrafçı | Kaynak |
| --- | --- | --- | --- |
| `pompa-gunbatimi` | Gün batımında beton pompası bomu ve ustalar (siluet) | Yuheng Ouyang | https://unsplash.com/photos/Js03-hENuCI |
| `pompa-gokyuzu` | Gökyüzüne uzanan kırmızı pompa bomu | Lee Soo hyun | https://unsplash.com/photos/rtE9YFUdrnw |
| `dokum-oluk` | Oluktan akan taze beton, ustanın botları | Samuel Cruz | https://unsplash.com/photos/m7JngCMSQvc |
| `dokum-donati` | Donatı üzerine dökülen taze beton, yakın çekim | d c | https://unsplash.com/photos/jOqPbUzv-PY |
| `ayak-beton` | Taze betonun içinde çalışan ustanın bacakları | d c | https://unsplash.com/photos/YbWBs64I0cI |
| `ayak-doseme` | Döşeme dökümünde donatı üzerinde usta ayakları | d c | https://unsplash.com/photos/rnqRdfYyywM |
| `laboratuvar-cihaz` | Pres ve çekme cihazlarının bulunduğu laboratuvar | xing bowen | https://unsplash.com/photos/lD_jCagLrys |

Tasarım sunumunda kullanılan diğer fotoğraflar: `docs/design/KAYNAKLAR.md`.

**Plan:** zamanla bu fotoğrafların yerine sahibin kendi şantiye, pompa ve laboratuvar fotoğrafları konacak. Yeni fotoğraf eklenince bu tabloya satır eklenir.
