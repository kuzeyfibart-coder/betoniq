import type { AppRole, Permission } from './permissions';

/** Turkish UI labels. Turkish is the primary product language. */

export const ROLE_LABELS: Readonly<Record<AppRole, string>> = {
  company_admin: 'Şirket Yöneticisi',
  quality_manager: 'Kalite Müdürü',
  laboratory_technician: 'Laboratuvar Teknisyeni',
  field_operator: 'Saha Operatörü',
  production_operator: 'Üretim Operatörü',
  independent_lab_user: 'Bağımsız Laboratuvar Kullanıcısı',
  customer_viewer: 'Müşteri (Görüntüleyici)',
};

export const PERMISSION_LABELS: Readonly<Record<Permission, string>> = {
  'company.manage': 'Şirket bilgilerini düzenleme',
  'members.manage': 'Kullanıcı ve üyelik yönetimi',
  'plants.manage': 'Tesis / şube yönetimi',
  'settings.manage': 'Şirket ayarları ve rapor markalama',
  'customers.write': 'Müşteri kaydı',
  'projects.write': 'Şantiye / proje kaydı',
  'deliveries.write': 'Sevkiyat (irsaliye) kaydı',
  'samples.write': 'Numune kaydı',
  'lab.write': 'Deney sonucu girişi',
  'lab.approve': 'Deney sonucu onayı',
  'devices.manage': 'Cihaz ve kalibrasyon',
  'aggregate.write': 'Agrega deneyleri',
  'field.write': 'Saha kontrol',
  'quality.write': 'Uygunsuzluk (DÖF)',
  'documents.write': 'Doküman yükleme',
  'reports.manage': 'Rapor şablonları',
  'reports.run': 'Rapor oluşturma',
  'ebis.write': 'Manuel EBİS takibi',
  'audit.read': 'Denetim kayıtları',
};

export const COMPANY_TYPES = ['ready_mix_plant', 'independent_lab'] as const;
export type CompanyType = (typeof COMPANY_TYPES)[number];

export const COMPANY_TYPE_LABELS: Readonly<Record<CompanyType, string>> = {
  ready_mix_plant: 'Hazır Beton Tesisi',
  independent_lab: 'Bağımsız Laboratuvar',
};

/** Label for a company_type value coming from the database (typed as text). */
export function companyTypeLabel(type: string): string {
  return (COMPANY_TYPE_LABELS as Record<string, string>)[type] ?? type;
}

export const MEMBERSHIP_STATUS_LABELS = {
  invited: 'Davet Edildi',
  active: 'Aktif',
  disabled: 'Devre Dışı',
} as const;

/** Maps Supabase Auth / PostgREST error messages to Turkish user messages. */
export function translateAuthError(message: string | undefined | null): string {
  if (!message) return 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.';
  const m = message.toLowerCase();
  if (m.includes('captcha')) return 'Güvenlik doğrulaması tamamlanamadı. Lütfen doğrulama kutusunun tamamlanmasını bekleyip tekrar deneyin.';
  if (m.includes('invalid login credentials')) return 'E-posta adresi veya şifre hatalı.';
  if (m.includes('email not confirmed')) return 'E-posta adresiniz henüz doğrulanmamış.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Çok fazla deneme yapıldı. Lütfen biraz sonra tekrar deneyin.';
  if (m.includes('network') || m.includes('fetch')) return 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.';
  if (m.includes('password should be') || m.includes('weak password')) return 'Şifre yeterince güçlü değil.';
  if (m.includes('same password') || m.includes('different from the old')) return 'Yeni şifre eskisinden farklı olmalıdır.';
  if (m.includes('row-level security') || m.includes('permission denied')) return 'Bu işlem için yetkiniz yok.';
  if (m.includes('jwt') || m.includes('session')) return 'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.';
  return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.';
}
