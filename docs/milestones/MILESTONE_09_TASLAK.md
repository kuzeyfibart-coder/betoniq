# BetonIQ — Milestone 09 (TASLAK)

> **2026-11-30:** Bu taslak eskiden Milestone 04'tü. Yol haritası yeniden sıralandı: satış, bütün modüller (M04-M08) tamamlandıktan sonra yapılır.

## Google Play'de satış: abonelik, Android sürümü ve yayına hazırlık

> **Durum:** Taslak. Onaylanmadan uygulamaya geçilmez. "Karar bekleyenler" bölümündeki sorular yanıtlandıktan sonra kesinleşir.

---

## 1. Amaç

Milestone 02 sonunda yönetim katmanı, Milestone 03 sonunda marka ve tasarım hazır olacak; ürün henüz satılamıyor. Bu milestone sonunda:

- Web paneli internette, `betoniq.app` adresinde çalışacak (eski `betoniq.kuzeyfibart.com` ek adres olarak açık).
- Gerçek bir Android uygulaması (Expo Go'suz) Google Play'e yüklenmiş olacak.
- Şirket yöneticisi uygulama içinden **Google Play aboneliği** satın alabilecek.
- Abonelik şirkete otomatik bağlanacak; salt okunur mod kalkacak.
- İptal, yenileme ve ödeme sorunları sahibin elle bir şey yapmasına gerek kalmadan işlenecek.

iOS (App Store) ve iş modülleri (numune, laboratuvar, DÖF vb.) bu milestone'un kapsamında değildir.

---

## 2. Kapsam

### 2.1 Web panelini internete açma

- **Barındırma:** Next.js 16 paneli bir barındırma servisine yüklenir (bkz. Karar 1).
- **Adres:** `betoniq.app` Hostinger'dan alındı, DNS Netlify'a bağlandı → `https://betoniq.app` (2026-12-15).
- **Ayarlar:**
  - `NEXT_PUBLIC_SITE_URL`
  - Supabase `site_url` ve yönlendirme adresleri
  - Mobil uygulamanın web adresi (`EXPO_PUBLIC_PASSWORD_RESET_URL`)

  Bu ayarlar canlı adrese göre güncellenir. Turnstile alan adı listesinde bu adres zaten var.
- **Yayına giren sayfalar:**
  - Gizlilik, kullanım koşulları ve KVKK (Google Play'e gizlilik adresi olarak verilir)
  - Kayıt ve davet bağlantıları; e-postalardaki bağlantılar artık her cihazda açılır
  - Yeni, herkese açık **`/hesap-silme`** sayfası. Google Play, uygulamayı yeniden yüklemeden hesap silme talebinde bulunulabilecek bir web adresi istiyor. Sayfa adımları anlatır ve giriş yapan kullanıcıyı silme bölümüne götürür.
- **`destek@kuzeyfibart.com`:** Gelen e-postalar Gmail'e yönlendirilir.

### 2.2 Gerçek Android sürümü (EAS Build)

- Expo'nun bulut derleme servisi **EAS Build** ile Android sürümü üretilir. Bilgisayara Android Studio kurmak gerekmez.
  - **Geliştirme sürümü:** Uygulama içi satın almayı test etmek için. Expo Go'da satın alma çalışmaz.
  - **Mağaza sürümü:** Play Store'a yüklenecek `.aab` dosyası.
- **İmzalama:** Uygulama imza anahtarını EAS güvenli şekilde saklar. Anahtar kaybolursa uygulama güncellenemez, bu yüzden yedeği de alınır.
- **Görsel kimlik:** Uygulama simgesi ve açılış ekranı BetonIQ markasına göre hazırlanır (şu an Expo'nun varsayılanları duruyor).
- Sürüm numaralandırması ve yayın notları.

### 2.3 Uygulama içi abonelik (Google Play + RevenueCat)

**Mağaza tarafı**
- Google Play Console'da abonelik ürünleri tanımlanır, her plan aylık ve yıllık:
  - `plant_1`: 1 tesis
  - `plant_3`: 2–3 tesis
  - `unlimited`: sınırsız tesis
- **RevenueCat**'e Google Play bağlanır. RevenueCat satın alma doğrulamasını sunucu tarafında yapar ve aylık gelir belirli bir eşiğe kadar ücretsizdir.

**Mobil uygulama**
- `react-native-purchases` (RevenueCat SDK) eklenir.
- **Abone ol ekranı** (yalnızca şirket yöneticisi): plan kartları, mağazanın gösterdiği fiyatlar, "Satın al" ve **"Satın alımları geri yükle"** düğmeleri.
- Satın alma, RevenueCat'te **şirket kimliğiyle** eşleştirilir (`app user id = company_id`). Abonelik kişiye değil şirkete ait olur.
- Satın alma sonrası ekran, abonelik durumunu veritabanından yeniden okur.

**Sunucu tarafı**
- Yeni Edge Function: **`revenuecat-webhook`**. RevenueCat her olayı buraya gönderir; fonksiyon gizli bir yetki başlığıyla isteğin gerçekten RevenueCat'ten geldiğini doğrular.
- Yeni tablo: **`billing_events`**. Gelen her olay değiştirilemez şekilde saklanır; olay kimliğiyle tekrar işleme engellenir.
- Yeni veritabanı fonksiyonu: **`apply_billing_event()`**. Olaya göre `company_subscriptions`'ı günceller:

| Olay | Sonuç |
| --- | --- |
| İlk satın alma / yenileme | `active`, plan ve sınırlar, `current_period_end`, `ever_paid = true` |
| Plan değişikliği | Yeni plan ve tesis sınırı |
| Ödeme sorunu | `past_due`, mağazanın ek süresi kadar `grace_ends_at` |
| İptal | `canceled`; dönem sonuna kadar yazma açık |
| Süre bitimi / iade | `expired` → salt okunur mod |

- Plan küçültülünce mevcut tesisler silinmez. Yalnızca yeni tesis eklenemez ve fazlalık yöneticiye bildirilir.
- **Uç durumlar:**
  - Aboneliği alan yönetici şirketten ayrılırsa abonelik dönem sonuna kadar sürer. Yeni yöneticiye "dönem sonunda kendi hesabınızdan yenileyin" bilgisi gösterilir.
  - Aynı mağaza aboneliği ikinci bir şirkete bağlanamaz.

**Web paneli**
- Abonelik sayfası gerçek durumu gösterir: plan, yenileme tarihi, ödeme sorunu uyarısı.
- Satın alma web'de yapılmaz.

### 2.4 Google Play yayını

- **Google Play Console** bireysel geliştirici hesabı (tek seferlik ücret) ve ödeme profili. Abonelik geliri buraya gelir (bkz. vergi notu).
- **Mağaza sayfası (Türkçe ve İngilizce, Milestone 03 tasarımıyla):**
  - Uygulama adı, kısa ve uzun açıklama
  - Ekran görüntüleri, öne çıkan görsel ve simge
  - Kategori: İş / Verimlilik
  - **Fotoğraf lisans kontrolü:** uygulamadaki her fotoğrafın kaynağı `docs/BRAND.md`'de belgelenmiş olmalı. Belgesi olmayan görsel yayına giremez.
- **Zorunlu formlar:**
  - Veri güvenliği formu (hangi veriler toplanıyor)
  - İçerik derecelendirmesi
  - Hedef kitle: 18+
  - Reklam yok
  - Hesap silme web adresi
  - Gizlilik politikası adresi
- **Kapalı test (yeni bireysel hesaplar için zorunlu):** Google, yeni bireysel geliştirici hesaplarından mağazaya çıkmadan önce **en az 12 test kullanıcısıyla, en az 14 gün kesintisiz kapalı test** istiyor. Test kullanıcılarının bulunması gerekir (bkz. Karar 4). Kural Google tarafından değiştirilebilir, başvuru sırasında güncel hali kontrol edilir.
- Kapalı testte uygulama içi satın alma **lisans test kullanıcılarıyla** (gerçek para çekilmeden) denenir.

### 2.5 Canlı ortam hazırlığı

- **Ayrı canlı Supabase projesi** (bkz. Karar 3). Migration'lar, Auth ayarları, SMTP, CAPTCHA, e-posta şablonları ve Vault anahtarı canlı projeye aynen kurulur. Kurulum adımları belgelenir ve mümkün olduğunca komutla yapılır.
- **Hata takibi:** Web ve mobil hataların görülebilmesi için hafif bir hata izleme servisi (ör. Sentry ücretsiz katmanı).
- **Yedekleme:** Canlı veritabanının günlük yedeği. Ücretsiz Supabase planında otomatik yedek yoktur.

---

## 3. Kapsam dışı

- App Store (iOS) yayını. Apple geliştirici hesabı yıllık ücretlidir; sonraki milestone.
- Web'den satın alma (şirket kurulursa ileride).
- Numune, laboratuvar, agrega, saha kontrol, DÖF ve raporlama modülleri (EBİS ekranı uygulamadan kaldırıldı).
- Kupon, kampanya ve ücretsiz deneme dışındaki promosyonlar.

---

## 4. Güvenlik kuralları

- RevenueCat webhook'u gizli bir başlıkla doğrulanır. Doğrulanmayan istekler reddedilir ve kaydedilir.
- Abonelik durumunu yalnızca sunucu (webhook) değiştirir. İstemciler `company_subscriptions` tablosuna yazamaz (M02'den beri böyle).
- Mobil uygulama abonelik kararını kendisi vermez. Her zaman veritabanındaki duruma bakar. Satın alma ekranı yalnızca kolaylık içindir.
- RevenueCat'in herkese açık SDK anahtarı mobilde bulunur. Gizli anahtarlar (webhook sırrı, RevenueCat sunucu anahtarı) yalnızca Edge Function ortamında tutulur.
- İmza anahtarları ve mağaza hesap bilgileri depoya girmez.

---

## 5. Testler

1. **Veritabanı (PGlite):** `apply_billing_event()` için her olay türü:
   - İlk satın alma
   - Yenileme
   - Plan büyütme ve küçültme
   - Ödeme sorunu ve ek süre
   - İptal
   - Süre bitimi
   - İade
   - Aynı olayın iki kez gelmesi
   - Başka şirkete bağlama girişimi
2. **Edge Function:** Yetki başlığı yok veya yanlışsa reddediliyor; geçerli olay doğru şirketi güncelliyor.
3. **Gerçek ortam (kapalı test):** Lisans test kullanıcısıyla Google Play sandbox'ta:
   - Satın alma
   - Yenileme (test aboneliklerinde dakikalar içinde yenilenir)
   - İptal
   - Plan değiştirme
   - Geri yükleme
4. **Web:** Canlı adreste kayıt, davet, şifre sıfırlama ve hesap silme akışları.

---

## 6. Tamamlanma kriterleri

| # | Kriter |
| --- | --- |
| 1 | Web paneli `https://betoniq.app` adresinde çalışıyor |
| 2 | E-posta bağlantıları (kayıt, davet, şifre) telefonda da açılıyor |
| 3 | Gerçek Android sürümü EAS ile derleniyor ve telefonda çalışıyor |
| 4 | Yönetici uygulama içinden abonelik alabiliyor (sandbox); şirket salt okunur moddan çıkıyor |
| 5 | Yenileme, iptal, ödeme sorunu ve süre bitimi otomatik işleniyor |
| 6 | Plan değişikliği tesis sınırına yansıyor |
| 7 | Uygulama Google Play kapalı testinde; mağaza sayfası ve zorunlu formlar tamam |
| 8 | Canlı Supabase projesi kurulu ve yedekleniyor |
| 9 | Yeni testler yazıldı ve geçiyor; mevcut testler bozulmadı |
| 10 | Dokümantasyon güncel (yayın, abonelik, olay işleme, işletim) |

---

## 7. Maliyetler (yaklaşık, güncel fiyatlar kontrol edilmeli)

| Kalem | Ücret | Not |
| --- | --- | --- |
| Google Play Console | ~25 $ bir kez | Bireysel hesap |
| RevenueCat | Ücretsiz | Aylık gelir eşiğine kadar |
| Expo / EAS Build | Ücretsiz katman | Sıra bekleme olabilir |
| Web barındırma | 0–20 $/ay | Karar 1'e bağlı |
| Canlı Supabase (Pro) | ~25 $/ay | Yedekleme ve canlı kullanım için önerilir (Karar 3) |
| Mağaza komisyonu | Genellikle %15 | Abonelik gelirinden |

---

## 8. Karar bekleyenler

1. **Web barındırma.** Seçenekler:
   - (a) **Vercel**: Next.js'in kendi platformu, en sorunsuz kurulum. Ücretsiz planı ticari kullanıma izin vermiyor; testte ücretsiz, satışa başlamadan önce Pro (~20 $/ay).
   - (b) **Cloudflare**: Hesabınız var, ücretsiz katmanı geniş. Next.js 16'nın bazı özellikleriyle uyum için ek iş ve risk var.

   Öneri: **(a) Vercel**. Kapalı test boyunca ücretsiz, gerçek satıştan önce Pro.
2. **Fiyatlar.** Her plan için aylık ve yıllık fiyat (TL). Rakip ürünler ve hedef müşteri büyüklüğüne göre siz belirlersiniz; mağaza komisyonu fiyattan düşülür.
3. **Canlı Supabase projesi.** Kapalı testten önce ayrı bir canlı proje açılsın mı, yoksa test projesi devam edip ilk gerçek müşteriden önce mi taşınsın?

   Öneri: Kapalı testi mevcut test projesiyle yapalım, **üretime (production) açılmadan hemen önce** canlı projeyi Pro planla kuralım.
4. **Kapalı test kullanıcıları.** 14 gün boyunca uygulamayı yüklü tutacak en az 12 kişi gerekiyor: arkadaş, aile, potansiyel müşteri olabilir. Bu listeyi oluşturabilir misiniz?
5. **Uygulama adı ve görseller.** Mağazada görünen ad "BetonIQ" mu, yoksa "BetonIQ - Beton Kalite Kontrol" gibi açıklayıcı bir ad mı? Simge için mevcut "B" logosu mu kullanılsın, yoksa bir tasarım mı yaptırılacak?

---

## 9. Riskler

- **Google Play onay süreleri:** Hesap kimlik doğrulaması, kapalı test (14 gün) ve uygulama incelemesi takvimi uzatabilir. Yazılım tarafı hazır olsa da mağazaya çıkış bu sürelere bağlıdır.
- **Abonelik politikaları:** Google'ın abonelik, ücretsiz deneme ve iptal bilgilendirme kurallarına uyulmalı (fiyat, yenileme ve iptal yolu açıkça gösterilmeli).
- **Vergi:** Gelir 20/B kapsamında olacaksa banka hesabı ve bildirim, ilk ödemeden önce bir mali müşavirle netleştirilmelidir.
- **İmza anahtarı:** Kaybolursa uygulama güncellenemez. EAS'te saklanır ve ayrıca yedeklenir.
- **Next.js 16 barındırma uyumu:** Cache Components ve Partial Prerender özellikleri her platformda aynı çalışmayabilir; Vercel'de risk en düşük.
