# BetonIQ — Milestone 04 (TASLAK)

## Malzeme: tanımlar ve agrega deneyleri (elek analizi, metilen mavisi)

> **Durum:** Taslak, sahibin onayını bekliyor (2026-11-30). Onaydan önce kod yazılmaz.
> Sahibin cevaplarıyla güncellendi (2026-11-30): sık yapılan deneyler elek analizi ve metilen mavisi; çimento ve katkı irsaliyeleri bu uygulama için önemli değil; eksik standartlar temin edilmeyecek.

---

## 1. Amaç

Betonun yolculuğunun ilk adımı. Bu milestone sonunda:

- Tesiste kullanılan **malzemeler tanımlı** olur (agrega, çimento, kimyasal katkı, mineral katkı, su, lif). Reçeteler (M05) bu tanımları kullanır.
- Tesiste **sık yapılan iki agrega deneyi**, **elek analizi** ve **metilen mavisi**, telefondan veya bilgisayardan kolayca girilir. Sonuç otomatik hesaplanır ve malzemenin sınırlarıyla karşılaştırılır (**uygun / uygun değil**).
- Agrega numunesi hangi tarihte, hangi ocaktan, hangi partiden alındı, iz sürülebilir. Kötü bir kırım sonucunda (M07) geriye doğru agregaya kadar bakılabilir.

Çimento ve katkı için irsaliye ve sertifika kaydı **yapılmaz**.

---

## 2. Menü ve ekranlar (web)

Kenar menüde yeni bölüm: **1. Malzeme**

### 2.1 Malzemeler

Basit bir malzeme listesi; her satır bir ürün. Türe göre farklı alanlar:

| Tür | Kaydedilecek bilgiler |
| --- | --- |
| Agrega | Ad (ör. "0-4 kırma kum"), ocak / tedarikçi, ince / iri, tane sınıfı (d/D: 0/4, 4/11, 11/22 vb.), doğal / kırma, **sınırlar** (bkz. 2.3) |
| Çimento | Ad, tür ve sınıf (ör. CEM I 42,5 R), fabrika |
| Kimyasal katkı | Ad, katkı türü (akışkanlaştırıcı, süper akışkanlaştırıcı, geciktirici, hızlandırıcı, hava sürükleyici vb.), firma |
| Mineral katkı | Ad, tür (uçucu kül, silis dumanı, yüksek fırın cürufu), firma |
| Su | Kaynak (şebeke, kuyu, geri kazanılmış) |
| Lif | Ad, çelik / polimer, boy |

- Tedarikçi / ocak, malzemenin bir alanı olarak tutulur (ayrı tedarikçi yönetimi yok).
- Malzeme pasife alınabilir; geçmiş deneyler silinmez.

### 2.2 Elek analizi (birinci öncelik)

**Giriş:**
- tarih, tesis, agrega (listeden), parti / irsaliye no (isteğe bağlı), numuneyi alan,
- kuru numune kütlesi, yıkama sonrası kuru kütle,
- her elekte kalan kütle.

**Elek seti:** Malzemenin tane sınıfına göre öntanımlı set gelir; kullanıcı elek ekleyip çıkarabilir. ⚠️ Öntanımlı setler sahibe onaylatılır.

**Hesap (sistem yapar):**
- elekte kalan yüzde, kümülatif kalan yüzde, **geçen yüzde**,
- **ince madde oranı** (0,063 mm altı),
- kütle kaybı kontrolü (elek toplamı ile başlangıç kütlesi arasındaki fark).

Hesap yöntemleri ⚠️ işaretlidir ve sahibe onaylatılır.

**Sonuç ekranı:**
- **Granülometri eğrisi** (logaritmik elek ekseni): malzemenin alt / üst sınır zarfı ve son 5 deneyin eğrisi birlikte gösterilir.
- Zarf dışına çıkan elekler kırmızı işaretlenir; sonuç **uygun / uygun değil**.

**Sınırlar:** Her agreganın elek bazında alt / üst geçen yüzde sınırları ve en fazla ince madde oranı, malzeme kartından girilir. Değerleri kullanıcı kendi şartnamesinden veya tedarikçi beyanından alır. Sistem hazır sınır yazmaz.

### 2.3 Metilen mavisi (birinci öncelik)

**Giriş:**
- tarih, tesis, agrega, parti no,
- deney numunesinin kütlesi (0/2 mm),
- eklenen boya çözeltisi hacmi.

**Hesap:**
- **MB değeri** (g/kg), sık kullanılan genel formülle: eklenen çözelti hacmi / numune kütlesi × 10. ⚠️ Formül ve birim sahibe onaylatılır.

**Sınır ve sonuç:**
- **Sınır:** malzeme kartında "en fazla MB değeri".
- **Sonuç:** **uygun / uygun değil**.
- **Grafik:** MB değerinin zamana göre trendi, sınır çizgisiyle birlikte.

### 2.4 Diğer agrega deneyleri (ikinci öncelik, aynı altyapıyla)

Sık yapılmadıkları için basit girilir. Reçetede nem düzeltmesi için gerekli olanlar önde:

| Deney | Neden | Yöntem |
| --- | --- | --- |
| Su içeriği (nem) | Reçetede su düzeltmesi (M05) | TS EN 1097-5 (elimizde) |
| Tane yoğunluğu ve su emme | Reçete hesabı (M05) | TS EN 1097-6 (elimizde) |
| Gevşek yığın yoğunluğu | Hacim / kütle dönüşümü | TS EN 1097-3 (elimizde) |

Kum eşdeğeri ve diğerleri bu milestone'da yok; istenirse sonra eklenir.

### 2.5 Panel

Paneldeki boş kutular gerçek verilerle dolar:
- son elek analizi ve metilen mavisi sonuçları (uygun / uygun değil),
- son 30 günde "uygun değil" çıkan deneyler,
- uzun süredir deneyi yapılmamış agregalar (gün sayısı malzeme kartında ayarlanır, ör. "her 7 günde bir").

---

## 3. Mobil

Deneyin yapıldığı yerde, telefondan:
- **Elek analizi girişi:** Elek elek kütle yazılır, eğri anında çizilir.
- **Metilen mavisi girişi:** İki değer girilir, sonuç anında görünür.
- **Son sonuçlar** ve "uygun değil" uyarıları.

> **Karar bekliyor:** Tesis girişinde agrega kamyonu için hızlı kabul (irsaliye fotoğrafı, kabul / ret) gerekli mi? Cevap gelmezse bu milestone'a **alınmaz**.

---

## 4. Yetkiler

| Rol | Malzeme bölümü |
| --- | --- |
| Şirket yöneticisi, kalite müdürü | Tamamı: malzeme tanımları, sınırlar, deneyler |
| Laboratuvar teknisyeni | Deney girer, malzemeleri görür (sınır değiştiremez) |
| Üretim operatörü | Deneyleri ve malzemeleri görür |
| Saha operatörü | Görmez |

- **Yetkiler:** Mevcut yetkiler (`aggregate.write` vb.) kullanılır; gerekirse `materials.manage` eklenir.
- **Denetim geçmişi:** Bütün kayıtlar denetim geçmişine (audit log) yazılır.
- **Kesinleşen sonuç:** Gerekçe girilmeden değiştirilemez; eski hali saklanır.

---

## 5. Veri modeli (özet)

- **Yeni tablo:** `materials` (malzeme tanımı, türe özel alanlar, agrega sınırları, deney sıklığı).
- **Gözden geçirilip genişletilecek mevcut tablolar:** `aggregate_sources`, `aggregate_tests`, `test_methods`, `test_results`, `test_result_revisions`.
  - Yeni metotlar: `AGG_SIEVE`, `AGG_METHYLENE_BLUE`, `AGG_WATER_CONTENT`, `AGG_DENSITY_ABSORPTION`, `AGG_BULK_DENSITY`.
- **Güvenlik:** Her tabloda şirket izolasyonu (RLS), tesis kısıtı ve salt okunur abonelik kuralı.
- **Hesaplama kütüphanesi:** `packages/calculations` (yeni). Hem web hem mobil aynı hesabı kullanır.
  - Her yöntem sürüm numarasıyla tutulur. Sonuçla birlikte hangi yöntem ve sürümle hesaplandığı saklanır.

---

## 6. Hesapların dayanağı ve doğrulama

1. **Elimizdeki standartlar:** TS EN 1097-3/-5/-6'ya dayanan hesaplar `2026 standartlar/` klasöründeki nüshalardan madde numarasıyla `docs/STANDARDS.md`'ye yazılır; metin kopyalanmaz.
2. **Elimizde olmayanlar** (sahibin kararı, 2026-11-30: temin edilmeyecek): Elek analizi ve metilen mavisi, sektörde bilinen genel hesapla yapılır.
3. **Sınırlar kullanıcıdan:** Sınır değerleri sistem kendisi koymaz. Kullanıcı malzeme kartına girer; karşılaştırma bu değerlere göre yapılır.
4. **Sahibin onayı:** Bütün formüller ve öntanımlı elek setleri ⚠️ olarak listelenir. Sahip kontrol eder, onaylananlar ✅ olur.
5. **Testler:** Her formülün elle hesaplanmış örneklerle otomatik testi olur.

---

## 7. Kapsam dışı

- **Diğer modüller:** Beton reçeteleri ve sevkiyat (M05), numune ve taze beton (M06), kırım (M07).
- **İrsaliye kaydı:** Çimento ve katkı irsaliyeleri, sertifikaları ve kabul kayıtları.
- **Tedarik:** Ayrı tedarikçi yönetimi, tedarikçi performans raporu, stok / envanter takibi.
- **Kum eşdeğeri, Los Angeles, şekil indeksi:** İstenirse sonra.

---

## 8. Tamamlanma kriterleri

| # | Kriter |
| --- | --- |
| 1 | Malzeme tanımları (6 tür) web'de eklenip düzenlenebiliyor; agrega için sınırlar ve deney sıklığı girilebiliyor |
| 2 | Elek analizi: web ve mobilde giriş, geçen yüzde ve ince madde otomatik, granülometri eğrisi ve sınır zarfı, uygun / uygun değil |
| 3 | Metilen mavisi: web ve mobilde giriş, MB değeri otomatik, trend grafiği, uygun / uygun değil |
| 4 | Su içeriği, tane yoğunluğu / su emme ve gevşek yığın yoğunluğu girilip hesaplanabiliyor |
| 5 | Kesinleşen sonuç gerekçesiz değiştirilemiyor; eski hali saklanıyor |
| 6 | Hesap yöntemleri sürümlü; her yöntem için otomatik test |
| 7 | Şirket izolasyonu, tesis kısıtı, rol yetkileri ve salt okunur mod veritabanı testleriyle doğrulandı |
| 8 | Panelde malzeme özetleri; menüde "1. Malzeme" bölümü açık |
| 9 | Türkçe ve İngilizce |
| 10 | ⚠️ formüller ve öntanımlı elek setleri sahip tarafından onaylandı |

---

## 9. Karar bekleyenler

1. ~~Hangi agrega deneyleri?~~ → **Karar verildi (2026-11-30):** Elek analizi ve metilen mavisi sık yapılıyor (birinci öncelik).
2. ~~Çimento ve katkı irsaliyeleri?~~ → **Karar verildi (2026-11-30):** Bu uygulama için önemli değil; kaydedilmez.
3. **Mobil hızlı agrega kabulü:** Gerekli mi? (Cevap gelmezse alınmaz.)
4. ~~Eksik standartlar~~ → **Karar verildi (2026-11-30):** Temin edilmeyecek; bkz. bölüm 6.
