import type { Metadata } from 'next';

import { getLocale } from '@/lib/i18n';

import { LEGAL } from '../legal';

import { PrivacyEn } from './en';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === 'en' ? 'Privacy policy' : 'Gizlilik politikası' };
}

/** Turkish text (source). */
function PrivacyTr() {
  return (
    <>
      <h1>Gizlilik Politikası</h1>
      <p>
        Bu politika, BetonIQ web paneli ve mobil uygulamasını (&quot;Hizmet&quot;) kullanırken hangi verilerin işlendiğini, neden işlendiğini
        ve haklarınızı açıklar. Hizmeti sunan: {LEGAL.controller} (&quot;biz&quot;).
      </p>

      <h2>1. Hangi verileri işliyoruz?</h2>
      <ul>
        <li><strong>Hesap bilgileri:</strong> ad soyad, e-posta adresi, şifrenizin geri döndürülemez özeti, telefon ve unvan (girerseniz).</li>
        <li><strong>Şirket bilgileri:</strong> şirket adı, vergi numarası, adres, tesisler, logo ve rapor markalama bilgileri.</li>
        <li><strong>Kalite kayıtları:</strong> şirketinizin Hizmete girdiği numune, deney, saha kontrol ve uygunsuzluk kayıtları.</li>
        <li><strong>Kullanım ve güvenlik kayıtları:</strong> giriş zamanları, IP adresi, cihaz/tarayıcı bilgisi ve yapılan değişikliklerin denetim kayıtları.</li>
        <li><strong>Abonelik bilgileri:</strong> plan ve abonelik durumu. Ödemeyi Google Play veya App Store alır; kart bilgileriniz bize ulaşmaz.</li>
      </ul>

      <h2>2. Verileri neden işliyoruz?</h2>
      <ul>
        <li>Hesabınızı oluşturmak, kimliğinizi doğrulamak ve Hizmeti sunmak,</li>
        <li>şirketinizin kayıtlarını yalnızca yetkili kişilere göstermek ve güvenliği sağlamak,</li>
        <li>davet, şifre sıfırlama ve deneme süresi hatırlatmaları gibi hizmet e-postaları göndermek,</li>
        <li>yasal yükümlülüklerimizi yerine getirmek ve uyuşmazlıklarda delil olarak kullanmak.</li>
      </ul>
      <p>Verilerinizi satmayız ve reklam amacıyla kullanmayız.</p>

      <h2>3. Kimlerle paylaşıyoruz?</h2>
      <p>Hizmeti sunabilmek için aşağıdaki hizmet sağlayıcılarla, yalnızca gerekli ölçüde paylaşırız:</p>
      <ul>
        <li><strong>Supabase</strong> - veritabanı, kimlik doğrulama ve dosya depolama ({LEGAL.hostingRegion.tr}),</li>
        <li><strong>E-posta hizmet sağlayıcısı</strong> - hizmet e-postalarının gönderimi,</li>
        <li><strong>Google / Apple</strong> - uygulama mağazası ve abonelik ödemeleri,</li>
        <li><strong>Cloudflare</strong> - kayıt formunda bot koruması.</li>
      </ul>
      <p>
        Bu sağlayıcıların bir kısmı verileri Türkiye dışında işler. Yurt dışına aktarım, 6698 sayılı Kanun&apos;un 9. maddesine uygun
        olarak yapılır.
      </p>

      <h2>4. Şirket içinde kim görür?</h2>
      <p>
        Kalite kayıtlarını yalnızca şirketinizin yöneticisinin yetkilendirdiği kullanıcılar, rollerinin izin verdiği ölçüde görür.
        Şirketler birbirinin verisini göremez.
      </p>

      <h2>5. Ne kadar saklıyoruz?</h2>
      <p>
        Hesap bilgileriniz hesabınız açık olduğu sürece saklanır. Hesabınızı sildiğinizde kişisel bilgileriniz silinir veya
        anonimleştirilir. Şirketinizin kalite kayıtları, mevzuattan doğan saklama yükümlülükleri nedeniyle hesabınız silinse de
        korunur ve &quot;Silinmiş kullanıcı&quot; adıyla gösterilir.
      </p>

      <h2>6. Haklarınız ve hesap silme</h2>
      <p>
        Verilerinize erişme, düzeltme, silme ve itiraz haklarınız vardır (ayrıntı: KVKK aydınlatma metni). Hesabınızı web panelinde{' '}
        <strong>Profilim → Hesabı sil</strong>, mobil uygulamada <strong>Profil → Hesabı sil</strong> adımıyla kendiniz silebilirsiniz.
      </p>

      <h2>7. Güvenlik</h2>
      <p>
        Bağlantılar şifrelidir (HTTPS). Şirket verileri veritabanı seviyesinde birbirinden ayrılır; tüm değişiklikler değiştirilemez
        denetim kayıtlarına yazılır.
      </p>

      <h2>8. Çocuklar</h2>
      <p>Hizmet iş kullanımı içindir ve 18 yaşından küçüklere yönelik değildir.</p>

      <h2>9. Değişiklikler</h2>
      <p>Bu politikayı güncellediğimizde yeni sürümü bu sayfada yayımlar, önemli değişiklikleri e-postayla bildiririz.</p>
    </>
  );
}

export default async function PrivacyPage() {
  return (await getLocale()) === 'en' ? <PrivacyEn /> : <PrivacyTr />;
}
