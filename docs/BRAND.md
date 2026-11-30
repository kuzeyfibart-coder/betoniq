# BetonIQ marka rehberi

**Yön C — "Mühendislik Zekâsı".** Ayrıntılı sunum: `docs/design/marka-c.html`.

## Simge ve logo

- **Simge "Numune & grafik":** lacivert zemin üzerinde silindir numune (camgöbeği üst yüz) ve yükselen limon çizgi.
- **Kaynak dosyalar:** `brand/*.svg`. PNG'ler `node scripts/render-brand.mjs` ile üretilir. Elle PNG düzenlenmez.
- **Kelime işareti:** "Beton" + camgöbeği "IQ", Space Grotesk 700. Alt slogan: *Betonunuzun zekâsı.*

## İmza öğe: dayanım eğrisi

Betonun 28 gün içinde dayanım kazanmasını anlatan eğri: ilk günlerde hızlı yükselir, 28 güne doğru yatışır. 7. ve 28. gün noktaları işaretlidir. Simgedeki yükselen limon çizgiyle aynı fikirdir.

- **Nerede:** Her sayfanın üstündeki fotoğraf bandının alt kenarında, giriş ve kurulum ekranlarındaki fotoğrafın altında (web ve mobil).
- **Hareket:** Web'de sayfa açılınca bir kez çizilir. "Hareketi azalt" ayarı açıksa sabit durur.
- **Kural:** Süs olarak çoğaltılmaz. Sayfa başına bir tane olur.

## Tasarım kuralları

- **Etiketler:** Büyük harfle yazılmaz, cümle düzeninde yazılır.
- **Bilgi satırları:** "A · B · C" şeklinde birleştirilmez; her bilgi kendi satırında durur.
- **Sayılar:** Gerçek veridir (kullanıcı sayısı, kalan gün). Uydurma istatistik gösterilmez.
- **Etkileşim:** Düğmeler tıklanınca hafifçe basılır, bağlantılı kartlar üzerine gelince 2 px yükselir, fotoğraflar çerçevesinde %3 büyür.
- **Numaralı işaretler:** Yalnızca gerçekten sıralı adımlarda kullanılır (kurulum adımları, abonelik alma adımları).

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
| `pompa-gunbatimi` | Gün batımında beton pompası bomu ve ustalar (siluet) | Abonelik bandı (web + mobil) | Yuheng Ouyang | https://unsplash.com/photos/Js03-hENuCI |
| `dokum-donati` | Donatı üzerine dökülen taze beton, yakın çekim | Web panel karşılama ve Profil bandı, mobil ana ekran üst kart | d c | https://unsplash.com/photos/jOqPbUzv-PY |
| `dokum-oluk` | Oluktan akan taze beton, ustanın botları | Mobil kayıt ekranı | Samuel Cruz | https://unsplash.com/photos/m7JngCMSQvc |
| `ayak-beton` | Taze betonun içinde çalışan ustanın bacakları | "Saha kontrol" kartı (web + mobil), mobil "hesap oluşturuldu" ekranı | d c | https://unsplash.com/photos/YbWBs64I0cI |
| `ayak-doseme` | Döşeme dökümünde donatı üzerinde usta ayakları | Web Ekip bandı, mobil şifre sıfırlama ve Profil | d c | https://unsplash.com/photos/rnqRdfYyywM |
| `mikser-santiye` | Şantiyede transmikser (yukarıdan) | Web Tesisler bandı | CHUTTERSNAP | https://unsplash.com/photos/PF1daJne7lA |
| `beton-doku` | Gri beton yüzey dokusu | Web Şirket ayarları bandı | Colin Watts | https://unsplash.com/photos/PcmXTjoM84Q |

### B. Pexels fotoğrafları (lisansı belli)

**Pexels Lisansı** ile yayımlanmış ücretsiz fotoğraflar.
- **İzin verilen:** ticari kullanım ve düzenleme. Atıf zorunlu değildir.
- **Yasak olan:** fotoğrafı değiştirmeden satmak, kişileri kötü gösterecek şekilde kullanmak, ürün/hizmet onayı izlenimi vermek.

Lisans: https://www.pexels.com/license/. İndirme tarihi: 2026-11-30.

| Dosya | Konu | Nerede | Fotoğrafçı | Kaynak |
| --- | --- | --- | --- | --- |
| `kupler` | Üst üste yığılmış beton küp bloklar | "Numuneler" kartı, şirket seçimi ekranı (web + mobil) | Juan García | https://www.pexels.com/photo/40188545/ |
| `mikser-oluk` | Transmikser oluğundan akan taze beton, yakın çekim | "Uygunluk ve DÖF" kartı, şirket kurulumu ekranı (web + mobil) | Life Of Pix | https://www.pexels.com/photo/2469/ |
| `lab-sicaklik` | Taze betonun sıcaklığının dijital termometreyle ölçülmesi (yalnızca eller) | "Laboratuvar" kartı (web + mobil) | SÀI GÒN CÔNG TY CP SẢN XUẤT - THƯƠNG MẠI | https://www.pexels.com/photo/31945566/ |

### C. Sahibin yapay zekâyla ürettiği görseller

Sahip tarafından Google Gemini ile üretildi (2026-11-30). Google, kullanıcının ürettiği görseller üzerinde sahiplik iddia etmez; kullanım Google'ın üretken yapay zekâ kullanım koşullarına tabidir. Görselde gerçek bir marka logosu yoktur.

| Dosya | Konu | Nerede |
| --- | --- | --- |
| `giris-pompa` (dikey, 975 × 1104) | Gün batımında ayakları açık sarı beton pompası, şantiye | Telefon genişliğinde giriş, kayıt, şifre ekranları (web + mobil uygulama) |
| `giris-pompa-yatay` (yatay, 1376 × 768) | Aynı sahne; pompa sağda, solda boş gökyüzü | Geniş ekranda giriş, kayıt, şifre ekranları |


### Kaldırılan fotoğraflar

2026-11-29'da sahibin internetten bulduğu 4 fotoğraf geçici olarak kullanıldı. Kaynakları ve lisansları belli olmadığı için 2026-11-30'da kaldırıldı; yerlerine yukarıdaki lisansı belli benzerleri kondu.

**Kural:** kaynağı ve lisansı bu belgede yazılı olmayan hiçbir görsel uygulamaya girmez.

Tasarım sunumunda kullanılan diğer fotoğraflar: `docs/design/KAYNAKLAR.md`.

**Plan:** zamanla bütün fotoğrafların yerine sahibin kendi şantiye, pompa ve laboratuvar fotoğrafları konacak. Yeni fotoğraf eklenince bu tablolara satır eklenir.
