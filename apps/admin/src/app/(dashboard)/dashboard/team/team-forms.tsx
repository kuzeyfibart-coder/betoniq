'use client';

import { INVITABLE_ROLES, MEMBER_STATUS_LABELS, ROLE_LABELS, type CompanyMember } from '@betoniq/shared';
import { useActionState } from 'react';

import {
  changeRoleAction,
  disableMemberAction,
  enableMemberAction,
  inviteMemberAction,
  resendInvitationAction,
  setMemberPlantsAction,
} from '@/app/actions/team';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Badge, Field, Input, cx } from '@/components/ui';
import { initialFormState, type FormState } from '@/lib/form-state';

type PlantOption = { id: string; name: string; code: string };

const selectClass =
  'block h-10 w-full rounded-md border border-concrete-300 bg-white px-3 text-sm text-graphite-900 shadow-sm focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/30';

function Feedback({ state }: { state: FormState }) {
  if (state.status === 'error' && state.message) return <Alert tone="error">{state.message}</Alert>;
  if (state.status === 'success' && state.message) return <Alert tone="success">{state.message}</Alert>;
  return null;
}

function PlantChecklist({ plants, selected }: { plants: PlantOption[]; selected: string[] }) {
  if (plants.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {plants.map((p) => (
        <label
          key={p.id}
          className="flex cursor-pointer items-center gap-2 rounded-md border border-concrete-300 bg-white px-3 py-1.5 text-sm has-[:checked]:border-accent-500 has-[:checked]:bg-accent-100"
        >
          <input type="checkbox" name="plant_ids" value={p.id} defaultChecked={selected.includes(p.id)} className="accent-accent-500" />
          {p.name}
        </label>
      ))}
    </div>
  );
}

export function InviteForm({ plants }: { plants: PlantOption[] }) {
  const [state, formAction] = useActionState(inviteMemberAction, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" noValidate key={state.status === 'success' ? state.message : 'invite'}>
      <Feedback state={state} />
      <Field label="E-posta" name="email" error={e.email}>
        <Input name="email" type="email" placeholder="personel@firma.com.tr" required invalid={Boolean(e.email)} />
      </Field>
      <Field label="Rol" name="role" error={e.role}>
        <select id="role" name="role" defaultValue="laboratory_technician" className={selectClass}>
          {INVITABLE_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </Field>
      {plants.length > 1 ? (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-graphite-800">Tesis kısıtı (isteğe bağlı)</p>
          <PlantChecklist plants={plants} selected={[]} />
          <p className="text-xs text-concrete-500">Hiçbiri seçilmezse tüm tesislere erişir.</p>
        </div>
      ) : null}
      <SubmitButton className="w-full" pendingLabel="Davet gönderiliyor…">
        Davet gönder
      </SubmitButton>
      <p className="text-xs leading-5 text-concrete-500">Davet 7 gün geçerlidir. Davetli kişi kabul edene kadar şirket verisine erişemez.</p>
    </form>
  );
}

function fmtDate(value: string | null): string {
  return value ? new Date(value).toLocaleDateString('tr-TR') : '—';
}

export function MemberRow({
  member,
  plants,
  canManage,
  isSelf,
}: {
  member: CompanyMember;
  plants: PlantOption[];
  canManage: boolean;
  isSelf: boolean;
}) {
  const [roleState, roleAction] = useActionState(changeRoleAction, initialFormState);
  const [plantState, plantAction] = useActionState(setMemberPlantsAction, initialFormState);
  const [disableState, disableAction] = useActionState(disableMemberAction, initialFormState);
  const [enableState, enableAction] = useActionState(enableMemberAction, initialFormState);
  const [resendState, resendAction] = useActionState(resendInvitationAction, initialFormState);

  const restricted = member.plant_ids.length > 0;
  const plantNames = plants.filter((p) => member.plant_ids.includes(p.id)).map((p) => p.name);
  const editable = canManage && !isSelf;

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cx('font-semibold', member.status === 'disabled' ? 'text-concrete-500' : 'text-graphite-900')}>
            {member.full_name || member.email || 'İsimsiz kullanıcı'} {isSelf ? <span className="text-xs font-normal text-concrete-500">(siz)</span> : null}
          </p>
          <p className="text-sm text-concrete-500">
            {member.email ?? '—'} · {ROLE_LABELS[member.role]}
            {member.job_title ? ` · ${member.job_title}` : ''}
          </p>
          <p className="mt-1 text-xs text-concrete-500">
            {member.status === 'invited'
              ? `Davet: ${fmtDate(member.invited_at)} · Son gün: ${fmtDate(member.invitation_expires_at)}`
              : member.status === 'disabled'
                ? `Devre dışı: ${fmtDate(member.disabled_at)}${member.disabled_reason ? ` · ${member.disabled_reason}` : ''}`
                : `Son giriş: ${fmtDate(member.last_sign_in_at)}`}
            {' · '}
            {restricted ? `Tesisler: ${plantNames.join(', ')}` : 'Tüm tesisler'}
          </p>
        </div>
        <Badge tone={member.status === 'active' ? 'accent' : 'neutral'}>{MEMBER_STATUS_LABELS[member.status] ?? member.status}</Badge>
      </div>

      {editable ? (
        <details className="mt-3 rounded-md border border-concrete-200 bg-concrete-50 px-4 py-2 [&[open]]:pb-4">
          <summary className="cursor-pointer text-sm font-medium text-graphite-700">Yönet</summary>
          <div className="mt-4 space-y-5">
            {member.status !== 'disabled' ? (
              <form action={roleAction} className="space-y-2">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={roleState} />
                <label htmlFor={`role-${member.membership_id}`} className="block text-sm font-medium text-graphite-800">
                  Rol
                </label>
                <div className="flex gap-2">
                  <select id={`role-${member.membership_id}`} name="role" defaultValue={member.role} className={selectClass}>
                    {INVITABLE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                  <SubmitButton variant="secondary" pendingLabel="…">
                    Kaydet
                  </SubmitButton>
                </div>
              </form>
            ) : null}

            {plants.length > 1 && member.status !== 'disabled' ? (
              <form action={plantAction} className="space-y-2">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={plantState} />
                <p className="text-sm font-medium text-graphite-800">Tesis kısıtı</p>
                <PlantChecklist plants={plants} selected={member.plant_ids} />
                <p className="text-xs text-concrete-500">Hiçbiri seçilmezse tüm tesislere erişir.</p>
                <SubmitButton variant="secondary" pendingLabel="…">
                  Tesisleri kaydet
                </SubmitButton>
              </form>
            ) : null}

            {member.status === 'invited' ? (
              <form action={resendAction} className="space-y-2">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={resendState} />
                <SubmitButton variant="secondary" pendingLabel="Gönderiliyor…">
                  Daveti yeniden gönder
                </SubmitButton>
              </form>
            ) : null}

            {member.status === 'disabled' ? (
              <form action={enableAction} className="space-y-2">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={enableState} />
                <SubmitButton variant="secondary" pendingLabel="…">
                  Erişimi yeniden aç
                </SubmitButton>
              </form>
            ) : (
              <form action={disableAction} className="space-y-2 border-t border-concrete-200 pt-4">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={disableState} />
                <Field
                  label={member.status === 'invited' ? 'Daveti iptal et' : 'Erişimi kapat'}
                  name={`reason-${member.membership_id}`}
                  error={disableState.fieldErrors?.reason}
                  hint="Kayıt silinmez; kişi şirkete erişemez. Geçmiş kayıtlarda adı görünmeye devam eder."
                >
                  <Input id={`reason-${member.membership_id}`} name="reason" placeholder="Gerekçe (örn. işten ayrıldı)" />
                </Field>
                <SubmitButton variant="dark" pendingLabel="…">
                  {member.status === 'invited' ? 'Daveti iptal et' : 'Erişimi kapat'}
                </SubmitButton>
              </form>
            )}
          </div>
        </details>
      ) : null}
    </li>
  );
}
