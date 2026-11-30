import type { Metadata } from 'next';

import { getLocale } from '@/lib/i18n';

import { LEGAL } from '../legal';

import { KvkkEn } from './en';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === 'en' ? 'KVKK privacy notice' : 'KVKK aydınlatma metni' };
}

/** Turkish text (source). */
function KvkkTr() {
  return (
    <>
      <h1>KVKK Aydınlatma Metni</h1>
      <p>
        6698 sayılı Kişisel Verilerin Korunması Kanunu (&quot;KVKK&quot;) uyarınca, veri sorumlusu sıfatıyla {LEGAL.controller} olarak
        kişisel verilerinizi aşağıda açıklanan şekilde işlediğimizi bildiririz.
      </p>

      <h2>1. İşlenen kişisel veriler</h2>
      <ul>
        <li>Kimlik ve iletişim: ad soyad, e-posta, telefon, unvan,</li>
        <li>Müşteri işlem: şirket ve tesis bilgileri, abonelik durumu,</li>
        <li>İşlem güvenliği: IP adresi, giriş kayıtları, denetim (log) kayıtları,</li>
        <li>Mesleki: Hizmete girilen kalite kayıtlarında yer alan personel bilgileri.</li>
      </ul>

      <h2>2. İşleme amaçları</h2>
      <p>
        Hizmet sözleşmesinin kurulması ve ifası, kimlik doğrulama, bilgi güvenliğinin sağlanması, yetkisiz erişimin önlenmesi,
        hizmet bildirimlerinin gönderilmesi ve yasal yükümlülüklerin yerine getirilmesi.
      </p>

      <h2>3. Hukuki sebepler</h2>
      <p>
        KVKK m. 5/2 kapsamında; sözleşmenin kurulması ve ifası (c), hukuki yükümlülüğün yerine getirilmesi (ç), bir hakkın tesisi,
        kullanılması veya korunması (e) ve meşru menfaat (f).
      </p>

      <h2>4. Aktarım</h2>
      <p>
        Kişisel verileriniz, Hizmetin sunulması için gerekli olduğu ölçüde barındırma, kimlik doğrulama ve e-posta hizmeti
        sağlayıcılarına ve uygulama mağazalarına aktarılabilir. Veritabanımız {LEGAL.hostingRegion.tr} bölgesinde barındırılmaktadır;
        yurt dışına aktarım KVKK m. 9 hükümlerine uygun olarak gerçekleştirilir.
      </p>

      <h2>5. Toplama yöntemi</h2>
      <p>Veriler, Hizmete kayıt olmanız ve Hizmeti kullanmanız sırasında elektronik ortamda otomatik ve kısmen otomatik yollarla toplanır.</p>

      <h2>6. Haklarınız (KVKK m. 11)</h2>
      <ul>
        <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme ve bilgi talep etme,</li>
        <li>işleme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme,</li>
        <li>aktarıldığı üçüncü kişileri bilme,</li>
        <li>eksik veya yanlış işlenmişse düzeltilmesini, şartları oluşmuşsa silinmesini isteme,</li>
        <li>işlemenin münhasıran otomatik sistemlerle analiz edilmesi sonucu aleyhinize bir sonuca itiraz etme,</li>
        <li>kanuna aykırı işleme nedeniyle zarara uğramanız halinde zararın giderilmesini talep etme.</li>
      </ul>
      <p>
        Başvurularınızı <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a> adresine iletebilirsiniz. Başvurular en geç 30
        gün içinde ücretsiz olarak sonuçlandırılır.
      </p>
    </>
  );
}

export default async function KvkkPage() {
  return (await getLocale()) === 'en' ? <KvkkEn /> : <KvkkTr />;
}
