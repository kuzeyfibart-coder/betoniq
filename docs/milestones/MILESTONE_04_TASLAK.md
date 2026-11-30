# BetonIQ — Milestone 04 (TASLAK)

## Malzeme girişi: tedarikçiler, kabul kayıtları ve agrega deneyleri

> **Durum:** Taslak, sahibin onayını bekliyor (2026-11-30). Onaydan önce kod yazılmaz.

---

## 1. Amaç

Betonun yolculuğunun ilk adımı: tesise giren her malzemenin (agrega, çimento, kimyasal katkı, mineral katkı, su, lif) **kim tarafından, ne zaman, hangi irsaliyeyle, hangi partiden** geldiği ve **kabul edilip edilmediği** kayıt altına alınır. Agrega deneyleri yapılır, sonuç standarda göre otomatik hesaplanır ve beyan edilen değerlerle karşılaştırılır.

Bu kayıtlar sonraki modüllerin temelidir: reçeteler (M05) malzeme tanımlarını kullanır, sevkiyatlar hangi partiden üretildiğini bilir, kötü bir kırım sonucunda (M07) geriye doğru malzeme partisine kadar iz sürülebilir.

---

## 2. Menü ve ekranlar (web)

Kenar menüde yeni bölüm: **1. Malzeme**

### 2.1 Tedarikçiler ve malzemeler

- **Tedarikçi kaydı:**
  - ad, türü (agrega ocağı, çimento fabrikası, katkı firması, mineral katkı, su kaynağı, lif),
  - iletişim bilgileri,
  - belgeler (uygunluk beyanı, CE / G belgesi; PDF, şirkete özel depoda).
- **Malzeme tanımı** (her tedarikçinin her ürünü). Türe göre farklı alanlar:

| Tür | Kaydedilecek bilgiler | Dayanak |
| --- | --- | --- |
| Agrega | İnce / iri, tane sınıfı (d/D, ör. 0/4, 4/11, 11/22), doğal / kırma, ocak, beyan edilen kategoriler (granülometri, ince madde, şekil, Los Angeles, su emme vb.) | TS 706 EN 12620+A1 |
| Çimento | Tür ve sınıf (ör. CEM I 42,5 R, CEM II/A-LL 42,5 R), torba / dökme, fabrika | TS EN 197-1 |
| Kimyasal katkı | Katkı türü (akışkanlaştırıcı, süper akışkanlaştırıcı, priz geciktirici, hızlandırıcı, hava sürükleyici vb.), ürün adı, yoğunluk ve kuru madde beyanı | TS EN 934-2+A1 |
| Mineral katkı | Uçucu kül, silis dumanı, yüksek fırın cürufu; sınıf / kategori | TS EN 450-1, 13263-1+A1, 15167-1 |
| Su | Kaynak (şebeke, kuyu, geri kazanılmış) | Kayıt ve analiz raporu eki |
| Lif | Çelik / polimer, boy, çap | TS EN 14889-1 / -2 |

### 2.2 Malzeme girişleri

İrsaliye bazlı kabul kaydı:
- **Giriş bilgileri:** tarih ve saat, tesis, tedarikçi, malzeme, irsaliye no, miktar (ton / kg / litre), araç plakası, parti / lot no.
- **Ekler:** irsaliye fotoğrafı veya PDF, parti sertifikası.
- **Görsel kontrol:** temizlik, renk, yabancı madde; serbest not.
- **Karar:** **Kabul / Şartlı kabul / Ret** ve gerekçe. Ret kayıtları ileride DÖF'e (M08) bağlanacak.
- **Numune bağlantısı:** "Numune alındı" işaretlenirse ilgili agrega deneyi kaydına bağlanır.
- **Liste:** filtreler (tarih, tedarikçi, malzeme, karar) ve CSV dışa aktarma.

### 2.3 Agrega deneyleri

Ham ölçüm değerleri girilir; sonuç **standardın hesap yöntemiyle otomatik** bulunur ve malzemenin beyan edilen kategorisiyle karşılaştırılır (**uygun / uygun değil**).

| Deney | Yöntem standardı | Durum |
| --- | --- | --- |
| Su içeriği (etüvde kurutma) | TS EN 1097-5 (Nisan 2009) | Elimizde |
| Tane yoğunluğu ve su emme | TS EN 1097-6 (Mart 2022) | Elimizde |
| Gevşek / sıkışık yığın yoğunluğu | TS EN 1097-3 (Nisan 1999) | Elimizde |
| Elek analizi (granülometri) ve ince madde | Genel yöntem (elekte kalan → geçen yüzde) | Sınırlar kullanıcıdan |
| Kum eşdeğeri | Genel yöntem (kum yüksekliği / toplam yükseklik × 100) | Sınır kullanıcıdan |
| Su emme yüksekliği (isteğe bağlı) | TS EN 1097-10 (Ekim 2014) | Elimizde |

- **Granülometri ekranı:** elek açıklıklarına göre geçen yüzde tablosu ve **granülometri eğrisi grafiği**. Eğri, beyan edilen tane sınıfının sınırlarıyla birlikte çizilir.
- **Hesap kayıtları:** her sonuçla birlikte hesap yöntemi ve standart baskısı saklanır (ör. `agg_density_absorption@TS-EN-1097-6:2022`). Standart değişirse eski kayıtlar kendi yöntemiyle kalır.

### 2.4 Panel

Paneldeki boş kutular gerçek verilerle dolmaya başlar:
- bugün gelen malzeme sayısı,
- kabul bekleyen girişler,
- son 30 günde "uygun değil" çıkan agrega deneyleri.

---

## 3. Mobil

- Ana ekranda malzeme özetleri görünür.
- **Karar bekliyor:** Tesis girişinde telefondan hızlı malzeme kabulü (irsaliyenin fotoğrafını çek, miktarı gir, kabul / ret). Gerekli mi? (Bkz. bölüm 9.)

---

## 4. Yetkiler

| Rol | Malzeme bölümü |
| --- | --- |
| Şirket yöneticisi, kalite müdürü | Tamamı (tanımlar, girişler, deneyler) |
| Laboratuvar teknisyeni | Girişleri görür, agrega deneyi girer |
| Üretim operatörü | Malzeme girişi yapar, deneyleri görür |
| Saha operatörü | Görmez |

Mevcut yetkiler (`aggregate.write` vb.) kullanılır; gerekirse `materials.write` yetkisi eklenir. Bütün kayıtlar denetim geçmişine (audit log) yazılır; kesinleşen deney sonucu gerekçesiz değiştirilemez.

---

## 5. Veri modeli (özet)

- **Yeni tablolar:**
  - `suppliers` (tedarikçiler),
  - `materials` (malzeme tanımı, türe özel beyan değerleri),
  - `material_receipts` (girişler).
- **Mevcut tablolar gözden geçirilip genişletilir:** `aggregate_sources`, `aggregate_tests`, `test_methods`, `test_results`.
- **Güvenlik:** her tabloda şirket izolasyonu (RLS), tesis kısıtı, salt okunur abonelik kuralı.
- **Hesaplama kütüphanesi:** `packages/calculations` (yeni). Her hesap yöntemi sürüm numarasıyla tutulur ve standarttaki örneklere dayalı testleri olur.

---

## 6. Standartlara dayanma ve doğrulama

1. **Parametre listesi:** Milestone başında her deneyin hesap yöntemi ve sınır değerleri `docs/STANDARDS.md`'ye ⚠️ olarak yazılır. Kaynak: `2026 standartlar/` klasöründeki nüshalar; madde ve çizelge numarasıyla, metin kopyalanmadan.
2. **Sahibin kontrolü:** Sahip her değeri kendi nüshasından kontrol eder; onaylananlar ✅ olur.
3. **Kesin değer kuralı:** ⚠️ işaretli bir değer kesin hesapta kullanılmaz; onaylanmadan "uygun / uygun değil" kararı verilmez.
4. **Elimizde olmayan standartlar (sahibin kararı, 2026-11-30: temin edilmeyecek):** Elek analizi ve kum eşdeğeri sektörde bilinen genel hesapla yapılır. Sınır değerleri (granülometri zarfı, en az kum eşdeğeri vb.) sistem kendisi koymaz; kullanıcı malzemenin beyanından veya şartnamesinden girer, karşılaştırma bu değerlere göre yapılır.

---

## 7. Kapsam dışı

- Beton reçeteleri ve sevkiyat (M05), numune ve taze beton (M06), kırım (M07).
- Çimento ve katkının tesiste laboratuvar deneyleri (yalnızca kabul kaydı ve sertifika; sahip isterse ileride).
- Tedarikçi performans raporları (M08 raporlarıyla).
- Stok / envanter takibi (miktar girişi kaydedilir, stok hesabı yapılmaz).

---

## 8. Tamamlanma kriterleri

| # | Kriter |
| --- | --- |
| 1 | Tedarikçi ve malzeme tanımları (6 malzeme türü) web'de eklenip düzenlenebiliyor |
| 2 | Malzeme girişi: irsaliye bilgileri, ek dosya, kabul / şartlı kabul / ret ve gerekçe |
| 3 | Agrega deneyleri: su içeriği, tane yoğunluğu ve su emme, yığın yoğunluğu otomatik hesaplanıyor; granülometri ekranı ve eğrisi hazır |
| 4 | Sonuçlar beyan edilen kategoriyle karşılaştırılıyor (onaylanmış değerlerle) |
| 5 | Hesap yöntemleri sürümlü; her yöntem için standarttaki örneklere dayalı otomatik test |
| 6 | Şirket izolasyonu, tesis kısıtı, rol yetkileri ve salt okunur mod veritabanı testleriyle doğrulandı |
| 7 | Panelde malzeme özetleri; menüde "1. Malzeme" bölümü açık |
| 8 | Türkçe ve İngilizce |
| 9 | `docs/STANDARDS.md` parametreleri sahip tarafından onaylandı |

---

## 9. Karar bekleyenler

1. **Tesiste hangi agrega deneyleri yapılıyor?** Listedeki tüm deneyler mi, bir kısmı mı? Sıklıkları (her girişte, haftalık, aylık)?
2. **Çimento ve katkı:** Sadece irsaliye ve sertifika kaydı yeterli mi, yoksa tesiste deney de yapılıyor mu?
3. **Mobil malzeme kabulü:** Tesis girişinde telefondan hızlı kabul gerekli mi?
4. ~~Eksik standartlar~~ → **Karar verildi (2026-11-30):** Temin edilmeyecek; bkz. bölüm 6, madde 4.
