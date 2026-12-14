# BetonIQ — Standart uyumu, eksikler ve rakip analizi

**Tarih:** 2026-12-14 · **Kapsam:** mobil uygulama modülleri ve ortak hesap/veri katmanı · **Yöntem:** koddaki kuralların `2026 standartlar` klasöründeki güncel nüshalarla satır satır karşılaştırılması; açık kaynaklardan rakip taraması.

> Standart metni bu belgeye kopyalanmadı; yalnızca standart no, madde/çizelge no ve BetonIQ'ya etkisi yazıldı. `Nevzat Bey/STANDARTLAR` klasörü eski baskı olduğu için esas alınmadı.

## 1. Güncel standart setinde ne var, ne yok

| Durum | Standartlar |
| --- | --- |
| Var (2026) | TS 13515 (2025), TS 1247, TS 706 EN 12620+A1, TS EN 1097-3/-5/-6/-10, TS EN 12350-1/-2/-4/-5/-6/-7/-8/-10/-11, TS EN 12390-2/-3, TS EN 197-1/-2, 934-1…6, 450-1, 13263-1, 15167-1, 14889-1/-2, ISO 9001, TS 500 |
| **Yok, ama modül buna dayanıyor** | **TS EN 206+A2:2021** (TS 13515 her yerde ona atıf yapıyor: kıvam çizelge 21/23, ilk/sürekli üretim, fabrika üretim kontrolü), TS EN 12390-1/-7, TS EN 933-1/-8/-3/-4, TS EN 1097-2, TS EN 1008, TS EN 12504-1, TS EN 13791, TS EN ISO/IEC 17025 |
| Not | Araştırma: EN 206 yeni nesil (EN 206-1 / EN 206-2:2026) hazırlanıyor/yayımlanıyor; kesin durum CEN/BSI'dan doğrulanmalı. Çift sürümlü tasarım gerekir. |

**Sonuç:** Hazır beton üreticisinin asıl uygunluk kuralları (TS EN 206 madde 8, ilk üretim / sürekli üretim) elimizdeki güncel sette yok. Uygulamadaki uygunluk modülü yalnızca TS 13515 **Ek B1 (şantiye nitelik denetimi)** kuralını uyguluyor.

## 2. Standartla doğrulananlar (sağlam)

| Kural | Kod | Sonuç |
| --- | --- | --- |
| Deney sonucu = ≥3 numunenin ortalaması; aralık > %15 ise geçersiz; gerekçeli hariç tutma; 2 değer kalırsa sonlandır | `conformity.ts` `evaluateSet` | TS 13515 Ek B1.2 (6) ile uyumlu ✅ |
| 28 günlük sonuç 7 günlükten düşükse dikkate alma; ≥3 numunede tek düşük küpü çıkar | `evaluateSet` | B1.2 (7) NOT 2 ile uyumlu ✅ |
| Kabul kriterleri n=1: fck; n=2–4: fck+1 ve fck−4; n≥5: fck+2 ve fck−4 | `evaluateGroup` | Çizelge B1.3 ile uyumlu ✅ |
| Basınç dayanımı, su emme, tane yoğunluğu, nem, yığın yoğunluğu | `concrete.ts`, `aggregate-physical.ts` | Önceki oturumda standartla doğrulandı ✅ |

## 3. Standartla karşılaştırınca bulunan EKSİKLER

### Kritik (ürünün güvenilirliği / global satış)

**K1. Uygunluk yalnızca Türkiye kuralıyla çalışıyor.** TS 13515 B1.3 Türkiye'ye özgü şantiye kabul kuralı. Dünyada hazır beton üreticisinin bağlayıcı kuralı EN 206 madde 8: ilk üretim (az sonuç) ve sürekli üretim (≥15 sonuç, standart sapma ile). Bunlar yok. *Öneri:* "Standart profili" (EN 206 çekirdek + ulusal ek: TR=TS 13515; ileride DE/UK/FR/ASTM) ve üretici tarafı uygunluk modülü (ortalama, σ, kontrol kartı).

**K2. Numune alma planı hesaplayıcısı yok.** TS 13515 Çizelge B1.1: günlük beton hacmine (veya döşeme/perde alanına) göre asgari numune takımı sayısı; yüksek dayanımda (≥C55/67) iki katı; iki numune alınan yük arası ≥25 m³; gün içinde tek yük gelirse 2 takım alınır ve yalnızca 2. kriter uygulanır. Kodda yok. *Etki:* "Bugün kaç numune almalıyım?" sorusunun cevabı uygulamada olmalı; bu, rakiplerde bile nadir olan güçlü bir farklılaştırıcı.

**K3. Kıvam ve sınıf modeli dar (S1–S5, yalnızca `C…/…`).** Veritabanında `consistency_class ~ ^S[1-5]$`, `concrete_class ~ ^C[0-9]{1,3}/[0-9]{1,3}$`. Eksik: F1–F6 (yayılma), SF (KYB), V (Vebe), C (sıkıştırılabilme), hafif beton LC, ağır beton. Standartlarda bu yöntemler var (TS EN 12350-4/-5/-8/-10/-11) ve elimizde. Kıvam sapma toleransı (Çizelge 21/23) uygulanmıyor, "TS EN 206 yok" gerekçesiyle ⚠️ duruyor.

**K4. Maruz kalma sınıfları (X0, XC, XD, XS, XF, XA), klor sınıfı, en büyük tane, w/c, çimento dozajı yok.** Bunlar TS EN 206 / TS 13515 sınıflandırmasının kalbi (TS 13515 bölüm 4 ve 5). Reçete ve sevkiyat kaydı bu bilgiyi taşımıyor; "şartnameye uygun beton mu" sorusu cevaplanamaz. Hazır beton müşterisi için (özellikle ihale/denetim) kritik.

**K5. Üretici beyanı / "dayanım gelişimi" (7/28 oranı) kullanıcıya verme.** TS 13515 B1.2 (7): oranı imalatçı TS EN 206 madde 7.2'ye göre kullanıcıya vermeli. Uygulama oranı kendi geçmişinden tahmin ediyor (güzel), ama resmi beyan/teslim belgesi akışı yok.

### Yüksek (mobil modül boşlukları)

**Y1. Kırım ekranı (mobil) yalnızca yük + cihaz alıyor.** Şema (`test_methods.raw_schema`) boyut (uzunluk/genişlik/yükseklik/çap), kütle ve kırılma şekli alanlarını tanımlıyor, mobil bunları sormuyor. TS EN 12390-3 kırılma şeklinin ve yükleme hızının (0,6±0,2 MPa/s) rapora girmesini bekler; uygunsuz kırılma şekli sonucu şüpheli yapar. Yoğunluk (kütle/hacim, 12390-7) de bu veriden bedavaya gelir.

**Y2. Kalıp bekletme / kür kuralları denetlenmiyor.** TS 13515 B1.2 (6): kalıpta 16–72 saat (önerilen 24±4 saat) 20±5 °C (sıcak iklimde 25±5), sonra 20±2 °C suda veya %95 nemli odada küre. Mobilde kalıp sökme saati, bekletme sıcaklığı ve kür ortamı için kayıt/uyarı yok. Bunlar dayanım sonucunun geçerliliğini doğrudan etkiler (rakipler de bunu yapmıyor, fırsat).

**Y3. Taze beton deneyleri eksik.** Mobil numune formunda çökme, hava, beton/ortam sıcaklığı var. Taze birim hacim kütlesi (12350-6; hesap kodu hazır `calculateFreshDensity`), yayılma/KYB, su ilavesi (şantiyede eklenen su kaydı) mobil forma bağlı değil. Nexplore gibi rakiplerde "şantiyede eklenen su" ve buharlaşma uyarısı var.

**Y4. Saha Kontrol modülü yalnızca webde.** Menüde var (web), mobilde yok; sahada çalışan kişi için mobil olması gerekir.

**Y5. Barkod / QR ile numune etiketi yok.** Rakiplerin ortak özelliği (Loop QC, Forney tarzı sistemler, Nexplore): küpe QR etiket, kırımda taranınca numune verisi açılır. Elle seçim yerine tarama hem hatayı hem süreyi azaltır.

**Y6. Dil/ölçü/saat dilimi Türkiye'ye sabit** (denetim raporu O1: 22 yerde `+03:00`). Global hedefle çelişir: saat dilimi, tarih biçimi, birim (MPa ↔ psi, mm ↔ inç, kg/m³ ↔ lb/yd³) şirket ayarından gelmeli.

### Orta

- **O1.** Agrega modülü yalnızca elek analizi ve metilen mavisi; standart setinde olup henüz bağlanmayanlar: kum eşdeğeri (933-8), yassılık/şekil indeksi (933-3/-4), Los Angeles (1097-2), su emme/yoğunluk (kodda var, mobilde yok), yığın yoğunluğu (aynı). 1097-10 isteğe bağlı.
- **O2.** Çimento (197-1/-2), katkı (934-x), mineral katkı (450-1, 13263, 15167), lif (14889) için "kabul kaydı" (parti, sertifika, tarih) menüsü; setimizde standartları var ama menü yok.
- **O3.** Karot / yerinde dayanım (EN 12504-1, EN 13791): TS 13515 B1.3.3 uygunsuz sonuçta karot yolunu gösteriyor; modül yok.
- **O4.** Cihaz kalibrasyonu: 30 gün kala uyarı var; ISO/IEC 17025 elimizde olmadığından ⚠️ onay bekliyor.
- **O5.** Hata izleme yalnızca yeni (Sentry); derlemeye girdiğinde doğrulanacak.

## 4. Rakipler: ne yapıyorlar, biz nerede duruyoruz

| Ürün | Güçlü yanları (kaynaklı) | BetonIQ karşılaştırma |
| --- | --- | --- |
| Giatec SmartMix | Numune yönetimi uçtan uca, akıllı numune gruplama, merkezi rapor, karışım tasarımı, batch izleme, şartname teslim (submittal), QC panoları, API | Bizde reçete + numune + rapor var; batch izleme ve submittal yok |
| COMMANDqc (Command Alkon) | Hazır beton ERP ile entegre kalite kontrol | Entegrasyon yok; hedef kitle büyük firmalar |
| Loop QC | Ücretsiz iPhone uygulaması; QR/barkod, kalıplama verisi, kırım verisi hızlı giriş, telefon fotoğrafı, kırılma şekli ekranı, pres entegrasyonu | Bizde Android + web + çevrimdışı eşitleme var; QR ve pres entegrasyonu yok; ücretsiz rakip fiyat baskısı yaratır |
| Nexplore CONCRETE | Sipariş, teslim, kalite, belgelendirme; QR/API ile irsaliye; şantiyede eklenen su, buharlaşma hesabı ve uyarısı, varış raporu | Sevkiyat var; sipariş akışı, su ilavesi ve buharlaşma yok |
| StonemontQCM, AICrete | Merkezi QC, karışım optimizasyonu, canlı irsaliye izleme (AICrete) | Optimizasyon/AI yok |
| LASTRADA, KeyLAB, eFieldData | Laboratuvar yönetimi/LIMS; sahadan laboratuvara iş emri, fatura | Bizde LIMS ve iş emri yok (hedef çok geniş) |
| Forney tipi entegre yazılım | Pres bağlantısı: QR okut, numune verisi presse yüklensin, sonuç otomatik buluta | Pres entegrasyonu fırsat; donanım bağımlı |
| EBİS (Türkiye resmî) | Zorunlu devlet sistemi: etiketli numune, el terminali, merkezi onay; cihazlar kuruluşa ait | Biz manuel takip (`ebis_records`); EBİS'in yerine geçmeyiz, **tamamlayıcıyız** |

**Rakip araştırmasının sınırı:** Bulduğumuz kaynakların çoğu satıcı pazarlama sayfası. Fiyat, offline desteği ve EN 206 istatistik uygunluk özelliği hiçbirinde belgelenmemiş. Bu **boşluk bizim için fırsat**: bulduğumuz rakiplerin hiçbiri EN 206 uygunluk istatistiğini veya standart-profil mantığını açıkça sunmuyor.

## 5. Bizim artılarımız (güçlendirilecekler)

1. Standarda gömülü hesap + uygunluk kararı (kimse bunu net sunmuyor) → **K1, K2 ile global ve kanıtlanabilir yap**.
2. Çevrimdışı eşitleme (saha çekmeyen yerde), Türkçe/İngilizce, rol bazlı yetki, denetim kaydı, kesinleşen sonucun kilidi ve revizyon geçmişi (ISO 17025 mantığı).
3. 7→28 gün tahmini (kendi geçmişinden) ve vadesi gelen kırım takibi: erken uyarı olarak büyütülebilir (risk panosu).
4. Self-servis SaaS + mağaza dağıtımı; rakiplerin çoğu kurumsal satış ister.
5. Demo şirket ile ilk dakikada 28 günlük döngüyü gösterme.

## 6. Önerilen yol haritası (öncelik sırası)

1. **Standart profili altyapısı** (K1): şirket başına profil (EN 206 çekirdek, TR=TS 13515 eki, ileride diğerleri); birim ve saat dilimi ayarı (Y6).
2. **Mobil Kırım ekranını standarda tamamla** (Y1): boyut, kütle, kırılma şekli, yükleme hızı; yoğunluk otomatik.
3. **Numune planı hesaplayıcısı** (K2) + mobil "Bugün kaç numune?" ekranı.
4. **Kıvam/sınıf modelini genişlet** (K3): F, SF, V, C, LC; maruz kalma sınıfları ve reçete alanları (K4).
5. **Kalıp/kür denetimi** (Y2) ve **taze beton deneyleri** (Y3).
6. **Saha Kontrol'ü mobile al** (Y4), **QR etiket** (Y5).
7. **Üretici uygunluğu (EN 206 madde 8) ve kontrol kartları**: ancak TS EN 206+A2 nüshası temin edilince doğrulanarak.
8. Agrega deneylerini tamamla (O1), malzeme kabul kayıtları (O2).

## 7. Sahibinden gereken

- **TS EN 206+A2:2021 nüshası**: 8. bölümdeki doğrulama eski baskıya (2013+A1:2017) dayanıyor; güncel baskıyla farkı bu nüshayla kapanır. Alternatif: yeni EN 206 (2026) çıktıysa o.
- TS EN 12390-1/-7, TS EN 933-1/-8, TS EN 1097-2, TS EN 1008 (agrega deneyleri ve yoğunluk için). Nevzat Bey klasöründe yok.
- Hangi ülkeler önce hedefleniyor (profil sırası: örn. Almanya, Birleşik Krallık, Körfez, ABD/ASTM?).

## 8. Nevzat Bey klasöründen doğrulama (TS EN 206:2013+A1:2017)

> Kaynak: `NEVZAT BEY/STANDARTLAR/Standardlar ALİ KAPLAN.zip` içindeki **TS EN 206:2013+A1:2017**. Bu baskı güncel TS 13515'in atıf yaptığı **TS EN 206+A2:2021'den eskidir**; çizelgeler büyük ölçüde aynı kalır ama A2 farkları nüshayla kontrol edilmelidir. Sayılar aşağıya yalnızca parametre olarak alındı.

| Konu | EN 206 maddesi | Bulgu | Durum |
| --- | --- | --- | --- |
| Çökme sınıfları | Çizelge 3 | S1 10–40, S2 50–90, S3 100–150, S4 160–210, S5 ≥220 mm. Koddaki `SLUMP_CLASSES` ile aynı | ⚠️ → ✅ (2013+A1 ile) |
| Yayılma, sıkıştırılabilme, çökme-yayılma sınıfları | Çizelge 4, 5, 6 | C0–C3 (C4 yalnız hafif beton), F1–F6, SF1–SF3 (Dmax > 40 mm için geçerli değil); viskozite VS/VF, L-kutusu, J-halkası, elek ayrışması Çizelge 7–11 | Uygulamada yok (K3) |
| Dayanım sınıfları | Çizelge 12, 13, 14 | Normal/air: C8/10…C100/115; hafif: LC8/9…LC80/88; hafif beton yoğunluk sınıfları D1,0…D2,0 | Hafif beton eksik (K3) |
| Teslim noktasında kıvam toleransı | Çizelge 21 | Sınıfın sınırından ±10 mm çökme (yalnızca mikserden ilk boşaltılan beton için ±20 mm); sıkıştırılabilme ±0,03/0,04; yayılma ±10/±20 mm; hava içeriği sapması özel | Uygulamada **yok** ("uygulanmıyor" diye notlanmıştı); eklenebilir |
| Hedef değerli kıvam toleransı | Çizelge 23 | Çökme hedefi ≤40: ±10; 50–90: ±20; ≥100: ±30 mm; yayılma ±40 mm; çökme-yayılma ±50 mm; t500 ±1 s | Uygulamada yok |
| **İlk üretim (Yöntem A)** | 8.2.1.3.2 | Ardışık 3 sonucun ortalaması fcm ≥ fck + 4 ve her sonuç fci ≥ fck − 4 | STANDARDS.md ⚠️ → ✅ (2013+A1) |
| **Sürekli üretim (Yöntem B)** | 8.2.1.3.2 | ≥15 sonuç, fcm ≥ fck + 1,48σ; değerlendirme dönemi: 3 ayda <35 sonuç → 6 ayı aşmayan, ≥15 ve ≤35 sonuç; ≥35 sonuç → 3 ayı aşmayan, ≥15 sonuç | ⚠️ → ✅ (2013+A1) |
| Standart sapma doğrulama | Çizelge 19 | Mevcut σ ile yeni sn oranı sınırları: n=15–19: 0,63–1,37; 20–24: 0,68–1,31; 25–29: 0,72–1,28; 30–34: 0,74–1,26; 35: 0,76–1,24. İlk σ, başlangıç üretiminin sonunda ≥35 ardışık sonuçtan (3 ayı aşan sürede) hesaplanır | Uygulamada yok (K1) |
| Beton ailesi kriteri | Çizelge 18 | Aile üyesi için n adet sonucun ortalaması: n=2: fck+1,0, 3: +2,0 vb. (tablo okunurken kayıyor; nüshadan doğrulanmalı) | Uygulamada yok |
| Yöntem C (kontrol kartları) | 8.2.1.3.2 (9)–(11), Ek H | Cusum / Shewhart; ortalama çıkış kalitesi (AOQ) ≤ %5; CEN/TR 16369 | Uygulamada yok (K1'in uzantısı) |
| Asgari numune sıklığı | Çizelge 17 | **Başlangıç:** ilk 50 m³'te 3 numune, sonra FPC belgeli betonda her 200 m³ veya 3 imalat günü; belgesiz betonda her 150 m³ veya her imalat günü için 1 takım. **Sürekli (≥35 sonuç):** daha seyrek (400 m³ / 5 imalat günü / takvim ayı gibi); σ üst sınırı aşılırsa başlangıç sıklığına dönülür. *(Tablo metinde bozuk çıktı; sıklıklar nüshadan teyit edilmeli)* | Uygulamada yok (K2'nin üretici tarafı) |
| 15% sapma kuralı | 8.2.1.2 (4) | Aynı harmandan ≥2 numunede herhangi biri ortalamadan %15'ten fazla sapıyorsa hepsi reddedilir (gerekçeli hariç tutma hariç). TS 13515 Ek B1 bunu "aralık ≤ ortalamanın %15'i" diye ≥3 numune için daraltıyor | İki ayrı kural: **EN 206 profili ≠ TS 13515 profili**; kod yalnızca TR kuralını biliyor |
| Yaş | 8.2.1.1 (9) | Dayanım farklı yaş için belirtildiyse değerlendirme o yaştaki numunelerle | Uygulama 28 gün varsayıyor |
| Süre kesintisi | 8.2.1.1 (7) | 12 aydan fazla üretim kesintisi → yeniden başlangıç üretimi | Uygulamada yok |

### Bu doğrulamadan çıkan somut iş

1. **`standard_profile` kavramı**: `EN206` (Yöntem A/B/C, %15 kuralı) ve `TS13515_B1` (şantiye kabulü). Kod şu an yalnızca ikincisini biliyor.
2. **`conformity.ts` genişlemesi**: `evaluateInitialProduction` (n=3 pencereli), `evaluateContinuousProduction` (≥15 sonuç, σ, 1,48σ), `verifyStandardDeviation` (Çizelge 19), kontrol kartı verisi (Shewhart/CUSUM).
3. **Kıvam modülü**: F, C, SF sınıfları + Çizelge 21/23 toleransları (S sınıfı için hemen uygulanabilir).
4. **Numune planı**: TS 13515 Çizelge B1.1 (şantiye) ve EN 206 Çizelge 17 (üretici) iki ayrı hesaplayıcı.
5. Eski baskı uyarısı: tüm bu değerler "2013+A1'e göre doğrulandı, A2:2021 ile teyit bekliyor" notuyla `docs/STANDARDS.md`'ye işlendi.

### Nevzat Bey klasöründe başka ne var

Yeni bir şey yok: TS EN 206-1 ve Ulusal Ek (eski baskı, yılı dosyadan doğrulanmadı), TS 13515 (2019), TS 802 (dosya adına göre 2009 sürümü; STANDARDS.md Mart 2016 baskısına atıf yapıyor, o nüsha bu klasörlerde yok), TS 11222, TS 3068/3351 (yerini TS EN 12390-2 ve TS 1247 almış), TS 1248 (yerini TS 1247 almış), TS 3440, TS 3452, TS EN 197-1/TS 22 (eski çimento), TS 706 (1980 eski agrega), TS 708 (donatı çeliği). Aranan **TS EN 12390-1/-7, 933-x, 1097-2, 1008, 17025 hiçbir klasörde yok**.

## 9. TS EN 206+A2:2021 ile teyit (2026-12-14)

Sahibin verdiği Scribd bağlantısından TS EN 206+A2:2021 (TSE, Nisan 2021) okundu. Yöntem A/B, Çizelge 17 (numune sıklığı), 18 (aile kriteri), 19 (σ oran sınırları), 21 ve 23 (kıvam toleransları) 2013+A1 ile aynı çıktı; bölüm 8 değerleri ✅. Çizelge 17 ve 18 artık okunabildi (STANDARDS.md'ye işlendi). Kodda henüz olmayanlar: numune sıklığı hesaplayıcısı (üretici tarafı), aile kriteri, Çizelge 21 kıvam toleransının ekranlara bağlanması. Hâlâ eksik: TS EN 12390-1/-7, 933-1/-8, 1097-2, 1008, 17025.


## 10. Scribd'den okunan ek standartlar (2026-12-14)

- **TS EN 12390-7 (Nisan 2002 baskısı; güncel EN 12390-7:2019 değil, ⚠️ eski)**: yoğunluk = kütle/hacim, sonuç en yakın 10 kg/m³'e yuvarlanır; hacim su ile yer değiştirme (referans), gerçek ölçülerle hesap veya yalnızca küpte belirtilmiş boyutlarla; kütle %0,1 doğrulukla tartılır, kumpas ±%0,5; suyun 20 °C'de yoğunluğu 998 kg/m³ alınır; raporda numune durumu (teslim/doygun/etüv kurusu) ve hacim yöntemi yazılır. Mobil Kırım'a kütle ve boyut alanı eklerken kullanılacak.
- **TS EN 12390-1 (Eylül 2021, güncel)**: Scribd sayfasında yalnızca kapak ve içindekiler metni geldi, gövde okunamadı; boyut toleransları doğrulanamadı.
- Aranacaklar: 933-1/-8, 1097-2, 1008, 12504-1, 13791, 17025.


### Ek okumalar (Scribd, ⚠️ eski baskılar, sayı değerleri 'doğrulanacak')

- **TS EN 1097-2 (Temmuz 2010)** Los Angeles: deney numunesi kısmı (5000±50) g; 11 çelik bilye, her biri 400–445 g, toplam 4690–4860 g; tambur 31–33 devir/dk, 500 devir; sonuç 1,6 mm elek üstü kalan kütle m (g) ile LA = (5000−m)/50, en yakın tam sayıya yuvarlanır; rapora tane aralıkları yazılır. Tane aralığı (10–14 mm) bu okumada doğrulanmadı. Agrega modülüne 'Los Angeles' deneyi eklenebilir.
- **TS EN 1008 (Nisan 2003)** karma suyu: azamî klorür 500 mg/L (öngerilmeli), 1000 mg/L (donatılı), 4500 mg/L (donatısız); sülfat (SO4) en çok 2000 mg/L; ön muayenede yağ/yağlar, deterjan köpüğü 2 dk içinde kaybolmalı vb. Malzeme kabul kaydı modülü için.
- Bulunan ama okunmayan bağlantılar: TS EN 933-1, 933-3, 933-9, 933-10, 933-5, 933-4 (933-8 kum eşdeğeri doğrudan çıkmadı), TS EN 1097-1/-5/-6/-9, 12504-1, 13791.


### TS EN 12390-1 → EN 12390-1:2021 (BS EN 12390-1:2021 İngilizce metninden, Scribd; TS 2021 nüshasının gövdesi okunamadığı için)

- **Küp:** belirtilen boyut (d) tolerans %1,0 (kalıplanmış yüzeyler arası); üst mala yüzü ile alt yüz arası %1,5; yük taşıyan yüzeylerin düzlük toleransı 0,0006·d mm; yanların tabana dikliği 0,5 mm.
- **Silindir:** nominal çaplar 100, 113, 150, 200, 250, 300 mm; belirtilen boyut nominalin ±%10'u içinde seçilebilir; çap toleransı %1,0; yük yüzeyi düzlüğü 0,0006·d mm; yan yüzün uç yüzlere dikliği ≈ 0,007·d mm (sayıdaki boşluk nedeniyle ⚠️ doğrulanacak); yükseklik (2d) toleransı %5; yarmada çekme için doğrultman çizgisinin doğruluğu 0,2 mm.
- **Prizma:** nominal 70–300 mm; ±%10; tolerans %1,0.
- **Kalibre kalıpta üretildiği belgeliyse** yalnızca boyut toleransları (küp: 4.2.3.1–2; silindir: 4.3.3.1, .2, .4) kontrol edilir; aksi halde numune her seferinde ölçülmeli (5. madde). Kalıplar su geçirmez ve emici olmayan yapıda olmalı. Mobil Kırım'da 'kalibre kalıp var mı' ve ölçülen boyut alanları için temel.


### TS EN 933-3 (Nisan 2012, EN 933-3:2012 ile birebir; Scribd) - yassılık endeksi

- Kapsam: 4 mm altı ve 100 mm üstü tanelere uygulanmaz; 4 mm altı ve 100 mm üstü taneler tartılıp işlem dışı bırakılır.
- Yöntem: numune (110±5) °C'ta sabit kütleye kurutulur (M0); deney elekleriyle (100–80–63–50–40–31,5–25–20–16–12,5–10–8–6,3–5–4 mm) fraksiyonlara ayrılır; her fraksiyon (di/Di) kendi çubuklu eleğinden elenir (aralık genişliği Di/2): 80/100→50, 63/80→40, 50/63→31,5, 40/50→25, 31,5/40→20, 25/31,5→16, 20/25→12,5, 16/20→10, 12,5/16→8, 10/12,5→6,3, 8/10→5, 6,3/8→4, 5/6,3→3,15, 4/5→2,5 mm (toleranslar ±0,15…±0,5 mm).
- Hesap: FI = (M2 / M1) × 100 (M1: fraksiyon kütleleri toplamı, M2: çubuklu elekten geçenlerin toplamı), en yakın tam sayıya yuvarlanır; fraksiyon bazlı FIi = (mi / Ri) × 100. Kontrol: Ri toplamı + işlem dışı kütleler ile M0 arasındaki fark %1'den fazlaysa deney yeni numune kısmıyla tekrarlanır.
- Terazi %0,1 doğruluk; etüv (110±5) °C. Rapor: standart atfı, numune tanımı, laboratuvar, M0, FI, teslim alma tarihi. Kesinlik (Ek B): FI≈9 için r≈1,9 / R≈2,9; FI≈29 için r≈3,8 / R≈8,2; FI≈51 için r≈2,2 / R≈11,6.
- Not: elek analizi (EN 933-1) sonuçlarının aynı numunede kullanılması önerilir; agrega modülüne 'Yassılık endeksi' deneyi eklenebilir (fraksiyon tablosu hazır).


### Scribd'den okunan 7 bağlantı (2026-12-14)

- **TS EN 933-1 (Nisan 2012)**: kodla uyumlu. Yıkama + elek: M1 kuru kütle, M2 yıkama sonrası kuru kütle (0,063 mm elekte kalan, (110±5) °C'ta sabit kütle); ince oranı f = ((M1−M2)+P)/M1×100; **Ri toplamı + P ile M2 arasındaki fark %1'i aşarsa deney tekrarlanır** (sieve.ts'teki %1 uyarısı ✅). Deney numunesi asgari kütleleri (Çizelge 1): D=32 mm için 10 kg, 16 için 2,6 kg, 8 için 0,6 kg, ≤4 için 0,2 kg (90 mm için 80 kg). **Eksik:** her eleğin aşırı yüklenme sınırı (elek alanı ve göz açıklığına bağlı, kg/elek) kodda yok, ekranda uyarı olarak eklenebilir; hafif agregada elek üzerinde tek tabakadan fazla tane kalmamalı. Mekanik eleme süresi cihaza göre seçilir.
- **TS EN 933-3 (2012)**: yassılık endeksi, yukarıdaki bölümde işlendi.
- **TS EN 933-4 (Nisan 2009, EN 933-4:2008)** şekil indeksi: 4–63 mm iri agrega; parmak kumpasıyla L/E > 3 olan taneler 'kübik olmayan'; fraksiyonlar Di ≤ 2·di olacak şekilde ayrılır (4; 5,6; 8; 10; 11,2; 12,5; 16; 22,4; 31,5; 45; 63 mm serisi); test numunesi asgari kütleleri (Tablo 1) metinde karışık geldi, ⚠️ doğrulanacak, değer girilmedi; **bir fraksiyon M0'ın %10'undan azsa atılır**; her fraksiyonda en az 100 tane kalmalı; SI = (ΣM2i / ΣM1i) × 100, en yakın tam sayıya yuvarlanır; azaltılmış fraksiyonlarda ağırlıklı ortalama.
- **TS EN 933-9 (Mart 2001, EN 933-9:1998; ⚠️ eski baskı)**: boya çözeltisi 10 g/L'dir (metilen mavisi saflık ≥ %98,5, toz (100±5) °C'ta kurutulup su muhtevası düzeltilir) → methylene-blue.ts'teki "×10, 10 g/L varsayımı" bu baskıyla ✅; lekeli test (Madde 8.1) pozitifse kum şartnameye uygun varsayılabilir, negatifse Madde 8.3 tayini tam yapılır. Güncel baskı EN 933-9:2022 ile teyit önerilir.
- **TS EN 933-5**: Scribd metni bozuk kodlamayla geldi, okunamadı. **TS EN 933-10**: filler elemesi; betonda kullanılmıyor, atlandı.
- **TS EN ISO/IEC 17025 (Nisan 2012 = ISO/IEC 17025:2005; ⚠️ eski, 2017 sürümü güncel)**: laboratuvar cihaz kaydı (5.5.5) en az şunları içermeli: a) cihaz kimliği, b) üretici/tip/seri no, c) şartnameye uygunluğu gösteren kontroller, d) yeri, e) üretici talimatı, f) tüm kalibrasyonların ve ayarların tarih/sonuç/sertifika/kabul kriteri/sonraki kalibrasyon, g) bakım planı ve yapılan bakımlar, h) hasar/arıza/tadilat/tamir. **BetonIQ'da `devices` + `device_calibrations`** (a, b, d kısmen, f) var; **eksik: c (ara kontroller), e, g (bakım planı/kaydı), h (arıza/tamir kaydı)**. Uygun olmayan iş yönetimi (4.9: iş durdur, raporu alıkoy, önemini değerlendir, müşteriyi bilgilendir) ile DÖF modülü örtüşüyor. Güncel 17025:2017 (risk tabanlı, karar kuralı, ölçüm belirsizliği) ile fark kontrol edilmeli.


### 2026 standartlar.zip içinden okunan (2026-12-14) — TS EN 12390-3:2019 ve 12390-2

- **TS EN 12390-3:2019 (basınç dayanımı)** — güncel baskı, ✅: kür ortamından çıkan numune en geç **10 saat** içinde kırılır; laboratuvar ve makine **(20±5) °C** (sıcak iklimde (25±5) °C); 4 saatten fazla beklerse nem kaybına karşı örtülür; küp numune, **döküm yönüne dik** yükleme (kalıptan çıkan yüzeyler plakaya), numune merkezden en fazla **%1** sapar; **yükleme hızı (0,6±0,2) MPa/s sabit**, kırılma yükünün ~%30'una kadar ilk yük, sonra darbesiz sabit hız (seçilen hızın ±%10'u); en büyük yük kN olarak kaydedilir; kırılma tipi Şekil 1/3 (kabul edilir) veya Şekil 2/4 (kabul edilmez) ile kaydedilir; ölçü toleransı dışı numune Ek B'ye göre reddedilir/düzeltilir/denenir; hasarlı veya balık peteği görünümlü numunenin durumu rapora yazılır. **Uygulamada yok:** numune ölçüleri, kütle, kırılma tipi, yükleme hızı alanları (mobil Kırım ekranı).
- **TS EN 12390-2 (numune yapımı ve kür)** — ✅: numune kalıpta **16 saatten az olmamak, 3 günden fazla olmamak** üzere (20±5) °C (sıcak iklimde (25±5) °C) ortamda, şok/titreşim/kurumadan korunarak bekler (hızlı sertleşen betonda 16 saatten önce de çıkarılabilir); kalıptan sonra **(20±2) °C suda** veya **(20±2) °C ve bağıl nem ≥%95 kür odasında** saklanır; anlaşmazlıkta **su içinde kür referanstır**; numune kayıtları deneye kadar izlenebilir tutulur; nakliyede sıcaklık ve nem kaybı önlenir. **Uygulamada yok:** kalıpta bekleme süresi ve kür sıcaklığı/yöntemi kaydı ile uyarısı.
- Zip'te ayrıca var, henüz okunmadı: 12350-1, -2, -4, -5, -6, -7, -8, -10, -11; 1097-3, -5, -6, -10; 197-1/-2; 934 serisi; 450-1; 14889; 15167-1; 13263-1; ISO 9001; TS 500, TS 1247, TS 706 (12620).
- 1,07 MB 12390-2 / 1,56 MB 12390-3 PDF'lerde baskı filigranı var (TSE lisanslı kopya); metin kopyalanmadı, yalnız sayı ve madde özeti alındı.

### TS EN 12350-1, -2, -7 (zip'ten, 2026-12-14; yalnız sayı ve madde özeti)

- **12350-2 çökme:** 10–210 mm aralığında geçerli; koni 200±2 (taban) / 100±2 (üst) / 300±2 mm (yükseklik); koni 2–5 sn'de sabit hızla çekilir; doldurmadan çekmeye kesintisiz toplam 150 sn; sonuç **en yakın 10 mm'ye** yuvarlanır; çökme biçimi (gerçek / kayma / ezilme) kaydedilir. Uygulamada: yuvarlama ve çökme biçimi alanı doğrulanacak.
- **12350-7 hava (basınç yöntemi):** Dmax ≤ 63 mm normal ağırlıklı beton; **çökmesi 10 mm'den az betonda uygun değil**; kap ≥ 5 L; basınç göstergesi 0,2 MPa'a kadar; sonuç **en yakın %0,1**; iki yöntem (su sütunu / basınç göstergeli). Uygulamada: hava %0,1 yuvarlama ve "çökme < 10 mm ise yöntem uygun değil" uyarısı yok.
- **12350-1 numune alma:** kap en küçük boyutu ≥ 4×Dmax ve ≥ 150 mm, hacim ≥ 5 L; sürekli karıştırıcıdan 1 dk'da boşalan miktar esas; numune alma tarihi ve saati kaydedilir; sıcaklık, sonda betona yaklaşık 50 mm daldırıldıktan sonra ölçülür (süre ve okuma kuralı için maddeye bakılacak, doğrulanacak). Uygulamada: numune alma saati var, kontrol edilecek.
- Okunmadı: 12350-4, -5, -6, -8, -10, -11 (kıvam sınıfları, yayılma, yoğunluk, SCC) ve 1097 serisi, 197, 934, 450, TS 500.

### zip'teki kalan standartların taranması (2026-12-14) — yalnız sayı ve madde özeti, metin kopyalanmadı

**Taze beton (TS EN 12350 serisi, 2019 baskıları)**
- **12350-5 yayılma tablası:** 340–600 mm yayılma aralığında; Dmax ≤ 63 mm; huni 1–3 sn'de çekilir; çekmeden 10 sn sonra tabla 1–3 sn'de kaldırılıp düşürülür; iki dik çap ölçülür, **her biri ve ortalama 10 mm'ye yuvarlanır**.
- **12350-8 kendiliğinden yerleşen (SCC) çökme-yayılma:** huni 1–3 sn'de çekilir; **t500 en yakın 0,5 sn**; yayılma çapları d1, d2 en yakın 10 mm; **d1 ile d2 farkı 50 mm'den büyükse** deney geçersiz sayılır/uyarılır; sonuç SF 10 mm'ye yuvarlanır. Uygulamada yok (SCC ekranı yok).
- **12350-6 birim hacim kütle:** kap 0,01 kg duyarlıkla tartılır; kap hacmi 998 kg/m³ suya göre bulunur; **sonuç en yakın 10 kg/m³** → `calculateFreshDensity` ile ✅.
- **12350-4 sıkıştırılabilirlik derecesi:** Dmax ≤ 63 mm; sonuç **0,01 hanesine** yuvarlanır. Uygulamada yok.
- **12350-10 L-kutusu:** numune ≥ 14 L; H1, H2 mm'ye yuvarlanır; **PL oranı en yakın 0,05**. Uygulamada yok.
- **12350-11 elek ayrışması:** 15 dk bekletme, 5 mm elek; **SR en yakın %1**. Uygulamada yok.
- **12350-7 hava:** yukarıda; sonuç %0,1; çökme < 10 mm betonda uygun değil.
- **Not:** Uygulama tüm taze beton tiplerini desteklemeli; şu an yalnız çökme, hava, sıcaklık, birim hacim kütle var. SCC/yayılma/L-kutusu eklenirse yuvarlama kuralları yukarıdaki gibi olmalı.

**Agrega (1097 serisi, TS 706)**
- **1097-6 tane yoğunluğu ve su emme (güncel baskı):** tel sepet (31,5–63 mm), piknometre (4–31,5 mm ve 0,063–4 mm); su sıcaklığı **(22±3) °C**; 24 saat suya doygunluk; kurutma **(110±5) °C**, sabit kütle = ≥1 saat arayla tartımlar arası fark ≤ %0,1; tartım duyarlığı numune kütlesinin %0,1'i; **yoğunluk 0,01 Mg/m³, su emme %0,1**; su yoğunluğu tablosu 5–30 °C — `aggregate-physical.ts` tablosu satır satır ✅ (20 °C = 0,9982; 23 °C = 0,9975; 30 °C = 0,9956).
- **1097-3 gevşek yığın yoğunluğu (Nisan 1999):** 3 numune ortalaması; **normal agregada 0,01 Mg/m³**, hafif agregada 0,001; boşluk % = (ρp − ρb)/ρp × 100 — `calculateBulkDensity` ✅.
- **1097-5 rutubet (kurutma ile):** (110±5) °C sabit kütle (%0,1 kuralı); minimum numune: D ≥ 1 mm için 0,2·D kg, D < 1 mm için 0,2 kg; sonuç %0,1 — `calculateMoisture` ✅. **Eksik:** minimum numune kütlesi uyarısı yok.
- **1097-10 su emme yüksekliği (filler):** ilgili değil.
- **TS 706 / EN 12620 (Çizelge 2, 3, 11):** `standard-limits.ts` daha önce kontrol edildi (2026-12-04) ✅.

**Çimento ve katkılar**
- **TS EN 197-1:** dayanım sınıfları **32,5 / 42,5 / 52,5**; erken dayanım **L (yalnız CEM III) / N / R**; 28 gün sınırları 32,5: 32,5–52,5; 42,5: 42,5–62,5; 52,5: ≥52,5 MPa; priz başlangıcı en az 75 / 60 / 45 dk; sülfata dayanıklı gösterim SR (CEM I-SR 0/3/5, CEM III/B-SR, CEM IV/A-SR ...). Uygulamada çimento tipi **serbest metin** (`CEM I 42,5 R` örneği) → biçim doğrulaması yok, **eksik:** tip/sınıf/erken dayanım listesi.
- **TS EN 197-2:** uygunluk değerlendirmesi; ilgisi sınırlı.
- **TS EN 450-1:** uçucu kül; kızdırma kaybı kategori A ≤ %5,0 / B ≤ %7,0 / C ≤ %9,0; klorür ≤ %0,10; SO₃ ≤ %3,0; incelik kategori N ≤ %40 / S ≤ %12; aktivite indeksi 28 gün ≥ %75, 90 gün ≥ %85. Betonda katkı hesabı için (k değeri) gerekli, uygulamada yok.
- **TS EN 15167-1 (GGBS):** MgO ≤ %18, sülfür ≤ %2,0, klorür ≤ %0,10, aktiflik 7 gün ≥ %45, 28 gün ≥ %70; sülfata dayanıklı çimento için ayrıca Blaine ≥ 300 m²/kg, C3A %6–12, alkali %0,5–1,2 (**doğrulanacak**).
- **TS EN 13263-1 (silis dumanı), 14889-1/-2 (lif), 934-1/-2/-3/-4/-5/-6 (kimyasal katkılar):** 934-2'de katkı dozajı çimento kütlesinin yüzdesi olarak beyan edilir; şahit betona göre **su azaltma ≥ %5** (plastikleştirici) gibi etkinlik sınırları vardır; klorür/alkali sınırları için maddeler okunmadı (**doğrulanacak**). Uygulamada katkı kaydı yok; reçeteye katkı adı/dozaj alanı önerilir. 
- **ISO 9001:** kalite yönetim sistemi; BetonIQ'da DÖF/denetim modüllerinin dayanağı (kayıtlı bilgi, düzeltici faaliyet), sayısal değer yok.

**Yapı ve uygulama (TS 500, TS 1247)**
- **TS 1247:** normal koşul = ortam ortalama sıcaklığı **+5 ile +30 °C**; bu aralığın dışında soğuk/sıcak hava betonu kuralları devreye girer; döküm sırasında hava sıcaklığı, nem ve rüzgâr kaydedilmesi istenir. Uygulamada ortam sıcaklığı alanı var; **eksik:** +5/+30 °C dışında uyarı.
- **TS 500:** çökme, su/çimento ve beton kalitesi ilişkisini belirtir; sayısal asgari değerler için ek çalışma gerekir (kod şu an kullanmıyor).

**Kodla uyum özeti (2026-12-14)**
- ✅ Basınç dayanımı 0,1 MPa, taze beton yoğunluğu 10 kg/m³, çökme 10 mm, su yoğunluğu tablosu, yığın yoğunluğu 0,01 Mg/m³, rutubet %0,1, tane yoğunluğu 0,01 / su emme %0,1.
- ⚠️ Eksik/öneri: kıvam sınıfı yalnız S1–S5 (F, SF, V, C sınıfları yok); çimento tipi serbest metin; 12390-3 ve 12390-2 alanları (ölçü, kırılma tipi, yükleme hızı, kalıpta süre, kür); hava ölçümünde "çökme < 10 mm" uyarısı; ortam sıcaklığı +5/+30 °C uyarısı; 1097-5 minimum numune uyarısı; 933-1 elek aşırı yükleme uyarısı; katkı/mineral katkı kaydı.


### Uygulanan düzeltmeler (2026-12-14, ikinci tur)
- `compression-checks.ts` (+10 test): yükleme hızı (0,6±0,2 MPa/s), laboratuvar sıcaklığı (20±5 °C), kürden çıkış süresi (10 saat), çökme < 10 mm iken hava deneyi uyarısı, ortam sıcaklığı +5/+30 °C (TS 1247), hava %0,1 yuvarlama.
- Web Kırım formu: yükleme hızı sütunu, laboratuvar sıcaklığı alanı, anlık uyarılar; değerler `test_results.raw_measurements` içine yazılır (veritabanı değişikliği yok).
- Mobil Kırım: yükleme hızı ve laboratuvar sıcaklığı alanları, uyarılar. Mobil numune ekranı: hava/çökme ve ortam sıcaklığı uyarıları.
- Doğrulama: typecheck temiz, calculations 89 test, validation 21 test, admin lint temiz. Mobil lint ve ekran kontrolü yapılmadı.
- Hâlâ açık: kıvam sınıfı genişletme (F/SF/V), çimento tipi listesi, kalıpta bekleme/kür kaydı, katkı kaydı, numune alma sıklığı hesaplayıcısı.
