# Standartlar

BetonIQ'daki bütün laboratuvar, saha ve kalite işlemleri **TS (TS EN) standartlarına dayanır.** Bu belge hangi özelliğin hangi standarda ve maddeye dayandığını, hesaplarda hangi parametrelerin kullanıldığını ve bunların nasıl doğrulandığını kayıt altına alır.

## İlkeler

1. **Standart metni kopyalanmaz.** Standartlar TSE'nin telif hakkı altındadır. Kodda ve belgelerde yalnızca standardın **numarası, baskısı (yılı) ve madde numarası** referans verilir. Uygulamanın ihtiyaç duyduğu sınır değerler ve formüller parametre olarak tutulur.
2. **Her değer doğrulanır.** Bu belgedeki ⚠️ işaretli değerler geliştiricinin genel bilgisine dayanır. Sahip, elindeki lisanslı standart nüshasından kontrol edip onaylamadan hesaplamalarda kesin değer olarak kullanılmaz. Onaylanan değerler ✅ ile işaretlenir.
3. **Sürümlü hesaplama.** Her hesap yöntemi bir standart baskısına bağlıdır, örneğin `compressive_strength@TS-EN-12390-3:2019`. Standart değişince yeni sürüm eklenir. Eski kayıtlar hesaplandıkları sürümle saklanır; `test_results.calculation_method` ve `calculation_version` alanları bunun için var.
4. **Standart seti şirkete göre seçilebilir.** Varsayılan **TS EN** setidir. Global pazar için ileride başka setler eklenebilir (ör. ASTM). Rapor ve arayüz, kayda hangi standardın uygulandığını gösterir.
5. **Raporlarda atıf.** Sonuç raporlarında uygulanan standart ve baskısı yazılır.

## Standart haritası

| Alan | Standart | BetonIQ'da kullanım | Durum |
| --- | --- | --- | --- |
| Beton özellikleri ve uygunluk | **TS EN 206** (+ ulusal tamamlayıcı **TS 13515**) | Dayanım sınıfları, kıvam sınıfları, maruziyet sınıfları, numune alma sıklığı, uygunluk değerlendirmesi | Altyapı hazır (sınıf alanları), kurallar M05+ |
| Taze beton – numune alma | **TS EN 12350-1** | Sahada numune alma kaydı | M05 (numune modülü) |
| Taze beton – çökme (slump) | **TS EN 12350-2** | Kıvam ölçümü | Metot tanımlı (`CONC_SLUMP`) |
| Taze beton – yayılma | **TS EN 12350-5** | Kıvam ölçümü (akıcı beton) | M05 |
| Taze beton – birim hacim ağırlık | **TS EN 12350-6** | Yoğunluk | Metot tanımlı (`CONC_FRESH_DENSITY`) |
| Taze beton – hava içeriği | **TS EN 12350-7** | Hava miktarı | Metot tanımlı (`CONC_AIR`) |
| Sertleşmiş beton – numune şekil ve boyutları | **TS EN 12390-1** | Küp / silindir boyutları | M05 |
| Sertleşmiş beton – numune hazırlama ve kür | **TS EN 12390-2** | Kür koşulları, kür kaydı | M05/M06 |
| Sertleşmiş beton – basınç dayanımı | **TS EN 12390-3** | Kırım sonucu hesabı | Metot tanımlı (`CONC_COMPRESSIVE`), hesap M06 |
| Sertleşmiş beton – yoğunluk | **TS EN 12390-7** | Kırım öncesi yoğunluk | M06 |
| Su işleme derinliği | **TS EN 12390-8** | Geçirimsizlik deneyi | İleride |
| Karot | **TS EN 12504-1**, **TS EN 13791** | Yapıdan karot ve yerinde dayanım değerlendirmesi | İleride |
| Agrega | **TS EN 12620**, **TS EN 933-1** (elek), **TS EN 1097-6** (su emme), **TS EN 933-8** (kum eşdeğeri) | Agrega deneyleri ve uygunluk | Metotlar kısmen tanımlı (`AGG_*`), M07 |
| Çimento / su / katkı | **TS EN 197-1**, **TS EN 1008**, **TS EN 934-2** | Malzeme kabul kayıtları | İleride |
| Laboratuvar yeterliliği | **TS EN ISO/IEC 17025** | Cihaz kalibrasyonu, izlenebilirlik, kayıt değiştirilemezliği | Altyapı (audit log, revizyonlar) |
| Kalite yönetimi | **TS EN ISO 9001** | DÖF (uygunsuzluk, düzeltici faaliyet) | Altyapı hazır, ekran M08 |

Baskı yılları sahip tarafından elindeki nüshalara göre doldurulacaktır (ör. `TS EN 206:2013+A2:2021`).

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
