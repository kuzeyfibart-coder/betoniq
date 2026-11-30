// invite-member: invite a person to a company (or re-send a pending invite).
//
// Security model
// - The caller's JWT is validated; members.manage is checked IN THE DATABASE
//   via my_permissions() executed as the caller.
// - Membership rows are written with the CALLER's client, so RLS, the role
//   rules (only admins create admins), plan limits, the daily invite limit
//   and the audit log all apply exactly as for any other client write.
// - The service role is used only to create/look up the Auth user, which has
//   no RLS-protected equivalent.
import { authenticate, fail, isUuid, json } from '../_shared/http.ts';

const ROLES = new Set([
  'company_admin',
  'quality_manager',
  'laboratory_technician',
  'field_operator',
  'production_operator',
  'independent_lab_user',
]);
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type Body = {
  company_id?: unknown;
  email?: unknown;
  role?: unknown;
  plant_ids?: unknown;
  redirect_to?: unknown;
  resend?: unknown;
  membership_id?: unknown;
  /** Inviter's interface language; the invitation email is sent in it ('tr' | 'en'). */
  locale?: unknown;
};

function safeRedirect(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  // Supabase Auth additionally enforces its redirect allow-list.
  return /^https:\/\//.test(value) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(value) ? value : undefined;
}

function dbMessage(error: { message: string }): string {
  if (/row-level security|permission denied/i.test(error.message)) return 'Bu işlem için yetkiniz yok.';
  return error.message;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail('Yalnızca POST desteklenir.', 405);
  const auth = await authenticate(req);
  if (auth instanceof Response) return auth;
  const { userClient, adminClient } = auth;

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return fail('Geçersiz istek.');
  }
  if (!isUuid(body.company_id)) return fail('Geçersiz şirket.');
  const companyId = body.company_id;
  const redirectTo = safeRedirect(body.redirect_to);
  // Stored in the invitee's auth metadata: the email templates read .Data.locale.
  const locale = body.locale === 'en' ? 'en' : 'tr';

  const { data: perms, error: permError } = await userClient.rpc('my_permissions', { p_company_id: companyId });
  if (permError) return fail(dbMessage(permError), 500);
  if (!Array.isArray(perms) || !perms.includes('members.manage')) {
    return fail('Ekip yönetimi için Şirket Yöneticisi yetkisi gerekir.', 403);
  }

  // ---------------------------------------------------------------- resend
  if (body.resend === true) {
    if (!isUuid(body.membership_id)) return fail('Geçersiz davet.');
    const { data: m } = await userClient
      .from('memberships')
      .select('id, user_id, status')
      .eq('id', body.membership_id)
      .eq('company_id', companyId)
      .maybeSingle();
    if (!m || m.status !== 'invited') return fail('Bekleyen davet bulunamadı.', 404);

    const { data: target } = await adminClient.auth.admin.getUserById(m.user_id);
    if (target?.user?.email && !target.user.email_confirmed_at) {
      // Not yet registered -> send the invitation e-mail again.
      const { error } = await adminClient.auth.admin.inviteUserByEmail(target.user.email, { redirectTo, data: { locale } });
      if (error && !/already/i.test(error.message)) return fail('Davet e-postası gönderilemedi. Lütfen biraz sonra tekrar deneyin.', 502);
    }
    const { error } = await userClient
      .from('memberships')
      .update({ invited_at: new Date().toISOString(), invitation_expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString() })
      .eq('id', m.id)
      .eq('company_id', companyId);
    if (error) return fail(dbMessage(error));
    return json({ status: 'resent' });
  }

  // ---------------------------------------------------------------- invite
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email) || email.length > 254) return fail('Geçerli bir e-posta adresi girin.');
  if (typeof body.role !== 'string' || !ROLES.has(body.role)) return fail('Geçersiz rol.');
  const role = body.role;
  const plantIds = Array.isArray(body.plant_ids) ? body.plant_ids.filter(isUuid).slice(0, 50) : [];

  // Existing BetonIQ user? (profiles.email is synced from auth.users)
  const { data: existing } = await adminClient
    .from('profiles')
    .select('id')
    .eq('email', email)
    .is('deleted_at', null)
    .maybeSingle();

  let userId: string;
  let status: 'invited' | 'existing_user';
  if (existing) {
    userId = existing.id;
    status = 'existing_user';
  } else {
    const { data, error } = await adminClient.auth.admin.inviteUserByEmail(email, { redirectTo, data: { locale } });
    if (error || !data.user) {
      if (/rate limit|too many/i.test(error?.message ?? '')) return fail('Çok fazla e-posta gönderildi. Lütfen biraz sonra tekrar deneyin.', 429);
      return fail('Davet e-postası gönderilemedi. Lütfen biraz sonra tekrar deneyin.', 502);
    }
    userId = data.user.id;
    status = 'invited';
  }

  // Membership (as the caller -> RLS + triggers apply)
  const { data: current } = await userClient
    .from('memberships')
    .select('id, status')
    .eq('company_id', companyId)
    .eq('user_id', userId)
    .maybeSingle();

  let membershipId: string;
  if (current?.status === 'active') return fail('Bu kişi zaten ekibinizde.', 409);
  if (current?.status === 'invited') return fail('Bu kişiye zaten davet gönderilmiş. Listeden yeniden gönderebilirsiniz.', 409);
  if (current) {
    // previously disabled -> invite again
    const { error } = await userClient
      .from('memberships')
      .update({
        status: 'invited',
        role,
        disabled_reason: null,
        invited_by: auth.user.id,
        invited_at: new Date().toISOString(),
        invitation_expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      })
      .eq('id', current.id)
      .eq('company_id', companyId);
    if (error) return fail(dbMessage(error));
    membershipId = current.id;
  } else {
    const { data, error } = await userClient
      .from('memberships')
      .insert({ company_id: companyId, user_id: userId, role, status: 'invited' })
      .select('id')
      .single();
    if (error || !data) return fail(dbMessage(error ?? { message: 'Davet oluşturulamadı.' }));
    membershipId = data.id;
  }

  if (plantIds.length > 0) {
    await userClient.from('membership_plants').delete().eq('membership_id', membershipId).eq('company_id', companyId);
    const { error } = await userClient
      .from('membership_plants')
      .insert(plantIds.map((plant_id) => ({ company_id: companyId, membership_id: membershipId, plant_id })));
    if (error) return fail(`Davet oluşturuldu ancak tesis kısıtı kaydedilemedi: ${dbMessage(error)}`);
  }

  return json({ status, membership_id: membershipId });
});
