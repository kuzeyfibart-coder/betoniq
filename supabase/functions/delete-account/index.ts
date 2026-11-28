// delete-account: the signed-in user deletes their own account
// (required by Google Play / App Store).
//
// 1. public.prepare_account_deletion() runs AS THE USER: refuses if they are
//    the only admin of an active company, then anonymises the profile and
//    disables their memberships. Quality records keep pointing at the
//    (anonymised) profile, so history stays intact.
// 2. The Auth user is soft-deleted with the service role (email/phone are
//    scrubbed by Supabase Auth, the user can no longer sign in).
import { authenticate, fail, json } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return fail('Yalnızca POST desteklenir.', 405);
  const auth = await authenticate(req);
  if (auth instanceof Response) return auth;
  const { user, userClient, adminClient } = auth;

  const { error: prepError } = await userClient.rpc('prepare_account_deletion');
  if (prepError) return fail(prepError.message, 409);

  const { error } = await adminClient.auth.admin.deleteUser(user.id, true);
  if (error) {
    // Personal data is already anonymised; sign-in is blocked by the disabled
    // memberships. Report so the user can retry.
    return fail('Hesabınızın oturum bilgileri silinemedi. Lütfen tekrar deneyin.', 502);
  }
  return json({ status: 'deleted' });
});
