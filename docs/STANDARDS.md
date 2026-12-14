# Standartlar

BetonIQ'daki bütün laboratuvar, saha ve kalite işlemleri **TS (TS EN) standartlarına dayanır.** Bu belge hangi özelliğin hangi standarda ve maddeye dayandığını, hesaplarda hangi parametrelerin kullanıldığını ve bunların nasıl doğrulandığını kayıt altına alır.

## İlkeler

1. **Standart metni kopyalanmaz.** Standartlar TSE'nin telif hakkı altındadır. Kodda ve belgelerde yalnızca standardın **numarası, baskısı (yılı) ve madde numarası** referans verilir. Uygulamanın ihtiyaç duyduğu sınır değerler ve formüller parametre olarak tutulur.
2. **Her değer doğrulanır.** Bu belgedeki ⚠️ işaretli değerler geliştiricinin genel bilgisine dayanır. Sahip, elindeki lisanslı standart nüshasından kontrol edip onaylamadan hesaplamalarda kesin değer olarak kullanılmaz. Onaylanan değerler ✅ ile işaretlenir.
3. **Sürümlü hesaplama.** Her hesap yöntemi bir standart baskısına bağlıdır, örneğin `compressive_strength@TS-EN-12390-3:2019`. Standart değişince yeni sürüm eklenir. Eski kayıtlar hesaplandıkları sürümle saklanır; `test_results.calculation_method` ve `calculation_version` alanları bunun için var.
4. **Standart seti şirkete göre seçilebilir.** Varsayılan **TS EN** setidir. Global pazar için ileride başka setler eklenebilir (ör. ASTM). Rapor ve arayüz, kayda hangi standardın uygulandığını gösterir.
5. **Raporlarda atıf.** Sonuç raporlarında uygulanan standart ve baskısı yazılır.

## Standart haritası

Baskı bilgileri sahibin lisanslı nüshalarından alınmıştır (yerel klasör `2026 standartlar/`, git dışında; TSE telif hakkı). **M** sütunu modülün yapılacağı milestone'dur.

### Elimizdeki standartlar

| Alan | Standart (baskı) | BetonIQ'da kullanım | M |
| --- | --- | --- | --- |
| Agrega - gerekler | **TS 706 EN 12620+A1** (Nisan 2009; EN 12620+A1:2008) | Agrega kategorileri, kabul ve uygunluk | M04 |
| Agrega - yığın yoğunluğu | **TS EN 1097-3** (Nisan 1999) | Gevşek / sıkışık birim hacim kütlesi | M04 |
| Agrega - su içeriği | **TS EN 1097-5** (Nisan 2009) | Etüvde kurutma ile nem | M04 |
| Agrega - tane yoğunluğu ve su emme | **TS EN 1097-6** (Mart 2022; EN 1097-6:2022) | Yoğunluk ve su emme hesabı | M04 |
| Agrega - su emme yüksekliği | **TS EN 1097-10** (Ekim 2014) | İsteğe bağlı deney | M04 |
| Çimento | **TS EN 197-1** (Nisan 2012), **TS EN 197-2** (Temmuz 2020) | Çimento türleri ve dayanım sınıfları, kabul kaydı | M04 |
| Kimyasal katkılar | **TS EN 934-1** (Nisan 2009), **934-2+A1** (Nisan 2013), **934-3+A1**, **934-4**, **934-5**, **934-6** (Nisan 2019) | Katkı türleri ve kabul kaydı (beton için 934-2) | M04 |
| Mineral katkılar | **TS EN 450-1** uçucu kül (Nisan 2013), **TS EN 13263-1+A1** silis dumanı (Ocak 2011), **TS EN 15167-1** yüksek fırın cürufu (Aralık 2006) | Mineral katkı kabul kaydı | M04 |
| Lifler | **TS EN 14889-1** çelik, **14889-2** polimer (Aralık 2006) | Lif kabul kaydı | M04 |
| Beton karışım tasarımı | **TS 802** (Mart 2016) | Reçete hesabı ve kontrolü | M05 |
| Beton - TS EN 206 tamamlayıcısı | **TS 13515** (Mart 2025) | Ulusal kurallar: sınıflar, numune sıklığı, uygunluk | M05-M07 |
| Betonun hazırlanması, dökümü, bakımı | **TS 1247** (Aralık 2025) | Döküm ve kür kuralları, saha kontrolü | M06 |
| Taze beton - numune alma | **TS EN 12350-1** (Eylül 2019) | Şantiyede numune alma kaydı | M06 |
| Taze beton - çökme | **TS EN 12350-2** (Eylül 2019) | Kıvam ölçümü | M06 |
| Taze beton - sıkıştırılabilme | **TS EN 12350-4** (Eylül 2019) | Kıvam ölçümü (isteğe bağlı) | M06 |
| Taze beton - yayılma tablası | **TS EN 12350-5** (Eylül 2019) | Akıcı beton kıvamı | M06 |
| Taze beton - birim hacim kütlesi | **TS EN 12350-6** (Eylül 2019) | Yoğunluk | M06 |
| Taze beton - hava içeriği | **TS EN 12350-7** (Eylül 2019) | Hava miktarı | M06 |
| KYB - çökme yayılma, L kutusu, elekte ayrışma | **TS EN 12350-8** (Eylül 2019), **12350-10**, **12350-11** (Ocak 2011) | Kendiliğinden yerleşen beton deneyleri | M06 |
| Numune hazırlama ve kür | **TS EN 12390-2** (Eylül 2019) | Numune kalıbı, kür koşulları | M06 |
| Basınç dayanımı | **TS EN 12390-3** (Eylül 2019) | Kırım sonucu hesabı | M07 |
| Kalite yönetimi | **TS EN ISO 9001** (Ekim 2015) | DÖF, kayıt yönetimi | M08 |
| Betonarme tasarım | **TS 500** (Şubat 2000) | Doğrudan kullanılmıyor (bilgi amaçlı) | - |

### Elimizde olmayanlar

> **Karar (2026-11-30, sahip):** Bu standartlar temin edilmeyecek. Bu konulardaki hesaplar sektörde bilinen genel yöntemle yapılır (ör. elek analizinde geçen yüzde). Sınır değerleri sistem kendisi yazmaz; kullanıcı malzemenin beyanından veya kendi şartnamesinden girer. TS EN 206'ya dayanan kurallar (M05-M07) için TS 13515 ve sahibin saha bilgisi esas alınır; değerler yine sahibe onaylatılır.

| Standart | Neden gerekli | M |
| --- | --- | --- |
| **TS EN 206** (+A2) | Beton sınıfları, kıvam ve maruziyet sınıfları, uygunluk değerlendirmesi. TS 13515 bunu tamamlar ama yerine geçmez. | M05-M07 |
| **TS EN 933-1** | Elek analizi (granülometri) deney yöntemi | M04 |
| **TS EN 933-8** | Kum eşdeğeri | M04 |
| **TS EN 933-3 / 933-4** | Yassılık / şekil indeksi | M04 |
| **TS EN 1097-2** | Los Angeles (parçalanma direnci) | M04 |
| **TS EN 1008** | Beton karma suyu | M04 |
| **TS EN 12390-1**, **12390-7** | Numune boyutları, sertleşmiş beton yoğunluğu | M06-M07 |
| **TS EN ISO/IEC 17025** | Laboratuvar yeterliliği, kalibrasyon ve izlenebilirlik | M07 |
| **TS EN 12504-1**, **TS EN 13791** | Karot ve yerinde dayanım (ileride) | - |

## Hesaplamalarda kullanılacak parametreler (taslak)

> ⚠️ işaretli tüm değerler doğrulanacaktır.

### Basınç dayanımı (TS EN 12390-3)
- Dayanım: `fc = F / Ac` (F: kırılma yükü [N], Ac: yükleme yüzeyinin alanı [mm²]) → MPa. ⚠️
- Sonucun yuvarlanması: 0,1 MPa. ⚠️
- Yükleme hızı aralığı (cihaz kaydı için): 0,6 ± 0,2 MPa/s. ⚠️
- Kırılma şeklinin (uygun / uygun olmayan) kaydı.

### Numune boyutları (TS EN 12390-1)
- Küp: 150 mm (ayrıca 100 mm). Silindir: Ø150 × 300 mm. ⚠️
- Boyut toleransları kayıt edilebilir.

### Kıvam sınıfları (TS EN 206)
- Çökme: S1 10–40 mm, S2 50–90 mm, S3 100–150 mm, S4 160–210 mm, S5 ≥ 220 mm. ⚠️

### Dayanım sınıfları (TS EN 206)
- C8/10 … C100/115 (silindir/küp karakteristik dayanımları, MPa). ⚠️

### Uygunluk değerlendirmesi – basınç dayanımı (TS EN 206)
- **İlk üretim** (n = 3 sonuç): ortalama `fcm ≥ fck + 4`, tek sonuç `fci ≥ fck − 4` (MPa). ⚠️
- **Sürekli üretim** (n ≥ 15 sonuç): ortalama `fcm ≥ fck + 1,48·σ`, tek sonuç `fci ≥ fck − 4` (MPa). ⚠️
- Sürekli üretime geçiş koşulu ve σ'nın hesaplanma kuralları. ⚠️
- Bir deney sonucunun kaç numunenin ortalaması olduğu ve numuneler arası fark sınırı. ⚠️
- Numune alma sıklığı (ilk ve sürekli üretim, m³ ve gün bazında). ⚠️
- TS 13515'teki ulusal ek koşullar. ⚠️

## TS EN 206 ile doğrulanan değerler (2026-12-14)

Kaynak: sahibin Nevzat Bey klasöründeki **TS EN 206:2013+A1:2017** nüshası. Güncel **TS EN 206+A2:2021** elimizde olmadığı için bu doğrulama eski baskıyadır; A2 farkları teyit edilmelidir.

| Konu | Madde / Çizelge | Sonuç |
| --- | --- | --- |
| Çökme sınıfları S1–S5 aralıkları | Çizelge 3 | ✅ (A2:2021) |
| İlk üretim: 3 ardışık sonucun ortalaması ≥ fck + 4, tek sonuç ≥ fck − 4 | 8.2.1.3.1, 8.2.1.3.2 Yöntem A | ✅ (A2:2021) |
| Sürekli üretim: ≥ 15 sonuç, ortalama ≥ fck + 1,48σ, tek sonuç ≥ fck − 4; değerlendirme dönemi kuralları | 8.2.1.3.2 Yöntem B | ✅ (A2:2021) |
| σ doğrulama oran sınırları (n = 15…35) | Çizelge 19 | ✅ (A2:2021); sayılar kodda henüz yok |
| Teslim noktasında kıvam toleransı (±10 mm, ilk boşaltma ±20 mm) | Çizelge 21 | ✅ (A2:2021); kodda uygulanmıyor |
| Hedef değerli kıvam toleransları | Çizelge 23 | ✅ (A2:2021); kodda yok |
| Numune sıklığı: başlangıçta ilk 50 m³ için 3 numune, sonra FPC belgeliyse her 200 m³ veya 3 imalat günü, belgesiz her 150 m³ veya her imalat günü; sürekli üretimde her 400 m³ veya 5 imalat günü veya takvim ayı; ikisinden fazla numune veren sıklık seçilir | Çizelge 17 | ✅ (A2:2021); kodda yok |
| Beton ailesi üyesi: ortalama n=2: fck−1,0; 3: +1,0; 4: +2,0; 5: +2,5; 6: +3,0; 7–9: +3,5; 10–12: +4,0; 13–14: +4,5; ≥15: +1,48σ | Çizelge 18 | ✅ (A2:2021); kodda yok |

> Not: EN 206 aynı harman için %15 sapma kuralını "her sonucun ortalamadan sapması" olarak koyar; TS 13515 Ek B1 ise "aralık ≤ ortalamanın %15'i" diye ≥ 3 numune için kullanır. İkisi birlikte desteklenecekse standart profili ayrımı gerekir.

## Doğrulama süreci

1. Geliştirici, ilgili modüle başlamadan önce o modülün parametre listesini bu belgeye ⚠️ olarak yazar.
2. Sahip, elindeki standart nüshasından değerleri kontrol eder. Farklı olanları kendi cümleleriyle düzeltir; standart metni yapıştırılmaz.
3. Onaylanan değerler ✅ yapılır ve hesaplama kütüphanesine (`packages/calculations`, M06) sürüm numarasıyla girer.
4. Her hesap yöntemi için standarttaki örneklere dayalı otomatik testler yazılır.

## Agrega sınır eğrileri (M04) — sahibin kontrolü bekleniyor

> Uygulamada "Standart" (mavi bant) olarak gösterilir. Kullanıcı yalnızca kategoriyi seçer; kendi sınırları (yeşil bant) ayrıdır.
> Kod: `packages/calculations/src/standard-limits.ts`. Metin kopyalanmadı; yalnızca sayılar ve çizelge numaraları.

### TS 706 EN 12620+A1 (Nisan 2009), Çizelge 2 — geçen % (2D / 1,4D / D / d / d/2) ⚠️

| Kategori | Uygulandığı agrega | 2D | 1,4D | D | d | d/2 |
| --- | --- | --- | --- | --- | --- | --- |
| GF85 | İnce, d = 0, D ≤ 4 | 100 | 95–100 | 85–99* | – | – |
| GC85/20, GC80/20 | İri, D/d ≤ 2 veya D ≤ 11,2 | 100 | 98–100 | 85–99* / 80–99* | 0–20 | 0–5 |
| GC90/15 | İri, D/d > 2 ve D > 11,2 | 100 | 98–100 | 90–99* | 0–15 | 0–5 |
| GNG90 | Doğal 0/8 | 100 | 98–100 | 90–99* | – | – |
| GA90, GA85 | Karışık, d = 0, D ≤ 45 | 100 | 98–100 | 90–99* / 85–99* | – | – |

\* Çizelge 2 dipnot c: D'de %99'un üstü olabilir (üretici dağılımı belgeler). Uygulama bu yüzden D için üst sınırı **100** alıyor. ⚠️ Onay gerekli.

- 1,4D, 2D, d/2 gibi hesaplanan elekler ISO 565 R 20 serisinde **en yakın** eleğe yuvarlanıyor (ör. 1,4 × 11,2 = 15,68 → 16). Dipnot a "bir sonraki en yakın elek" diyor. ⚠️ Yuvarlama yönü onaylanmalı.

### TS 706 EN 12620+A1, Çizelge 3 — orta elek ⚠️
- D > 11,2 ve D/d > 2, veya D ≤ 11,2 ve D/d > 4 olan iri agregada: orta elek D/1,4 (D/d < 4) veya D/2 (D/d ≥ 4); genel sınır **%25–70**.

### TS 706 EN 12620+A1, Çizelge 11 — ince madde (0,063 mm altı) ⚠️
- İnce agrega: f3 ≤ 3, f10 ≤ 10, f16 ≤ 16
- İri agrega: f1.5 ≤ 1,5, f4 ≤ 4

### TS 802 (Mart 2016), Çizelge 4 — pompa betonu kumu (önerilen) ⚠️
| Elek (mm) | 8 | 5,6 | 4 | 2 | 1 | 0,5 | 0,25 | 0,15 | 0,063 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Geçen % | 100 | 95–100 | 85–98 | 69–90 | 44–74 | 20–50 | 8–25 | 3–10 | 0–3 |

### Metilen mavisi
- TS 706 EN 12620+A1 Ek D sabit MB sınırı vermiyor; sınır yerel deneyime / mevzuata bırakılmış. Bu yüzden uygulamada **standart MB sınırı yok**, kullanıcı kendi sınırını girer.

### Sonraki milestone için not
- TS 802 Şekil 2–5 (en büyük tane 8 / 16 / 32 / 63 mm, bölge 1–5) ve Çizelge 5 (pompa karışımı) **karışım agregası** içindir; reçete modülünde (M05) kullanılacak.

## Numune, kırım ve uygunluk (M06–M07) — sahibin kontrolü bekleniyor

Kod: `packages/calculations/src/concrete.ts`, `conformity.ts`.

| Konu | Dayanak | Uygulamadaki kural | |
| --- | --- | --- | --- |
| Basınç dayanımı | TS EN 12390-3 (Eylül 2019), madde 8 | fc = F / Ac; 0,1 MPa'ya yuvarlanır; Ac 1 mm²'ye yuvarlanır (Ek B); ölçü girilmezse nominal ölçü | ⚠️ |
| Numune birim hacim | TS EN 12390-3, madde 9 n | en yakın 10 kg/m³ | ⚠️ |
| Taze birim hacim | TS EN 12350-6, madde 8 | (m2 − m1) / V, en yakın 10 kg/m³ | ⚠️ |
| Çökme | TS EN 12350-2 | en yakın 10 mm | ⚠️ |
| Hava içeriği | TS EN 12350-7 | en yakın %0,1 | ⚠️ |
| Deney sonucu (fci) | TS 13515 (Mart 2025) Ek B1, B1.2 (6) | ≥ 3 küpün ortalaması; aralık > ortalamanın %15'i → geçersiz; gerekçeyle hariç tutulan küp ortalamaya girmez; 2 küp kalırsa ikisinin ortalaması | ⚠️ |
| 7/28 gün | TS 13515 Ek B1, B1.2 (7) NOT 2 | 28 gün sonucu < 7 gün sonucu → dikkate alınmaz; tek bir 28 günlük küp 7 günlük sonucun altındaysa (≥ 3 küpte) o küp çıkarılır | ⚠️ |
| Kabul kriterleri | TS 13515 Çizelge B1.3 | n = 1: fci ≥ fck; n = 2–4: fcm ≥ fck + 1, her fci ≥ fck − 4; n ≥ 5: fcm ≥ fck + 2, her fci ≥ fck − 4 | ⚠️ |
| fck seçimi | (TS EN 206 — elimizde yok) | Küp numunede beton sınıfının küp değeri (C30/37 → 37), silindirde silindir değeri (→ 30); küp 100 mm de küp değeriyle karşılaştırılır | ⚠️ |
| "Belirli hacim" | TS 13515 Ek B1 | Aynı gün + aynı şantiye + aynı beton sınıfındaki numuneler bir grup sayılır | ⚠️ Onay gerekli |
| Kıvam sınıfları | TS EN 206 Çizelge 3 (elimizde yok) | S1 10–40, S2 50–90, S3 100–150, S4 160–210, S5 ≥ 220 mm; Çizelge 21 sapmaları **uygulanmıyor** | ⚠️ Onay gerekli |
| Yolda geçen süre | Şirket kuralı | Ayarlar → Saha kuralları; sınır sistemce verilmez | — |
| Su emme yüzdesi | TS EN 1097-6 (elimizde), 8. madde | `WA24 = (M1 − M4) / M4 × 100`; M1 doygun yüzey kuru kütle, M4 etüv kuru kütle. Sonuç %0,1 yaklaşımla. Standart ile karşılaştırıldı (2026-12-04) | ✅ Doğrulandı |
| Tane yoğunlukları (piknometre) | TS EN 1097-6 (elimizde), 8. madde | Görünür `ρa = ρw·M4 / (M4 − (M2 − M3))`; etüv kuru `ρrd = ρw·M4 / (M1 − (M2 − M3))`; doygun yüzey kuru `ρssd = ρw·M1 / (M1 − (M2 − M3))`. Sonuç 0,01 Mg/m³ yaklaşımla. Standart ile karşılaştırıldı (2026-12-04). Uygulanmayan: M2 ve M3 tartımları arasındaki su sıcaklığı farkı en çok 2 °C olmalı (kullanıcıya bırakıldı); iki deney ortalaması isteyen yöntemler | ✅ Doğrulandı (tek piknometre yöntemi) |
| Su yoğunluğu | TS EN 1097-6 (elimizde), Ek G | Kullanıcı su sıcaklığını (5-30 °C) girer; yoğunluk çizelgeden alınır (aralarda doğrusal). Girilmezse 23 °C kabul edilir (ρw = 0,9975 Mg/m³, çizelgeyle aynı) | ✅ Doğrulandı |
| Nem içeriği | TS EN 1097-5 (elimizde), 8. madde | `w = (M1 − M3) / M3 × 100`; M1 numune kütlesi, M3 sabit kütleye kurutulmuş kütle. Sonuç %0,1 yaklaşımla. Sabit kütle koşulu (art arda tartım farkı < %0,1) kullanıcıya bırakıldı | ✅ Doğrulandı |
| Yığın yoğunluğu | TS EN 1097-3 (elimizde), 8. madde | `ρb = (m2 − m1) / V` (Mg/m³) her deney için; 1-3 deneyin ortalaması normal agregada 0,01 Mg/m³ yaklaşımla alınır (BetonIQ kg/m³ gösterir, 10'un katı); kayıtta deney sayısı görünür, standart üç ister. Boşluk yüzdesi `υ = (ρp − ρb) / ρp × 100`; ρp aynı agreganın en son geçerli su emme deneyindeki etüv kuru tane yoğunluğudur, yoksa boşluk hesaplanmaz. Boşluk yüzdesi yuvarlaması standartta belirtilmiyor, %0,1 seçildi. Hafif agrega (3 ondalık) henüz yok | ✅ Doğrulandı (boşluk yuvarlaması ve hafif agrega hariç) |
| Kırım zamanı sınırı | TS EN 12390-3 / 12390-2 (yaş toleransı) | Kırım, planlanan zamandan (numune zamanı + yaş) en fazla **8 saat** erken girilebilir, gelecekte olamaz. 8 saat sistemin seçtiği sabit değerdir; Değer `20261204002200_compressive_test_timing.sql` içinde tek yerde durur. Sahibi 8 saati 2026-12-04'te onayladı | ✅ Onaylandı |
| Kalibrasyon geçerliliği | TS EN ISO/IEC 17025 (elimizde yok) | Deney, yapıldığı gün geçerli (başarısız olmayan) kalibrasyona bağlanır; süresi dolmuş ekipmanla yapılan deney engellenmez, "kalibrasyonu geçmiş" diye işaretlenir. 30 gün kala uyarı | ⚠️ Onay gerekli |

