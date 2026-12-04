# BetonIQ — Teknik denetim raporu

**Tarih:** 2026-12-04 · **Kapsam:** web paneli, mobil uygulama, veritabanı ve Edge Function'lar · **Yöntem:** testlerin çalıştırılması, bağımlılık ve gizli bilgi taraması, veritabanı güvenliğinin şemadan sorgulanması, kod okuma

> Bu rapor bir **iç denetimdir**. Bağımsız bir sızma testi veya yük testi değildir (bkz. bölüm 7).

---

## 1. Özet

| Alan | Durum |
| --- | --- |
| Veritabanı güvenliği | **Güçlü.** 33 tablonun hepsinde satır düzeyi güvenlik (RLS) açık, anonim kullanıcının hiçbir yetkisi yok |
| Gizli bilgi yönetimi | **Temiz.** Depoda anahtar yok, `service_role` yalnızca sunucuda |
| Hesaplar ve kurallar | **Güçlü.** Standarda dayalı hesaplar sahibin nüshasındaki örneklerle doğrulandı |
| Otomatik testler | **165 test geçiyor**, tip kontrolü ve lint 0 hata. Ama arayüz ve sunucu işlemleri testsiz |
| Büyük veride davranış | **Zayıf.** Bazı listeler sessizce kesiliyor (madde Y1) |
| Yayına hazırlık | **Henüz değil.** Canlı ortam, yedekleme, izleme, CI ve ödeme yok |

**Genel yargı:** Temel (veri modeli, güvenlik, hesap doğruluğu) sağlam. Yayına çıkmadan önce kapatılması gereken boşluklar **güvenlikte değil, işletmede ve ölçekte**.

---

## 2. Doğrulanan güçlü yönler

### Veritabanı (test veritabanında şemadan sorgulandı)
- **33 tablo, 33'ünde RLS açık**, hepsinde en az bir politika var.
- **Anonim (`anon`) rolünün tablo veya fonksiyon yetkisi yok.**
- `SECURITY DEFINER` olan **tüm fonksiyonlarda `search_path` sabit** (yetki yükseltme yolu kapalı).
- Silme yetkisi yalnızca **2 tabloda** (üyelikler); kritik kayıtlarda silme tetikleyiciyle engelli (soft delete).
- Denetim kaydı (`audit_logs`), deney sonucu geçmişi ve numune olayları **değiştirilemez / silinemez**.
- **Kesinleşen deney sonucu kilitli:** değiştirmek için gerekçe şart, eski hali saklanıyor.
- Şirketler arası izolasyon, rol yetkileri, salt okunur mod ve plan sınırları 108 veritabanı testiyle doğrulanıyor.

### Gizli bilgi ve erişim
- Depoda gizli anahtar, token veya şifre **bulunmadı** (kalıp taraması). `.env` dosyaları git dışında.
- `service_role` **yalnızca Edge Function'larda**; istemci başlatılırken gizli anahtar görülürse uygulama başlamıyor ve bunun testi var.
- Edge Function'lar gelen kullanıcı belirtecini `getUser` ile Supabase Auth'a doğrulatıyor.
- Lisanslı standart PDF'leri depoda **takip edilmiyor** (0 dosya) ve `.gitignore`'da.
- Web güvenlik başlıkları: HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Parola en az 10 karakter, harf + rakam; e-posta onayı açık; girişte Cloudflare Turnstile.

### Kod ve testler
- **165 test geçiyor:** 40 hesap, 108 veritabanı, 17 doğrulama ve çeviri. Tip kontrolü 0 hata, lint 0 uyarı.
- Hesap kuralları (TS EN 12390-3, TS 13515 Ek B1 vb.) **sahibin kendi nüshasındaki örnek tablolarla** (ör. C20/25 geçersiz, C35/45 geçerli) doğrulandı.
- Kod hijyeni: yaklaşık 26 bin satır TypeScript, 4,5 bin satır SQL; **1** `any`, **0** `console.log`, **1** TODO.
- Türkçe/İngilizce çeviri anahtarlarının eşitliğini kontrol eden otomatik test var.

---

## 3. Bulgular

### YÜKSEK: yayından önce kapatılmalı

**Y1. Büyük veride listeler sessizce kesiliyor.** *(kod okunarak doğrulandı, canlı veriyle denenmedi)*
Sunucu sorgularında sabit üst sınırlar var: bekleyen küpler **1000**, uygunluk ve dayanım sayfaları **1000 numune**, mobil ana ekran **1000**, mobil Kırım **500**, irsaliye listesi **500**. Kesme sorgudan sonra uygulandığı için kullanıcı **uyarı almıyor, eksik veri doğru gibi görünüyor.**
*Örnek hesap:* günde 20 numune alan ve 28 günlük kür bekleyen bir tesiste bekleyen küp sayısı yaklaşık 2000'i aşar. Bu durumda Bugün paneli ve Kırım takvimi vadesi gelen bazı küpleri göstermez.
**Öneri:** filtreyi (vadesi gelenler, son N gün) veritabanında yapmak, sayfalama eklemek, sınıra yaklaşınca uyarı göstermek.

> **DÜZELTİLDİ (2026-12-04).** Vadesi gelen küpler artık veritabanı fonksiyonu `due_sample_groups` ile hesaplanıyor (Bugün paneli, Kırım takvimi, Numuneler sayıları, mobil ana ekran ve mobil Kırım). Uygunluk, dayanım ve rapor sayfaları 500'erlik sayfalarla en fazla 10.000 numune okuyor; sınır aşılırsa sayfada uyarı çıkıyor. Numune sayıları tam sayım sorgusuyla alınıyor. 800 gruplu test (eski 1000 satır sınırının ötesi) geçti. **Kalan:** irsaliye listesi (500), DÖF listesi (300), rapor sayfasındaki agrega (500) ve DÖF sayımı hâlâ üst sınırlı; ayrı iş olarak ele alınacak.
> *Not: Migration 2000 buluta henüz yüklenmedi; yüklenene kadar yeni ekranlar fonksiyonu bulamaz.*

**Y2. Canlı ortam ve yedekleme yok.**
Web yalnızca yerel bilgisayarda çalışıyor, mobil Expo Go ile açılıyor. Ayrı canlı Supabase projesi ve ücretli plan (yedekleme) `OPERATIONS.md` yapılacaklar listesinde duruyor, yapılmadı. Şu an tek bulut veritabanı hem deneme hem gerçek veri taşıyor; **yedek garantisi yok**.

**Y3. Sürekli entegrasyon (CI) yok.**
`.github/workflows` yok. Testler elle çalıştırılıyor; bozuk bir değişiklik kimse fark etmeden birleşebilir.

**Y4. Abonelik ödemesi yok.**
Deneme (7 gün) bitince ödeme alma yolu yok ("Abone ol (yakında)"). Mağaza faturalaması (RevenueCat) yol haritasında M09'da.

**Y5. Standart değerlerin bir kısmı sahibin onayını bekliyor.**
`docs/STANDARDS.md` içinde **32 satır ⚠️ işaretli**. Özellikle şunlar elimizdeki nüshalarda olmayan veya yorum gerektiren kısımlar: kıvam sınıfı aralıkları (TS EN 206), karakteristik dayanımın seçimi (küp / silindir), "aynı hacim" gruplaması (aynı gün + şantiye + sınıf). Uygunluk kararı ticari sonuç doğurur; onaylanmadan "kesin" diye sunulmamalı.

### ORTA

**O1. Zaman dilimi Türkiye'ye sabit.** 22 yerde `+03:00` / `Europe/Istanbul` kodlanmış; şirket ayarlarındaki `timezone` alanı kullanılmıyor. "Global" hedefiyle çelişir (Almanya, Birleşik Krallık vb. yanlış tarih/saat görür).

**O2. Hata sayfası ve izleme yok.** `error.tsx` / `global-error.tsx` yok, Sentry benzeri bir izleme yok. Canlıda bir hata olursa ekip haberdar olmaz, kullanıcı varsayılan hata sayfasını görür.

**O3. İçerik Güvenlik Politikası (CSP) yok.** Diğer 5 güvenlik başlığı var. CSP, olası bir betik enjeksiyonunun etkisini sınırlar.

**O4. Bağımlılık uyarıları (`npm audit`, üretim): 4 uyarı.**
- **1 kritik: `cross-spawn`** (Windows'ta komut enjeksiyonu). Geliştirme araçlarında, kullanıcıya giden pakette değil. **Düzeltmesi var** (`npm audit fix`), düşük riskli.
- 3 orta: `minimatch` ve `expo` zinciri. Önerilen "düzeltme" Expo'yu eski sürüme (52) düşürmek; **yapılmamalı.** Expo güncellemesiyle kapanır.

**O5. Otomatik test kapsamı dengesiz.** Veritabanı, hesaplar ve doğrulama iyi korunuyor. **Sunucu işlemleri (server actions), web ve mobil arayüz, uçtan uca akış testsiz.** Bu oturumda bulduğumuz iki gerçek hata (saat doğrulama kuralının bozuk olması, şantiye eşleştirmesindeki boşluk kuralı) ancak elle kullanımda fark edildi.

**O6. Sabah e-postası gerçek gönderimle doğrulanmadı.** İçerik ve alıcı mantığı testli; gönderim Resend anahtarına (Vault) ve zamanlanmış göreve bağlı, ilk gerçek çalışma 07:00'de olacak.

**O7. Dört tabloda `company_id` dizini yok:** `membership_plants`, `notifications`, `sample_events`, `test_result_revisions`. Bugün sorun değil; veri büyüdükçe bu tablolardaki sorgular yavaşlar. **DÜZELTİLDİ (migration 2000 içinde, henüz yüklenmedi).**

### DÜŞÜK

- **D1.** `profiles` tablosunda denetim tetikleyicisi yok (profil değişiklikleri izlenmiyor).
- **D2.** Yasal metinler (gizlilik, kullanım koşulları, KVKK) **avukat incelemesi bekliyor** (`legal.ts` içinde TODO).
- **D3.** Mobilde gerçek akış (numune kaydı, kırım girişi) telefonda henüz uçtan uca denenmedi; çevrimdışı çalışma yok (şantiyede internet zayıfsa kayıt kaybolabilir).
- **D4.** Küp durumu `ready` hiç atanmıyor (kullanılmayan değer).
- **D5.** Mobilde Profil'de sabah e-postasını kapatma seçeneği yok (yalnızca web'de).

---

## 4. Yetki ve veri güvenliği değerlendirmesi

| Kontrol | Sonuç |
| --- | --- |
| Bir şirket başka şirketin verisini görebilir mi? | Hayır (RLS + 108 test) |
| Giriş yapmamış biri veri okuyabilir mi? | Hayır (`anon` yetkisi yok) |
| Rol yetkisi olmadan işlem yapılabilir mi? | Hayır (kontrol hem sunucuda hem veritabanında) |
| Abonelik bitince yazılabilir mi? | Hayır (salt okunur mod veritabanında) |
| Kesinleşen sonuç sessizce değiştirilebilir mi? | Hayır (gerekçe zorunlu, eski hali saklanır) |
| Denetim kaydı değiştirilebilir mi? | Hayır (salt ekleme) |
| İstemcide gizli anahtar olabilir mi? | Hayır (başlatma sırasında reddedilir) |

**Not:** Şantiye personeli (`samples.write`) numune girerken müşteri ve şantiye kaydı da açabiliyor. Bu bilinçli bir karar (irsaliye numuneden oluşur); kötü niyetli bir çalışan çok sayıda sahte müşteri açabilir. Denetim kaydı bunu izler, sınır yok.

---

## 5. Ölçek ve performans

- **Sorgular:** Çoğu sayfa her açılışta ilgili tabloları sınır koyarak çekiyor, sunucu tarafında birleştiriyor. Birkaç yüz numunede sorun yok; binlerde Y1 ve O7 devreye girer.
- **Dayanım ve uygunluk sayfaları** son 365 günün numunelerini bellekte hesaplıyor. Büyük tesislerde bu hesap veritabanına (görünüm / özet tablo) taşınmalı.
- **Panel:** Tek istekte 6'ya kadar liste çekiyor. Önbellek yok. Kullanıcı sayısı arttığında özetin ayrı bir özet tablosundan okunması gerekir.
- **Yük testi yapılmadı.**

---

## 6. Önerilen düzeltme sırası

1. **Y1:** Listelerin kesilmesini giderme (filtre veritabanında, sayfalama, uyarı). *En kritik teknik borç.*
2. **Y3:** CI (her değişiklikte testler, tip kontrolü, lint).
3. **Y2:** Ayrı canlı Supabase projesi, ücretli plan, yedekleme, canlı web yayını.
4. **O2 + O3:** Hata sayfaları, izleme (Sentry vb.), CSP.
5. **O4:** `cross-spawn` düzeltmesi (`npm audit fix`); Expo güncellemesini ayrı planla.
6. **Y5:** Standart değerlerin sahip tarafından onaylanması (⚠️ listesi).
7. **O1:** Şirket saat dilimine göre tarih/saat.
8. **O5:** Arayüz ve uçtan uca testler (örn. Playwright) ve mobil için temel testler.
9. **Y4:** Mağaza abonelik entegrasyonu.
10. **D2:** Hukuki inceleme.

---

## 7. Sınırlar: bu denetimin kapsamadıkları

- **Bulut veritabanını doğrudan denetlemedim.** Şema ve güvenlik kuralları aynı migration'larla kurulan test veritabanında sorgulandı. Supabase panelindeki ayarlar (captcha, SMTP, e-posta şablonları, Vault anahtarı, zamanlanmış görev) ayrıca elle kontrol edilmeli.
- **Sızma testi, yük testi ve erişilebilirlik (ekran okuyucu) denetimi yapılmadı.**
- **Mağaza derlemesi** (Android/iOS), uygulama imzalama ve mağaza gereklilikleri kapsam dışı.
- **Uygulama kodunun tamamı satır satır incelenmedi;** hedefli tarama yapıldı (yetki kontrolleri, sorgu sınırları, gizli bilgi, başlıklar).
- Hesapların doğruluğu **sahibin nüshalarına dayanıyor**; TS EN 206, 933-1, 933-9 gibi elimizde olmayan standartlar doğrulanamadı.
