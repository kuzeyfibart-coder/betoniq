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

## Doğrulama süreci

1. Geliştirici, ilgili modüle başlamadan önce o modülün parametre listesini bu belgeye ⚠️ olarak yazar.
2. Sahip, elindeki standart nüshasından değerleri kontrol eder. Farklı olanları kendi cümleleriyle düzeltir; standart metni yapıştırılmaz.
3. Onaylanan değerler ✅ yapılır ve hesaplama kütüphanesine (`packages/calculations`, M06) sürüm numarasıyla girer.
4. Her hesap yöntemi için standarttaki örneklere dayalı otomatik testler yazılır.
