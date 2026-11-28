# BetonIQ — Milestone 02 (TASLAK, sürüm 2)

## Self-servis kayıt, deneme süresi ve ekip yönetimi

> **Durum:** Taslak. Onaylanmadan uygulamaya geçilmez. "Karar bekleyenler" bölümündeki sorular yanıtlandıktan sonra kesinleşir.
>
> **Sürüm 2 notu:** İlk taslaktaki "platform yöneticisi paneli" çıkarıldı. BetonIQ, sahibinin elle müdahalesi olmadan çalışan self-servis bir SaaS olarak tasarlanıyor. Ödeme **web sitesinden** alınacak (karar: 2026-11-28).

---

## 1. İş modeli (bu milestone'un dayandığı varsayımlar)

1. Bir firma BetonIQ'yu mağazada veya web'de bulur ve **kendisi kayıt olur.**
2. Şirketini kendisi oluşturur ve **ücretsiz deneme süresi** başlar.
3. Personelini kendisi davet eder, tesislerini kendisi ekler.
4. Aboneliği **web panelinden** satın alır. Mobil uygulama ücretsizdir ve içinde satın alma yoktur.
5. Abonelik biterse sistem otomatik olarak **salt okunur** moda geçer. Veri silinmez, rehin tutulmaz.
6. BetonIQ sahibinin günlük bir yönetim işi yoktur. Olağan dışı durumlar için yalnızca teknik bir işletim rehberi bulunur.

**Bölünme:**
- **Milestone 02** kayıt, deneme süresi, abonelik durumu altyapısı, ekip ve tesis yönetimi, e-posta, hesap silme ve yasal sayfaları kapsar.
- **Milestone 03** ödeme entegrasyonunu (iyzico vb.) kapsar. Ödeme altyapısı için şirket kuruluşu ve üye işyeri başvurusu gerektiğinden bu iş ayrıldı. Başvuru M02 sürerken paralel yürütülebilir.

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

- İstemcilerin bu tabloya **yazma yetkisi yoktur.** Yalnızca okuyabilirler. Değişiklikleri M03'te ödeme webhook'u (sunucu tarafı) yapar.
- Değişiklik geçmişi audit log'a yazılır.

**Erişim kuralı (RLS ile, veritabanında):**
- **Okuma:** Abonelik durumundan bağımsızdır. Süresi bitmiş firma da kendi verisini her zaman görebilir.
- **Yazma** (yeni numune, sonuç vb.): Yalnızca `trialing`, `active` veya ek süre içindeki `past_due` durumunda mümkündür.
- Bunun için yeni bir yardımcı fonksiyon eklenir: `private.writable_company_ids()`. M01'deki tüm yazma politikaları bu fonksiyonu da şart koşacak şekilde güncellenir.
- Deneme süresi ve plan sınırları (kullanıcı ve tesis sayısı) tetikleyicilerle uygulanır.

**Web — Abonelik sayfası** (yalnızca şirket yöneticisi görür):
- Mevcut plan, durum ve kalan deneme günü.
- "Satın al" düğmesi M03'e kadar pasif kalır, yanında "yakında" notu bulunur.

**Mobil:** Abonelik bilgisi gösterilir ama **fiyat, satın alma düğmesi veya ödeme sitesine bağlantı bulunmaz.** Apple ve Google'ın yönlendirme kurallarına uyum için gerekli. Süre bittiğinde tarafsız bir mesaj gösterilir: "Aboneliğinizin süresi doldu. Verilerinizi görüntüleyebilirsiniz; yeni kayıt için şirket yöneticinizle iletişime geçin."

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

- **Ödeme alma**, fatura kesme, plan yükseltme ve iptal (M03).
- Tanıtım sitesi (landing page) ve pazarlama sayfaları.
- `customer_viewer` daveti ve müşteri portalı.
- Numaralandırma ayarları ekranı (numune modülüyle birlikte gelecek).
- Numune, laboratuvar, agrega, saha kontrol, DÖF, raporlama ve EBİS ekranları.
- Native Android build ve mağaza yayını (ayrı bir operasyon milestone'u önerilir).

---

## 4. Güvenlik kuralları

- `service_role` yalnızca Edge Function ortamında bulunur. Web, mobil ve depo asla görmez.
- Abonelik, deneme ve plan sınırları **veritabanında** uygulanır. İstemci bunları atlatamaz.
- İstemcilerin `company_subscriptions` tablosuna yazma yetkisi yoktur.
- Kayıt ve şifre sıfırlama CAPTCHA ile korunur. Davet ve şirket açma işlemlerine sınır konur.
- Yeni tablolar migration içinde **açık GRANT** ile yetkilendirilir.
- Abonelik, davet, rol, tesis ve hesap silme işlemleri audit log'a yazılır.
- Mobil uygulamada fiyat, satın alma veya harici ödeme bağlantısı yoktur.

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
| 12 | `service_role` hiçbir istemci kodunda ve depoda yok; mobilde ödeme yönlendirmesi yok |
| 13 | Dokümantasyon güncel |

---

## 8. Karar bekleyenler

1. **Alan adı.** BetonIQ için bir alan adınız var mı (örneğin `betoniq.com.tr` veya `betoniq.app`)? E-posta gönderimi, yasal sayfalar ve mağaza listesi için gerekli. Yoksa alınması gerekiyor; yıllık maliyeti düşük.
2. **Deneme süresi.** 14 gün mü, 30 gün mü? Öneri: **14 gün.** Kalite süreçleri yavaş ilerlediği için 30 gün de makul.
3. **Fiyatlandırma modeli.** Plan sınırlarını belirler. Seçenekler:
   - (a) Şirket başına sabit ücret
   - (b) Tesis başına ücret
   - (c) Kullanıcı sayısına göre kademeli planlar

   Öneri: **(b) tesis başına**, çünkü hazır beton firmalarının büyüklüğünü en iyi tesis sayısı yansıtır. Fiyat rakamları M03'e kadar belirlenebilir.
4. **Süre bitince ne olsun?** Öneri: **süresiz salt okunur.** Veri her zaman görüntülenebilir ve dışa aktarılabilir. Firmanın verisini rehin tutmamak hem güven hem KVKK açısından doğru.
5. **CAPTCHA.** Cloudflare Turnstile kullanılsın mı? Öneri: evet. Cloudflare'de ücretsiz hesap açmanız gerekir.
6. **Ödeme altyapısı için şirket.** iyzico gibi altyapılar üye işyeri olarak bir şirket (şahıs şirketi yeterli olabilir) ve vergi numarası ister. Bir şirketiniz var mı? Yoksa başvuru zaman aldığı için M02 sürerken başlamanız önerilir. Bu bir mali müşavir konusudur.
7. **Test ve canlı ortam.** Mevcut Supabase projesi test ortamı olarak kalsın; ilk gerçek müşteriden önce ayrı bir canlı proje açılsın mı? Öneri: evet.

---

## 9. Milestone 03 önizlemesi: ödeme

- Web panelinden abonelik satın alma (iyzico abonelik API'si veya PayTR tekrarlayan ödeme; Stripe Türkiye'deki şirketlere hizmet vermiyor).
- Ödeme sağlayıcısının webhook'ları → Edge Function → `company_subscriptions` güncellemesi. İmza doğrulaması yapılır ve olaylar yalnızca eklenen bir kayıt tablosunda tutulur.
- Plan değiştirme, iptal ve başarısız ödeme hatırlatmaları.
- E-arşiv fatura: ödeme sağlayıcısının veya bir e-fatura entegratörünün otomatik faturalandırması.
- **Ön koşullar:** şirket ve vergi numarası, onaylanmış üye işyeri hesabı, fiyat listesi.

---

## 10. Riskler

- **Mağaza kuralları:** Kurumsal hizmetlerde web üzerinden ödeme genel olarak kabul ediliyor. Ancak Apple ve Google kuralları değişebilir; mağaza başvurusundan önce güncel kurallar kontrol edilmelidir.
- **E-posta teslimi:** SPF/DKIM kayıtları doğru yapılmazsa e-postalar spam klasörüne düşebilir.
- **Edge Function geliştirme:** Docker olmadan yerelde çalıştırılamaz (`functions serve`). Dağıtım `--use-api` ile Docker'sız yapılabiliyor (doğrulandı); testler bulut test projesinde yapılacak.
- **Yasal metinler:** Geliştiricinin hazırladığı taslaklar hukuki danışmanlığın yerini tutmaz.
- **Ücretsiz plan sınırları:** Supabase ücretsiz planı test için yeterli. Canlı kullanımda (yedekleme, e-posta ve fonksiyon limitleri) ücretli plana geçmek gerekecek.
