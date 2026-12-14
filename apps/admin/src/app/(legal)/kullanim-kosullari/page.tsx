import type { Metadata } from 'next';

import { getLocale } from '@/lib/i18n';

import { LEGAL } from '../legal';

import { TermsEn } from './en';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === 'en' ? 'Terms of use' : 'Kullanım koşulları' };
}

/** Turkish text (source). */
function TermsTr() {
  return (
    <>
      <h1>Kullanım Koşulları</h1>
      <p>
        Bu koşullar, {LEGAL.controller} tarafından sunulan BetonIQ beton kalite yönetim hizmetinin (&quot;Hizmet&quot;) kullanımını düzenler.
        Hesap oluşturarak bu koşulları kabul etmiş olursunuz.
      </p>

      <h2>1. Hizmet</h2>
      <p>
        BetonIQ; hazır beton tesisleri ve bağımsız laboratuvarlar için numune takibi, laboratuvar sonuçları, saha kontrolü,
        uygunsuzluk yönetimi ve raporlama araçları sunan bir yazılım hizmetidir. Hizmetin kapsamı zaman içinde geliştirilebilir.
      </p>

      <h2>2. Hesap ve şirket</h2>
      <ul>
        <li>Kayıt olurken doğru bilgi vermeli ve şifrenizi gizli tutmalısınız.</li>
        <li>Şirketi oluşturan kullanıcı şirket yöneticisi olur; personelin davet edilmesi ve yetkilendirilmesinden şirket sorumludur.</li>
        <li>Şirkete girilen verilerin doğruluğu ve hukuka uygunluğu şirkete aittir.</li>
      </ul>

      <h2>3. Deneme süresi ve abonelik</h2>
      <ul>
        <li>Yeni şirketler 7 gün ücretsiz deneme süresiyle başlar. Her kullanıcı yalnızca bir deneme şirketi açabilir.</li>
        <li>Abonelik Google Play veya App Store üzerinden alınır; ödeme, yenileme, iptal ve iade bu mağazaların koşullarına tabidir.</li>
        <li>
          Abonelik sona erdiğinde şirket <strong>salt okunur</strong> moda geçer: veriler silinmez, görüntülenebilir ve dışa aktarılabilir;
          yeni kayıt girilemez.
        </li>
        <li>Fiyatlar ve plan sınırları (örneğin tesis sayısı) mağaza sayfasında ve uygulamada gösterilir.</li>
      </ul>

      <h2>4. EBİS ve resmi sistemler</h2>
      <p>
        BetonIQ, EBİS veya başka bir resmi sistemle entegre değildir ve bu sistemlere herhangi bir bildirim ya da kayıt göndermez. Resmi
        bildirimlerin ve kayıtların ilgili sistemlerde zamanında ve doğru yapılması kullanıcının sorumluluğundadır.
      </p>

      <h2>5. Mesleki sorumluluk</h2>
      <p>
        Hizmet, kalite süreçlerini kayıt altına almaya ve hesaplamaya yardımcı olan bir araçtır. Deney sonuçlarının
        değerlendirilmesi, ilgili standartlara uygunluk kararı ve mesleki sorumluluk yetkili personelinize aittir.
      </p>

      <h2>6. Kabul edilemez kullanım</h2>
      <ul>
        <li>Başka şirketlerin verisine erişmeye çalışmak, güvenlik önlemlerini aşmaya çalışmak,</li>
        <li>Hizmeti hukuka aykırı amaçlarla veya başkalarının haklarını ihlal edecek şekilde kullanmak,</li>
        <li>Hizmetin işleyişini bozacak otomatik istekler göndermek yasaktır.</li>
      </ul>

      <h2>7. Hizmetin sürekliliği</h2>
      <p>
        Hizmeti kesintisiz sunmak için makul özeni gösteririz; ancak bakım, güncelleme veya üçüncü taraf altyapı kaynaklı kesintiler
        olabilir. Önemli verilerinizi düzenli olarak dışa aktarmanızı öneririz.
      </p>

      <h2>8. Sorumluluğun sınırlandırılması</h2>
      <p>
        Mevzuatın izin verdiği ölçüde, dolaylı zararlardan ve kâr kaybından sorumlu değiliz. Sorumluluğumuz her durumda, zarar
        tarihinden önceki 12 ayda Hizmet için ödediğiniz bedelle sınırlıdır.
      </p>

      <h2>9. Fesih</h2>
      <p>
        Şirketinizi dilediğiniz zaman <strong>Şirket Ayarları → Şirketi kapat</strong> adımıyla kapatabilirsiniz. Bu koşulların ağır
        ihlali halinde hesabı askıya alma hakkımız saklıdır.
      </p>

      <h2>10. Uygulanacak hukuk</h2>
      <p>Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır.</p>
    </>
  );
}

export default async function TermsPage() {
  return (await getLocale()) === 'en' ? <TermsEn /> : <TermsTr />;
}
