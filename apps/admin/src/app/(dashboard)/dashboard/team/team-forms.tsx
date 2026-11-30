'use client';

import { formatDate, INVITABLE_ROLES, type CompanyMember } from '@betoniq/shared';
import { useActionState } from 'react';

import {
  changeRoleAction,
  disableMemberAction,
  enableMemberAction,
  inviteMemberAction,
  resendInvitationAction,
  setMemberPlantsAction,
} from '@/app/actions/team';
import { useLocale, useMessage, useT } from '@/components/i18n-provider';
import { SubmitButton } from '@/components/submit-button';
import { Alert, Avatar, Badge, Field, Input, cx } from '@/components/ui';
import { initialFormState, type FormState } from '@/lib/form-state';

type PlantOption = { id: string; name: string; code: string };

const selectClass =
  'block h-10 w-full rounded-lg border border-concrete-300 bg-white px-3 text-sm text-graphite-900 shadow-sm focus:border-accent-500 focus:outline-none focus:ring-2 focus:ring-accent-500/30';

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
  const t = useT();
  const m = useMessage();
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4" noValidate key={state.status === 'success' ? state.message : 'invite'}>
      <Feedback state={state} />
      <Field label={t('team.email')} name="email" error={m(e.email)}>
        <Input name="email" type="email" placeholder={t('team.emailPlaceholder')} required invalid={Boolean(e.email)} />
      </Field>
      <Field label={t('team.role')} name="role" error={m(e.role)}>
        <select id="role" name="role" defaultValue="laboratory_technician" className={selectClass}>
          {INVITABLE_ROLES.map((r) => (
            <option key={r} value={r}>
              {t(`roles.${r}`)}
            </option>
          ))}
        </select>
      </Field>
      {plants.length > 1 ? (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-graphite-800">{t('team.plantRestrictionOptional')}</p>
          <PlantChecklist plants={plants} selected={[]} />
          <p className="text-xs text-concrete-500">{t('team.plantRestrictionHint')}</p>
        </div>
      ) : null}
      <SubmitButton className="w-full" pendingLabel={t('team.sendingInvite')}>
        {t('team.sendInvite')}
      </SubmitButton>
    </form>
  );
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
  const t = useT();
  const m = useMessage();
  const locale = useLocale();
  const fmtDate = (value: string | null) => formatDate(locale, value, 'short');

  const restricted = member.plant_ids.length > 0;
  const plantNames = plants.filter((p) => member.plant_ids.includes(p.id)).map((p) => p.name);
  const editable = canManage && !isSelf;

  return (
    <li className="py-5 first:pt-0 last:pb-0">
      <div className="flex items-start gap-4">
        <Avatar name={member.full_name || member.email || '?'} muted={member.status === 'disabled'} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className={cx('font-semibold', member.status === 'disabled' ? 'text-concrete-500' : 'text-graphite-900')}>
              {member.full_name || member.email || t('team.unnamed')}
              {isSelf ? <span className="ml-1.5 text-xs font-normal text-concrete-500">({t('common.you')})</span> : null}
            </p>
            <Badge tone={member.status === 'active' ? 'success' : member.status === 'invited' ? 'warning' : 'neutral'}>
              {t(`memberStatus.${member.status as 'invited' | 'active' | 'disabled'}`)}
            </Badge>
          </div>
          <p className="mt-0.5 truncate text-sm text-concrete-500">{member.email ?? '—'}</p>
          <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs text-concrete-400">{t('team.role')}</dt>
              <dd className="font-medium text-graphite-800">
                {t(`roles.${member.role}`)}
                {member.job_title ? <span className="block text-xs font-normal text-concrete-500">{member.job_title}</span> : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-concrete-400">{t('team.plantAccess')}</dt>
              <dd className="font-medium text-graphite-800">{restricted ? plantNames.join(', ') : t('team.allPlants')}</dd>
            </div>
            <div>
              <dt className="text-xs text-concrete-400">
                {member.status === 'invited' ? t('team.inviteDeadline') : member.status === 'disabled' ? t('team.disabledOn') : t('team.lastSignIn')}
              </dt>
              <dd className="tabular font-medium text-graphite-800">
                {member.status === 'invited'
                  ? fmtDate(member.invitation_expires_at)
                  : member.status === 'disabled'
                    ? fmtDate(member.disabled_at)
                    : fmtDate(member.last_sign_in_at)}
                {member.status === 'disabled' && member.disabled_reason ? (
                  <span className="block text-xs font-normal text-concrete-500">{member.disabled_reason}</span>
                ) : null}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {editable ? (
        <details className="group mt-4 ml-14 rounded-xl border border-concrete-200 bg-concrete-50 px-4 py-2.5 [&[open]]:pb-4">
          <summary className="cursor-pointer list-none text-sm font-semibold text-accent-700 marker:hidden hover:text-accent-600">
            <span className="group-open:hidden">{t('team.manage')}</span>
            <span className="hidden group-open:inline">{t('common.close')}</span>
          </summary>
          <div className="mt-4 space-y-5">
            {member.status !== 'disabled' ? (
              <form action={roleAction} className="space-y-2">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={roleState} />
                <label htmlFor={`role-${member.membership_id}`} className="block text-sm font-medium text-graphite-800">
                  {t('team.role')}
                </label>
                <div className="flex gap-2">
                  <select id={`role-${member.membership_id}`} name="role" defaultValue={member.role} className={selectClass}>
                    {INVITABLE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {t(`roles.${r}`)}
                      </option>
                    ))}
                  </select>
                  <SubmitButton variant="secondary" pendingLabel="…">
                    {t('common.save')}
                  </SubmitButton>
                </div>
              </form>
            ) : null}

            {plants.length > 1 && member.status !== 'disabled' ? (
              <form action={plantAction} className="space-y-2">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={plantState} />
                <p className="text-sm font-medium text-graphite-800">{t('team.plantRestriction')}</p>
                <PlantChecklist plants={plants} selected={member.plant_ids} />
                <p className="text-xs text-concrete-500">{t('team.plantRestrictionHint')}</p>
                <SubmitButton variant="secondary" pendingLabel="…">
                  {t('team.savePlants')}
                </SubmitButton>
              </form>
            ) : null}

            {member.status === 'invited' ? (
              <form action={resendAction} className="space-y-2">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={resendState} />
                <SubmitButton variant="secondary" pendingLabel={t('team.sending')}>
                  {t('team.resendInvite')}
                </SubmitButton>
              </form>
            ) : null}

            {member.status === 'disabled' ? (
              <form action={enableAction} className="space-y-2">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={enableState} />
                <SubmitButton variant="secondary" pendingLabel="…">
                  {t('team.reenable')}
                </SubmitButton>
              </form>
            ) : (
              <form action={disableAction} className="space-y-2 border-t border-concrete-200 pt-4">
                <input type="hidden" name="membership_id" value={member.membership_id} />
                <Feedback state={disableState} />
                <Field
                  label={member.status === 'invited' ? t('team.cancelInvite') : t('team.disableAccess')}
                  name={`reason-${member.membership_id}`}
                  error={m(disableState.fieldErrors?.reason)}
                  hint={t('team.disableHint')}
                >
                  <Input id={`reason-${member.membership_id}`} name="reason" placeholder={t('team.reasonPlaceholder')} />
                </Field>
                <SubmitButton variant="dark" pendingLabel="…">
                  {member.status === 'invited' ? t('team.cancelInvite') : t('team.disableAccess')}
                </SubmitButton>
              </form>
            )}
          </div>
        </details>
      ) : null}
    </li>
  );
}
