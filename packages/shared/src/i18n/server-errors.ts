import { translateAuthError } from '../labels.tr';
import { createTranslator, type Locale, type MessageKey } from './index';

/**
 * Database functions and Edge Functions raise Turkish messages. For other
 * languages they are matched here and replaced with the translated message;
 * `%` placeholders in the database text become captured variables.
 */
const PATTERNS: readonly { re: RegExp; key: MessageKey; vars?: readonly string[] }[] = [
  { re: /^Kırım zamanı gelecekte olamaz/, key: 'serverErrors.testInFuture' },
  { re: /^Bu kırım henüz vakti gelmedi/, key: 'serverErrors.testTooEarly' },
  { re: /^Seçilen ekipman kullanımda değil/, key: 'serverErrors.deviceNotActive' },
  { re: /^Bu işlem için oturum açmanız gerekir/, key: 'serverErrors.signInRequired' },
  { re: /^Bu işlem için şirket yöneticisi olmanız gerekir/, key: 'serverErrors.adminRequired' },
  { re: /^Ekip yönetimi için Şirket Yöneticisi yetkisi gerekir/, key: 'serverErrors.adminRequired' },
  { re: /^Bu şirkete erişim yetkiniz yok/, key: 'serverErrors.noCompanyAccess' },
  { re: /^Davet bulunamadı veya süresi doldu/, key: 'serverErrors.inviteExpired' },
  { re: /^(Davet bulunamadı|Bekleyen davet bulunamadı)/, key: 'serverErrors.inviteNotFound' },
  { re: /^Deneme süresi her kullanıcı için bir şirketle sınırlıdır/, key: 'serverErrors.trialOnePerUser' },
  { re: /^Günlük davet sınırına ulaşıldı/, key: 'serverErrors.dailyInviteLimit' },
  { re: /^Kapatma gerekçesi zorunludur/, key: 'serverErrors.closeReasonRequired' },
  { re: /^Kendi rolünüzü değiştiremezsiniz/, key: 'serverErrors.ownRole' },
  { re: /^Kendi üyeliğinizi devre dışı bırakamazsınız/, key: 'serverErrors.disableSelf' },
  { re: /^Kullanıcı profili bulunamadı/, key: 'serverErrors.profileNotFound' },
  { re: /^Planınız en fazla (\d+) aktif tesise izin veriyor/, key: 'serverErrors.planPlantLimit', vars: ['max'] },
  { re: /^Planınız en fazla (\d+) kullanıcıya izin veriyor/, key: 'serverErrors.planMemberLimit', vars: ['max'] },
  { re: /^Tesis kodu oluşturulduktan sonra değiştirilemez/, key: 'serverErrors.plantCodeImmutable' },
  { re: /^Şirket yöneticisi rolünü yalnızca bir şirket yöneticisi verebilir/, key: 'serverErrors.onlyAdminGrantsAdmin' },
  { re: /^Şirketin son aktif tesisi arşivlenemez/, key: 'serverErrors.lastActivePlant' },
  { re: /^Şirkette en az bir aktif şirket yöneticisi kalmalıdır/, key: 'serverErrors.lastAdmin' },
  { re: /^Şu şirketlerin tek yöneticisisiniz: (.+?)\. Hesabınızı/, key: 'serverErrors.soleAdmin', vars: ['companies'] },
  { re: /^Bu işlem için yetkiniz yok veya aboneliğiniz salt okunur/, key: 'serverErrors.forbiddenOrReadOnly' },
  { re: /^Bu işlem için yetkiniz yok/, key: 'authErrors.forbidden' },
  { re: /^Bu kayıt zaten mevcut/, key: 'serverErrors.duplicate' },
  { re: /^Davet e-postası gönderilemedi/, key: 'serverErrors.inviteEmailFailed' },
  { re: /^Geçerli bir e-posta adresi girin/, key: 'validation.emailInvalid' },
  { re: /^Geçersiz rol/, key: 'validation.role' },
  { re: /^Çok fazla e-posta gönderildi/, key: 'authErrors.rateLimit' },
  { re: /^Bu kişi zaten ekibinizde/, key: 'serverErrors.alreadyMember' },
  { re: /^Bu kişiye zaten davet gönderilmiş/, key: 'serverErrors.alreadyInvited' },
  { re: /^Oturum bulunamadı/, key: 'authErrors.sessionExpired' },
  { re: /^Oturumunuzun süresi dol/, key: 'authErrors.sessionExpired' },
  { re: /^Hesabınızın oturum bilgileri silinemedi/, key: 'serverErrors.deleteSessionFailed' },
  { re: /^İşlem şu anda tamamlanamadı/, key: 'serverErrors.unavailable' },
  { re: /^Geçersiz (istek|şirket|davet)/, key: 'serverErrors.invalidRequest' },
  { re: /^Beklenmeyen bir hata oluştu/, key: 'authErrors.unexpected' },
];

/** Turkish server message -> message in `locale` (unchanged for Turkish). */
export function translateServerError(message: string | null | undefined, locale: Locale): string {
  const t = createTranslator(locale);
  if (!message) return t('authErrors.unexpected');
  if (locale === 'tr') return message;
  for (const p of PATTERNS) {
    const m = p.re.exec(message);
    if (!m) continue;
    const vars: Record<string, string> = {};
    p.vars?.forEach((name, i) => {
      vars[name] = m[i + 1] ?? '';
    });
    return t(p.key, vars);
  }
  return t('authErrors.failed');
}

/**
 * Best user message for any error text: Turkish server messages are mapped by
 * translateServerError, everything else (Supabase Auth / network, in English)
 * by translateAuthError.
 */
export function friendlyError(message: string | null | undefined, locale: Locale): string {
  if (message && /[çğıöşüÇĞİÖŞÜ]/.test(message)) return translateServerError(message, locale);
  return translateAuthError(message, locale);
}
