'use server';

import { refresh } from 'next/cache';

import { requireActiveCompany } from '@/lib/auth';
import { CONFORMITY_METHOD, CONFORMITY_STANDARD_REF, loadVolume } from '@/lib/conformity-store';
import type { FormState } from '@/lib/form-state';
import { dbErrorMessage } from '@/lib/functions';
import { getT } from '@/lib/i18n';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Records the conformity decision of one concrete volume. The calculation is
 * redone here from the database; only the group key and an optional note come
 * from the browser. The decision itself is a person's (lab.approve).
 */
export async function approveConformityAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { company, permissions } = await requireActiveCompany();
  const t = await getT();
  if (!permissions.has('lab.approve')) return { status: 'error', message: t('authErrors.forbidden') };

  const key = formData.get('group_key');
  const noteRaw = formData.get('note');
  const note = typeof noteRaw === 'string' ? noteRaw.trim().slice(0, 2000) : '';
  if (typeof key !== 'string') return { status: 'error', message: t('serverErrors.invalidRequest') };

  const volume = await loadVolume(company.company_id, key);
  if (!volume) return { status: 'error', message: t('conformityRecord.notFound') };
  const group = volume.group;
  if (!group || group.conformity === 'no_data' || volume.fck === null) return { status: 'error', message: t('conformityRecord.notReady') };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('approve_conformity', {
    p_company_id: company.company_id,
    p_group_key: volume.key,
    p_eval_day: volume.day,
    p_concrete_class: volume.concreteClass,
    p_site_name: volume.site ?? '',
    p_customer_name: volume.customer ?? '',
    p_fck: volume.fck,
    p_standard_ref: CONFORMITY_STANDARD_REF,
    p_method: CONFORMITY_METHOD.method,
    p_method_version: CONFORMITY_METHOD.version,
    p_input: volume.samples.map((s) => ({
      sample_id: s.id,
      sample_no: s.no,
      fci: s.result28?.fci ?? null,
      valid: s.result28?.valid ?? false,
      waiting: s.waiting,
    })),
    p_results: { ...group, fck: volume.fck },
    p_decision: group.conformity,
    p_note: note,
  });
  if (error) return { status: 'error', message: await dbErrorMessage(error) };
  refresh();
  return { status: 'success', message: t(group.conformity === 'nonconforming' ? 'conformityRecord.doneNc' : 'conformityRecord.done') };
}
