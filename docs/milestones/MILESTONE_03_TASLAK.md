# BetonIQ — Milestone 03 (TASLAK)

## Marka kimliği, yeni tasarım ve çok dilli altyapı (Türkçe + İngilizce)

> **Durum:** Taslak (onaylandı: sıralama ve kapsam, 2026-11-29). Tasarım yönü seçildikten sonra ayrıntılar kesinleşir.

---

## 1. Amaç

BetonIQ global bir ürün olarak mağazaya çıkacak. Şu anki arayüz işlevsel bir altyapı iskeleti; soğuk ve sıradan. Bu milestone sonunda:

- BetonIQ'nun **kendine ait bir marka kimliği** olacak: simge, logo, renkler, yazı tipi, görsel dil.
- Web paneli ve mobil uygulama bu kimlikle **yeniden tasarlanmış** olacak: sıcak, modern, güven veren.
- Arayüz **gerçek beton dünyasının görselleriyle** zenginleşecek: döküm, laboratuvar, transmikser, pompa, şantiye.
- Uygulama **Türkçe ve İngilizce** çalışacak. Cihaz ve tarayıcı diline göre açılacak, kullanıcı değiştirebilecek.
- Mağaza için gereken görseller (simge, ekran görüntüleri, tanıtım görseli) bu tasarımdan üretilmeye hazır olacak.

Satış ve mağaza yayını Milestone 09'dadır (yol haritası 2026-11-30'da yeniden sıralandı).

---

## 2. Süreç

### 2.1 Tasarım yönü seçimi (ilk adım)

**3 farklı tasarım yönü** hazırlanır. Her birinde şunlar bulunur:

- renk paleti ve yazı tipi,
- simge ve logo fikri,
- görsel dil (fotoğraf kullanımı, kartlar, ikonlar),
- örnek ekranlar: giriş/karşılama, panel (dashboard), mobil ana ekran.

Sahip birini seçer veya karışım ister. Seçilen yön ayrıntılandırılarak kesinleşir.

### 2.2 Marka kimliği

- **Uygulama simgesi:** Android uyarlanabilir simge (ön plan, arka plan, tek renk) ve iOS için hazırlık.
- **Logo:** Yatay logo, sadece işaret ve koyu/açık zemin varyantları.
- **Renk ve tipografi tasarım belirteçleri:** `packages/shared/src/theme.ts` (mobil) ve web `@theme` aynı kaynaktan.
- **Görsel kütüphanesi:** Lisansı uygun fotoğraflar, uygulamada optimize edilmiş olarak. Kaynak ve lisans bilgileri `docs/BRAND.md`'de tutulur.

### 2.3 Yeniden tasarım

**Web paneli**
- **Giriş ve kayıt ekranları:** Büyük, etkileyici beton fotoğraflarıyla.
- **Kenar menü ve üst çubuk:** Şirket logosu, daha sıcak bir renk dili.
- **Panel:** Karşılama alanı, hızlı işlem kartları ve boş durumlar. "Yakında" modülleri de görsel olarak çekici gösterilir.
- **Diğer sayfalar:** Ekip, tesisler, abonelik, ayarlar ve profil aynı dile geçirilir.
- **Kurulum sihirbazı:** Adım adım, görselli bir karşılama.

**Mobil uygulama**
- Giriş, kayıt, şirket kurulumu, panel, profil ve abonelik ekranları.
- Alt sekme çubuğu ve ikonlar.
- Açılış ekranı (splash) ve uygulama simgesi.

**Genel kurallar**
- Erişilebilirlik: yeterli renk kontrastı, okunabilir yazı boyutları, dokunma alanları.
- Fotoğraflar hızlı yüklenecek şekilde boyutlandırılır ve sıkıştırılır.
- Açık tema ana tema olur. Koyu tema bu milestone'da isteğe bağlı.

### 2.4 Çok dilli altyapı (i18n)

- **Diller:** Türkçe (varsayılan) ve İngilizce. Yeni dil eklemek yalnızca bir çeviri dosyası gerektirecek şekilde kurulur.
- **Çeviri kaynağı:** Bütün arayüz metinleri tek bir paylaşılan çeviri kaynağına taşınır (`packages/shared`). Rol, yetki ve durum etiketleri de buna dahil.
- **Web:** Dil tercihi kaydedilir; ilk açılışta tarayıcı dili kullanılır.
- **Mobil:** Cihaz dili kullanılır; profilden değiştirilebilir. `profiles.locale` alanı zaten var (`tr-TR`, `en-US`).
- **Tarih ve sayı biçimleri** dile göre gösterilir.
- **E-posta şablonları:** Kayıt, davet, şifre sıfırlama ve deneme hatırlatmaları kullanıcının diline göre gönderilir.
- **Yasal metinler:** Türkçe metinlere İngilizce sürümler eklenir. GDPR (Avrupa) uyumu için gerekli bölümler eklenir; hukukçu incelemesi gerekir.
- **Veritabanı hata mesajları:** Veritabanından gelen Türkçe hata mesajları, uygulamada hata koduna göre çevrilir.

---

### 2.5 Standartlara dayanma

- Standartlar **işin dayanağıdır, süs değildir.** Hesaplar, sınır değerler, sınıflar ve kurallar standarda göre kurulur; tahmine dayalı değer yazılmaz.
- Arayüzde kartların, fotoğrafların veya tanıtım metinlerinin altına standart kodu yazılmaz.
- Standart adı yalnızca gerçekten gerektiği yerde geçer: deney raporu ve sonuç kaydı (hangi yöntem ve baskıyla hesaplandığı, izlenebilirlik için).
- Standart haritası ve doğrulama süreci: `docs/STANDARDS.md`. Standart metni kopyalanmaz; değerler sahibin nüshasından doğrulanır.
- **Karar bekliyor:** Ayrı bir "Standartlar" menüsü açılıp her standardın kısa açıklaması (kendi cümlelerimizle) gösterilsin mi?

## 3. Kapsam dışı

- Google Play abonelik satışı ve mağaza yayını (Milestone 09).
- İş modülleri: numune, laboratuvar, agrega, saha, DÖF, raporlama, EBİS.
- Türkçe ve İngilizce dışındaki diller (altyapı hazır olur, çeviri sonra).

---

## 4. Tamamlanma kriterleri

| # | Kriter |
| --- | --- |
| 1 | Tasarım yönü seçildi ve marka kimliği kesinleşti (simge, logo, renk, yazı tipi) |
| 2 | Web paneli yeni tasarımla; tüm sayfalar aynı dilde |
| 3 | Mobil uygulama yeni tasarımla; yeni simge ve açılış ekranı |
| 4 | Beton dünyasından lisansı uygun görseller uygulamada kullanılıyor; kaynakları belgelendi |
| 5 | Arayüz Türkçe ve İngilizce; dil değiştirilebiliyor |
| 6 | E-postalar kullanıcının dilinde gidiyor |
| 7 | İngilizce yasal metin taslakları hazır (hukukçu incelemesi gerekir) |
| 8 | Mevcut testler bozulmadı; çeviri eksikleri için otomatik kontrol var |
| 9 | Dokümantasyon: `docs/BRAND.md` (marka rehberi) ve çeviri ekleme rehberi |

---

## 4.1 Durum (2026-11-30)

| # | Durum |
| --- | --- |
| 1 | ✅ Yön C, simge "Numune & grafik", Space Grotesk + Inter, dayanım eğrisi imza öğesi |
| 2 | ✅ Bütün web sayfaları yeni tasarımda |
| 3 | ✅ Mobil ekranlar yeni tasarımda; yeni simge ve açılış ekranı (mağaza simgesi native build ile, M04) |
| 4 | ✅ Lisansı belli fotoğraflar; kaynaklar `docs/BRAND.md` |
| 5 | ✅ Türkçe + İngilizce; web'de TR/EN düğmesi, mobilde Profil → Dil |
| 6 | ✅ Auth e-postaları ve deneme hatırlatmaları kullanıcının dilinde (davet: davet edenin dili) |
| 7 | ✅ İngilizce gizlilik (GDPR bölümüyle), kullanım koşulları ve KVKK taslakları; hukukçu incelemesi gerekir |
| 8 | ✅ Testler geçiyor; çeviri eksikleri için otomatik test (`packages/validation/src/i18n.test.ts`) |
| 9 | ✅ `docs/BRAND.md` ve `docs/I18N.md` |

## 5. Karar bekleyenler

1. ~~Tasarım yönü~~ → **Karar verildi (2026-11-29): Yön C "Mühendislik Zekâsı"** (gece mavisi, camgöbeği, limon; Space Grotesk + Inter). Ayrıntılar: `docs/design/marka-c.html`.
2. **Fotoğraf kaynağı:**
   - (a) Ücretsiz ve ticari kullanıma açık stok fotoğraflar (Unsplash, Pexels)
   - (b) Yapay zekâ ile üretilmiş görseller
   - (c) Kendi çektiğiniz gerçek şantiye ve laboratuvar fotoğrafları
   - (d) Ücretli stok fotoğraflar

   Öneri: Başlangıçta **(a)**. Zamanla **(c)** ile değiştirilir; en özgün ve marka için en değerli olanı bu.
3. **Simge:** Mevcut "B" harfi tamamen bırakılsın mı, yoksa geliştirilsin mi? (Yön seçiminde görülecek.)
