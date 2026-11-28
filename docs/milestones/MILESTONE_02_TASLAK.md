# BetonIQ — Milestone 02 (TASLAK, sürüm 2)

## Self-servis kayıt, deneme süresi ve ekip yönetimi

> **Durum:** Taslak. Onaylanmadan uygulamaya geçilmez. "Karar bekleyenler" bölümündeki sorular yanıtlandıktan sonra kesinleşir.
>
> **Sürüm 2 notu:** İlk taslaktaki "platform yöneticisi paneli" çıkarıldı. BetonIQ, sahibinin elle müdahalesi olmadan çalışan self-servis bir SaaS olarak tasarlanıyor.
>
> **Sürüm 2.1 notu (2026-11-28):** Şirket ve vergi numarası olmadığı için ödeme **Google Play ve App Store uygulama içi abonelikle** alınacak. Mağaza komisyonu kabul edildi. Web'de satış yapılmayacak.

---

## 1. İş modeli (bu milestone'un dayandığı varsayımlar)

1. Bir firma BetonIQ'yu mağazada veya web'de bulur ve **kendisi kayıt olur.**
2. Şirketini kendisi oluşturur ve **ücretsiz deneme süresi** başlar.
3. Personelini kendisi davet eder, tesislerini kendisi ekler.
4. Şirket yöneticisi aboneliği **mobil uygulamadan, Google Play veya App Store üzerinden** satın alır. Abonelik satın alan kişiye değil **şirkete** bağlanır; şirketin tüm personeli web ve mobilde kullanır.
5. Abonelik biterse sistem otomatik olarak **salt okunur** moda geçer. Veri silinmez, rehin tutulmaz.
6. BetonIQ sahibinin günlük bir yönetim işi yoktur. Olağan dışı durumlar için yalnızca teknik bir işletim rehberi bulunur.

**Bölünme:**
- **Milestone 02** kayıt, deneme süresi, abonelik durumu altyapısı, ekip ve tesis yönetimi, e-posta, hesap silme ve yasal sayfaları kapsar.
- **Milestone 03** mağaza içi abonelik entegrasyonunu ve ilk mağaza yayınını kapsar. Uygulama içi satın alma Expo Go'da çalışmadığı için gerçek bir Android build gerektirir.

---

## 2. Kapsam

### 2.1 Self-servis kayıt

- **Açık kayıt** açılır (`enable_signup: true`). E-posta doğrulaması zorunludur.
- **Bot koruması:** Kayıt ve şifre sıfırlama formlarına CAPTCHA eklenir (öneri: Cloudflare Turnstile, ücretsiz). Supabase Auth bunu destekler.
- **Kayıt ekranları:** Web'de `/kayit` ve mobilde "Hesap oluştur".
- Mevcut şifre kuralı aynen kalır: en az 10 karakter, harf ve rakam.

### 2.2 Şirket kurulum sihirbazı

Kayıt olup ilk kez giriş yapan ve hiçbir şirkete üye olmayan kullanıcıyı sihirbaz karşılar:

1. Şirket adı ve türü (hazır beton tesisi / bağımsız laboratuvar).
2. İlk tesis: ad ve kod.
3. İsteğe bağlı: vergi numarası, şehir, logo.
4. **Deneme süresi başlar.** Kullanıcı şirketin yöneticisi olur.

**Kurallar:**
- Bir kullanıcı, aktif aboneliği olmadan en fazla **1 deneme şirketi** açabilir. Amaç sonsuz deneme açılmasını engellemek. Bu kural veritabanında uygulanır.
- Davetle gelen kullanıcı sihirbazı görmez; doğrudan davet edildiği şirkete girer.

### 2.3 Abonelik durumu (ödeme M03'te)

**Veritabanı**

`company_subscriptions` tablosu (her şirket için 1 satır, şirketle birlikte otomatik oluşur):

| Alan | Açıklama |
| --- | --- |
| `plan` | Örneğin `trial`, `standard`, `pro` |
| `status` | `trialing` / `active` / `past_due` / `canceled` / `expired` |
| `trial_ends_at` | Deneme bitişi |
| `current_period_end` | Ödenmiş dönemin sonu (M03) |
| `grace_ends_at` | Ödeme gecikmesinde ek süre sonu |
| `limits` | Plan sınırları (kullanıcı ve tesis sayısı), jsonb |

- İstemcilerin bu tabloya **yazma yetkisi yoktur.** Yalnızca okuyabilirler. Değişiklikleri M03'te mağaza abonelik bildirimleri (sunucu tarafı webhook) yapar.
- Değişiklik geçmişi audit log'a yazılır.

**Erişim kuralı (RLS ile, veritabanında):**
- **Okuma:** Abonelik durumundan bağımsızdır. Süresi bitmiş firma da kendi verisini her zaman görebilir.
- **Yazma** (yeni numune, sonuç vb.): Yalnızca `trialing`, `active` veya ek süre içindeki `past_due` durumunda mümkündür.
- Bunun için yeni bir yardımcı fonksiyon eklenir: `private.writable_company_ids()`. M01'deki tüm yazma politikaları bu fonksiyonu da şart koşacak şekilde güncellenir.
- Deneme süresi ve plan sınırları (kullanıcı ve tesis sayısı) tetikleyicilerle uygulanır.

**Mobil — Abonelik ekranı** (yalnızca şirket yöneticisi görür):
- Mevcut plan, durum ve kalan deneme günü.
- "Abone ol" düğmesi M03'e kadar pasif kalır, yanında "yakında" notu bulunur. Satın alma M03'te bu ekrandan yapılacak.
- Yönetici olmayan personele tarafsız bir mesaj gösterilir: "Aboneliğinizin süresi doldu. Verilerinizi görüntüleyebilirsiniz; yeni kayıt için şirket yöneticinizle iletişime geçin."

**Web — Abonelik sayfası** (yalnızca şirket yöneticisi görür):
- Plan, durum ve kalan gün bilgisi.
- Web'de satış yapılmaz. Sayfada "Aboneliğinizi BetonIQ mobil uygulamasından yönetebilirsiniz" notu bulunur. Mağaza satın alımı, mağaza dışında da kullanılabilir.

### 2.4 Personel daveti

1. Yönetici, **Ekip → Davet et** ekranında e-posta, rol ve isteğe bağlı tesis kısıtını girer.
2. Web sunucusu, kullanıcının oturum token'ıyla `invite-member` Edge Function'ını çağırır.
3. Fonksiyon:
   - Çağıranın `members.manage` yetkisini **veritabanından** kontrol eder. Bu kontrol kullanıcının kendi istemcisiyle yapılır, RLS'e tabidir.
   - Rol kuralını uygular: yalnızca `company_admin` başka bir `company_admin` atayabilir.
   - Plan kullanıcı sınırını kontrol eder.
   - E-posta Auth'ta yoksa `auth.admin.inviteUserByEmail` çağırır. **`service_role` yalnızca bu adımda ve yalnızca Edge Function ortamında kullanılır.**
   - Üyeliği `status = 'invited'` ile kullanıcının kendi istemcisiyle ekler. RLS ve audit log normal çalışır.
4. Yeni kullanıcı e-postadaki bağlantıdan web'de şifresini belirler.
5. Başka bir şirkette zaten hesabı olan kullanıcı, giriş yaptığında bekleyen daveti görür ve **Kabul et** der (web ve mobil). Kabul işlemini `accept_invitation()` RPC'si yapar ve yalnızca davetin sahibi için çalışır.

**Davet kuralları:**
- Davet 7 gün geçerlidir. Yönetici yeniden gönderebilir veya iptal edebilir.
- Şirket başına günlük davet sınırı uygulanır.
- `customer_viewer` daveti bu milestone'da yoktur (müşteri portalı sonraki milestone'larda).

### 2.5 Ekip yönetimi (web)

- **Ekip listesi:** ad, e-posta, rol, durum, tesis kısıtı, son giriş.
- **Rol ve erişim işlemleri:**
  - Rol değiştirme.
  - Devre dışı bırakma ve yeniden etkinleştirme (gerekçe zorunlu).
  - Tesis kısıtı düzenleme.
- **Korumalar:**
  - Şirketteki son aktif yönetici düşürülemez (M01 kuralı).
  - Kullanıcı kendi rolünü yükseltemez ve kendini devre dışı bırakamaz.

### 2.6 Tesis yönetimi (web)

- Tesis ekleme ve düzenleme. Plan tesis sınırı uygulanır.
- **Arşivleme:** `is_active = false`. Arşivlenen tesis yeni kayıtlarda seçilemez, geçmiş kayıtlarda görünmeye devam eder.
- Tesis kodu oluşturulduktan sonra değiştirilemez. Şirketin son aktif tesisi arşivlenemez.

### 2.7 E-posta altyapısı

- Supabase Auth'a özel SMTP bağlanır (öneri: Resend). Anahtar ortam değişkeninde tutulur, depoya girmez.
- Türkçe e-posta şablonları:
  - Kayıt doğrulama
  - Davet
  - Şifre sıfırlama (M01'de hazırlandı)
  - E-posta değişikliği
- Deneme bitiş hatırlatmaları (7, 3 ve 1 gün kala) zamanlanmış bir Edge Function ile gönderilir.

### 2.8 Hesap silme ve şirket kapatma

Google Play ve App Store, uygulama içinden hesap silme seçeneği zorunlu tutuyor. Kalite kayıtlarının ise saklanması gerekiyor. Çözüm şöyle:

**Hesabımı sil** (web ve mobil, Profil ekranında):
- Kişisel veriler anonimleştirilir: ad "Silinmiş kullanıcı" olur, telefon, unvan ve e-posta silinir.
- Tüm üyelikler devre dışı bırakılır. Auth kaydı silinir veya anonimleştirilir.
- Geçmiş kayıtlarda kullanıcı "Silinmiş kullanıcı" olarak görünür. Kalite kayıtları bozulmaz.
- Şirketin **son yöneticisi** hesabını silemez. Önce yöneticiliği devretmeli veya şirketi kapatmalıdır.

**Şirketi kapat** (yalnızca yönetici):
- Şirket arşivlenir ve abonelik iptal edilir.
- Veriler yasal saklama süresi boyunca korunur, sonra kalıcı silme politikası uygulanır. Süre bir hukukçuyla netleştirilecek; uygulaması sonraki milestone'da.

**Veri dışa aktarma:** Yönetici, şirket verisini (şimdilik şirket bilgileri, ekip ve tesisler) CSV olarak indirebilir. İş modülleri geldikçe dışa aktarma genişletilir.

### 2.9 Yasal sayfalar

Web panelinde herkese açık sayfalar. Mağaza başvurusu için gizlilik politikası adresi zorunlu.

- `/gizlilik`: Gizlilik politikası
- `/kullanim-kosullari`: Kullanım koşulları / hizmet sözleşmesi
- `/kvkk`: KVKK aydınlatma metni
- Kayıt formunda koşulların kabulü kutucuğu. Kabul tarihi ve metin sürümü kaydedilir.

Metinlerin taslaklarını geliştirici hazırlar. **Yayından önce bir hukukçunun incelemesi gerekir**; sayfalarda bu inceleme yapılana kadar "taslak" notu görünür.

### 2.10 Küçük eklemeler

- **Logo yükleme** (kurulum sihirbazında ve şirket ayarlarında):
  - Özel `company-assets` bucket'ına PNG, JPEG veya WebP, en fazla 2 MB. SVG kabul edilmez.
  - Web ve mobilde gösterilir.

---

## 3. Kapsam dışı

- **Mağaza içi abonelik satın alma**, plan yükseltme ve iptal (M03).
- Tanıtım sitesi (landing page) ve pazarlama sayfaları.
- `customer_viewer` daveti ve müşteri portalı.
- Numaralandırma ayarları ekranı (numune modülüyle birlikte gelecek).
- Numune, laboratuvar, agrega, saha kontrol, DÖF, raporlama ve EBİS ekranları.
- Native Android build ve mağaza yayını (M03'te, satın alma ile birlikte).

---

## 4. Güvenlik kuralları

- `service_role` yalnızca Edge Function ortamında bulunur. Web, mobil ve depo asla görmez.
- Abonelik, deneme ve plan sınırları **veritabanında** uygulanır. İstemci bunları atlatamaz.
- İstemcilerin `company_subscriptions` tablosuna yazma yetkisi yoktur.
- Kayıt ve şifre sıfırlama CAPTCHA ile korunur. Davet ve şirket açma işlemlerine sınır konur.
- Yeni tablolar migration içinde **açık GRANT** ile yetkilendirilir.
- Abonelik, davet, rol, tesis ve hesap silme işlemleri audit log'a yazılır.
- Satın alma yalnızca mağaza üzerinden yapılır. Uygulama ve web panelinde harici ödeme bağlantısı yoktur.

---

## 5. Testler

PGlite test paketi genişletilir:

1. **Kayıt ve şirket**
   - Yeni kullanıcı şirket açınca deneme başlar ve yönetici olur.
   - Aktif aboneliği olmayan kullanıcı ikinci bir deneme şirketi açamaz.
2. **Abonelik erişimi**
   - Süresi bitmiş şirkette okuma çalışır, yazma reddedilir.
   - Ek süre içindeki `past_due` şirkette yazma çalışır.
   - İstemci `company_subscriptions` tablosunu değiştiremez.
   - Plan kullanıcı ve tesis sınırları aşılamaz.
3. **Davet**
   - Yetkisiz kullanıcı davet ekleyemez.
   - Kalite müdürü yönetici atayamaz.
   - Davetli üyelik, kabul edilmeden erişim vermez.
   - Yalnızca davetin sahibi kabul edebilir; süresi geçmiş davet kabul edilemez.
4. **Ekip ve tesis**
   - Kullanıcı kendi rolünü yükseltemez ve kendini devre dışı bırakamaz.
   - Son yönetici korunur.
   - Tesis kodu değiştirilemez; son aktif tesis arşivlenemez.
5. **Hesap silme**
   - Kişisel veriler anonimleşir; geçmiş kayıtlar bozulmaz.
   - Son yönetici hesabını silemez.
6. **Edge Function'lar**
   - Yetki ve rol kuralları için birim testleri.
   - Bulut test projesinde uçtan uca deneme.

**Doğrulama:** `npm run check` ve gerçek Supabase projesinde web ve mobil elle akış testi. Çalıştırılamayan her şey açıkça belgelenir.

---

## 6. Dokümantasyon

- `docs/SECURITY.md`: abonelik erişim modeli, Edge Function ve `service_role` sınırı, hesap silme.
- `docs/DATABASE.md`: yeni tablolar, yardımcı fonksiyonlar ve RPC'ler.
- `docs/ARCHITECTURE.md`: kayıt ve davet akışları, Edge Function katmanı.
- `docs/OPERATIONS.md` (yeni):
  - SMTP ve CAPTCHA kurulumu, Edge Function dağıtımı, gizli anahtarlar.
  - Olağan dışı durumlarda yapılacaklar (örneğin bir firmanın deneme süresini uzatmak).
- `docs/DEVELOPMENT_ROADMAP.md`: M02 kriterleri ve M03 ön koşulları.

---

## 7. Tamamlanma kriterleri

| # | Kriter |
| --- | --- |
| 1 | Yeni bir kullanıcı web veya mobilde kayıt olup e-postasını doğrulayabiliyor |
| 2 | Kurulum sihirbazıyla şirket açılıyor ve deneme süresi başlıyor |
| 3 | Deneme bitince şirket salt okunur moda geçiyor (veritabanı seviyesinde) |
| 4 | Yönetici personel davet edebiliyor; davetli şifresini belirleyip giriş yapabiliyor |
| 5 | Mevcut bir kullanıcı ikinci şirketin davetini kabul edebiliyor |
| 6 | Rol, devre dışı bırakma ve tesis kısıtı panelden yönetiliyor |
| 7 | Tesis ekleme, düzenleme ve arşivleme çalışıyor |
| 8 | Hesap silme web ve mobilde çalışıyor; kalite kayıtları korunuyor |
| 9 | Gizlilik, kullanım koşulları ve KVKK sayfaları yayında (taslak notuyla) |
| 10 | Şifre sıfırlama ve diğer e-postalar gerçek alan adından gidiyor |
| 11 | Yeni testler yazıldı ve geçiyor; mevcut testler bozulmadı |
| 12 | `service_role` hiçbir istemci kodunda ve depoda yok; harici ödeme yönlendirmesi yok |
| 13 | Dokümantasyon güncel |

---

## 8. Karar bekleyenler

1. ~~Alan adı~~ → **Karar verildi (2026-11-28):** `kuzeyfibart.com` alındı. Bu, sahibinin uygulamaları için ortak bir çatı alan adı olacak:
   - Web paneli: `betoniq.kuzeyfibart.com`
   - Yasal sayfalar: `betoniq.kuzeyfibart.com/gizlilik` vb.
   - E-posta: `bildirim@kuzeyfibart.com`, gönderen adı "BetonIQ"
   - DNS kayıtları (SPF/DKIM, barındırma) M02'de yapılandırılacak.
2. **Deneme süresi.** 14 gün mü, 30 gün mü? Öneri: **14 gün.** Kalite süreçleri yavaş ilerlediği için 30 gün de makul.
3. **Fiyatlandırma modeli.** Plan sınırlarını belirler. Mağaza aboneliklerinde her plan ayrı bir ürün olarak tanımlanır. Öneri, tesis sayısına göre kademeli planlar:
   - "1 tesis"
   - "2–3 tesis"
   - "Sınırsız"

   Her plan aylık ve yıllık seçenekli olur. Hazır beton firmalarının büyüklüğünü en iyi tesis sayısı yansıtır. Fiyat rakamları M03'e kadar belirlenebilir.
4. **Süre bitince ne olsun?** Öneri: **süresiz salt okunur.** Veri her zaman görüntülenebilir ve dışa aktarılabilir. Firmanın verisini rehin tutmamak hem güven hem KVKK açısından doğru.
5. **CAPTCHA.** Cloudflare Turnstile kullanılsın mı? Öneri: evet. Cloudflare'de ücretsiz hesap açmanız gerekir.
6. ~~Ödeme altyapısı için şirket~~ → **Karar verildi:** şirket kurulmayacak; satış Google Play ve App Store uygulama içi abonelikle yapılacak. Vergi tarafı için bkz. bölüm 9.
7. **Test ve canlı ortam.** Mevcut Supabase projesi test ortamı olarak kalsın; ilk gerçek müşteriden önce ayrı bir canlı proje açılsın mı? Öneri: evet.

---

## 9. Milestone 03 önizlemesi: mağaza içi abonelik ve yayın

**Teknik**

- **Satın alma:** Google Play Billing ve App Store abonelikleri. Öneri: **RevenueCat**.
  - İki mağazayı tek bir arayüzle yönetir, satın alma doğrulamasını sunucu tarafında yapar.
  - Aylık gelir belli bir eşiğe kadar ücretsizdir.
- **Mağazadan veritabanına:** RevenueCat webhook'u → Edge Function → `company_subscriptions` güncellemesi.
  - İmza doğrulaması yapılır.
  - Gelen olaylar yalnızca eklenen bir kayıt tablosunda tutulur.
- **Aboneliğin şirkete bağlanması:** Satın alma, yöneticinin seçili şirketine bağlanır (RevenueCat app user ID = şirket kimliği). Aynı mağaza aboneliği iki şirkete bağlanamaz.
- **Uç durumlar:**
  - Aboneliği satın alan yönetici şirketten ayrılırsa abonelik dönem sonuna kadar sürer; yeni yönetici dönem sonunda kendi hesabından abone olur.
  - İade ve iptal mağaza bildirimiyle otomatik işlenir.
- **Gerçek Android build:** Uygulama içi satın alma Expo Go'da çalışmaz. EAS Build veya yerel build ile development build ve mağaza sürümü hazırlanır.
- **Mağaza listesi:** açıklamalar, ekran görüntüleri, gizlilik politikası adresi ve veri güvenliği formu.

**Hesaplar ve ücretler** (sahibin yapacakları)

- **Google Play Console** geliştirici hesabı (tek seferlik ücret) ve ödeme profili. Bireysel hesapla abonelik satışı yapılabilir.
- İleride **Apple Developer Program** (yıllık ücret). Bireysel hesapla satış yapılabilir.
- **Mağaza komisyonu:** Abonelikler ve küçük geliştirici programları için genellikle %15. Oranlar mağazaların güncel koşullarından kontrol edilmeli.

**Vergi (bilgi amaçlı, mali müşavirle teyit edilmeli)**

- Türkiye'de Gelir Vergisi Kanunu'nun **20/B maddesi**, mobil uygulama geliştiricilerinin uygulama mağazaları üzerinden elde ettiği kazanç için şirket kurmadan bir istisna öngörür.
- Bu istisnada kazancın bu amaçla açılmış ve bankaya bildirilmiş bir hesaba gelmesi gerekir; banka belirli bir oranda stopaj keser.
- İstisnanın yıllık bir tutar sınırı vardır. Sınır aşılırsa vergi mükellefiyeti gerekir.
- Mağaza ödemeleri bu hesaba yönlendirilmelidir.
- Koşullar ve sınırlar her yıl güncellendiğinden **başvurudan önce bir mali müşavirle teyit edilmelidir.**

---

## 10. Riskler

- **Mağaza kuralları:** Apple ve Google kuralları değişebilir. Mağaza başvurusundan önce abonelik, hesap silme ve veri güvenliği kuralları kontrol edilmelidir.
- **Kurumsal müşterilerde fatura:** Mağaza satışlarında müşteriye fatura yerine mağazanın makbuzu gider. Bazı firmalar gider kaydı için resmi fatura isteyebilir; bu durum satışı zorlaştırabilir. Gelir büyürse şirket kurup web satışına (taslak sürüm 2) geçmek seçenek olarak kalır; abonelik altyapısı buna uygun tasarlanır.
- **Abonelik kişiye bağlı:** Mağaza aboneliği teknik olarak satın alan kişinin Google veya Apple hesabındadır. Şirkete bağlama veritabanında yapılır; yönetici değişikliklerinde (bkz. bölüm 9) kullanıcıya açık talimat gösterilmelidir.
- **E-posta teslimi:** SPF/DKIM kayıtları doğru yapılmazsa e-postalar spam klasörüne düşebilir.
- **Edge Function geliştirme:** Docker olmadan yerelde çalıştırılamaz (`functions serve`). Dağıtım `--use-api` ile Docker'sız yapılabiliyor (doğrulandı); testler bulut test projesinde yapılacak.
- **Yasal metinler:** Geliştiricinin hazırladığı taslaklar hukuki danışmanlığın yerini tutmaz.
- **Ücretsiz plan sınırları:** Supabase ücretsiz planı test için yeterli. Canlı kullanımda (yedekleme, e-posta ve fonksiyon limitleri) ücretli plana geçmek gerekecek.
