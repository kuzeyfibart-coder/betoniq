import { colors, fonts, fontSize, formatDate, friendlyError, spacing, semantic } from '@betoniq/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChoiceChips } from '@/components/choice';
import { OutlineText } from '@/components/outline-text';
import { PhotoSection } from '@/components/photo-section';
import { Button, Card, LoadingView, Notice, Screen, TextField } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

const STATUSES = ['open', 'investigating', 'action_required', 'closed', 'cancelled'] as const;
const ACTION_TYPES = ['containment', 'corrective', 'preventive'] as const;
// Which statuses an action can move to next (same rule as the web panel).
const NEXT: Record<string, string[]> = { planned: ['in_progress', 'completed', 'cancelled'], in_progress: ['completed', 'cancelled'], completed: ['verified'] };

type Nc = { id: string; nc_no: string; title: string; description: string | null; source_type: string; severity: string; status: string; root_cause: string | null; detected_at: string; closed_at: string | null; sample_id: string | null; conformity_group_key: string | null };
type Action = { id: string; action_type: string; description: string; due_on: string | null; status: string };

/** dd.mm.yyyy → yyyy-mm-dd (null when empty or not a real date). */
const parseDate = (v: string): string | null | 'bad' => {
  const s = v.trim();
  if (!s) return null;
  const m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s);
  if (!m) return 'bad';
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return 'bad';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

/** One nonconformity: root cause, status and the corrective / preventive actions. */
export default function QualityDetail() {
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>();
  const { activeCompany, permissions } = useCompany();
  const { session } = useAuth();
  const { t, locale } = useI18n();
  const canWrite = permissions.has('quality.write');
  const [nc, setNc] = useState<Nc | null | undefined>(undefined);
  const [sampleNo, setSampleNo] = useState<string | null>(null);
  const [actions, setActions] = useState<Action[]>([]);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('open');
  const [rootCause, setRootCause] = useState('');
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(created ? { tone: 'success', text: t('quality.saved') } : null);
  const [busy, setBusy] = useState(false);
  // New action form
  const [aType, setAType] = useState<(typeof ACTION_TYPES)[number]>('corrective');
  const [aText, setAText] = useState('');
  const [aDue, setADue] = useState('');

  const load = useCallback(async () => {
    if (!activeCompany || !id) return;
    const sb = requireSupabase();
    const [{ data: n }, { data: a }] = await Promise.all([
      sb
        .from('nonconformities')
        .select('id, nc_no, title, description, source_type, severity, status, root_cause, detected_at, closed_at, sample_id, conformity_group_key')
        .eq('company_id', activeCompany.company_id)
        .eq('id', id)
        .is('deleted_at', null)
        .maybeSingle(),
      sb
        .from('corrective_actions')
        .select('id, action_type, description, due_on, status')
        .eq('company_id', activeCompany.company_id)
        .eq('nonconformity_id', id)
        .is('deleted_at', null)
        .order('created_at'),
    ]);
    const row = (n as Nc | null) ?? null;
    setNc(row);
    setActions((a ?? []) as Action[]);
    if (row) {
      setStatus(row.status as (typeof STATUSES)[number]);
      setRootCause(row.root_cause ?? '');
      if (row.sample_id) {
        const { data: s } = await sb.from('samples').select('sample_no').eq('id', row.sample_id).maybeSingle();
        setSampleNo(s?.sample_no ?? null);
      }
    }
  }, [activeCompany, id]);
  useEffect(() => {
    load();
  }, [load]);

  if (nc === undefined) return <LoadingView />;
  if (nc === null)
    return (
      <Screen underHeader>
        <Notice tone="error">{t('quality.loadError')}</Notice>
      </Screen>
    );
  const open = nc.status !== 'closed' && nc.status !== 'cancelled';
  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

  async function saveStatus() {
    setMsg(null);
    setBusy(true);
    const closing = status === 'closed';
    const { data, error } = await requireSupabase()
      .from('nonconformities')
      .update({ status, root_cause: rootCause.trim() || null, closed_at: closing ? new Date().toISOString() : null, closed_by: closing ? (session?.user.id ?? null) : null })
      .eq('id', nc!.id)
      .eq('company_id', activeCompany!.company_id)
      .select('id');
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error.message, locale) });
    if (!data?.length) return setMsg({ tone: 'error', text: t('authErrors.forbidden') });
    setMsg({ tone: 'success', text: t('quality.saved') });
    load();
  }

  async function setActionStatus(a: Action, to: string) {
    setMsg(null);
    const now = new Date().toISOString();
    const { data, error } = await requireSupabase()
      .from('corrective_actions')
      .update({
        status: to,
        completed_at: to === 'completed' || to === 'verified' ? now : null,
        verified_by: to === 'verified' ? (session?.user.id ?? null) : null,
        verified_at: to === 'verified' ? now : null,
      })
      .eq('id', a.id)
      .eq('company_id', activeCompany!.company_id)
      .select('id');
    if (error) return setMsg({ tone: 'error', text: friendlyError(error.message, locale) });
    if (!data?.length) return setMsg({ tone: 'error', text: t('authErrors.forbidden') });
    load();
  }

  async function addAction() {
    setMsg(null);
    if (aText.trim().length < 3) return setMsg({ tone: 'error', text: t('quality.f.actionDescription') });
    const due = parseDate(aDue);
    if (due === 'bad') return setMsg({ tone: 'error', text: `${t('quality.f.dueOn')}: 31.12.2026` });
    setBusy(true);
    const { error } = await requireSupabase()
      .from('corrective_actions')
      .insert({ company_id: activeCompany!.company_id, nonconformity_id: nc!.id, action_type: aType, description: aText.trim(), due_on: due, status: 'planned' });
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error.message, locale) });
    setAText('');
    setADue('');
    setMsg({ tone: 'success', text: t('quality.actionAdded') });
    load();
  }

  return (
    <Screen underHeader>
      <View style={styles.head}>
        <Text style={styles.no}>{nc.nc_no}</Text>
        <OutlineText style={styles.title}>{nc.title}</OutlineText>
        <Text style={styles.sub}>
          {formatDate(locale, nc.detected_at, 'long')} · {t(`quality.source.${nc.source_type}` as never)} · {t(`quality.severity.${nc.severity}` as never)}
        </Text>
      </View>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      {nc.conformity_group_key ? <Notice tone="info">{t('mobile.ncAutoNotice')}</Notice> : null}

      <Card>
        <Text style={styles.section}>{t('quality.f.description')}</Text>
        <Text style={styles.body}>{nc.description || '—'}</Text>
        {nc.sample_id ? (
          <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/sample-detail', params: { id: nc.sample_id! } })}>
            <Text style={styles.link}>
              {t('quality.f.sample')}: {sampleNo ?? '—'}
            </Text>
          </Pressable>
        ) : null}
      </Card>

      <Card>
        <Text style={styles.section}>{t('quality.statusTitle')}</Text>
        {canWrite ? (
          <>
            <ChoiceChips value={status} onChange={setStatus} options={STATUSES.map((s) => ({ value: s, label: t(`quality.status.${s}`) }))} />
            <TextField label={t('quality.f.rootCause')} value={rootCause} onChangeText={setRootCause} multiline style={{ minHeight: 90, textAlignVertical: 'top', paddingTop: 12 }} />
            <Button label={t('mobile.save')} onPress={saveStatus} loading={busy} />
          </>
        ) : (
          <>
            <Text style={styles.body}>{t(`quality.status.${nc.status}` as never)}</Text>
            <Text style={styles.body}>{nc.root_cause || '—'}</Text>
          </>
        )}
        {nc.closed_at ? <Text style={styles.sub}>{t('quality.closedOn', { date: formatDate(locale, nc.closed_at, 'short') })}</Text> : null}
      </Card>

      <Card>
        <Text style={styles.section}>{t('quality.actionsTitle')}</Text>
        {actions.length === 0 ? <Text style={styles.sub}>{t('quality.noActions')}</Text> : null}
        {actions.map((a) => {
          const late = a.due_on && a.due_on < today && (a.status === 'planned' || a.status === 'in_progress');
          const next = NEXT[a.status] ?? [];
          return (
            <View key={a.id} style={styles.action}>
              <Text style={styles.actionText}>{a.description}</Text>
              <Text style={styles.sub}>
                {t(`quality.actionType.${a.action_type}` as never)} · {t(`quality.actionStatus.${a.status}` as never)}
                {a.due_on ? ` · ${t('quality.dueLine', { date: formatDate(locale, `${a.due_on}T12:00:00Z`, 'short') })}` : ''}
                {late ? ` · ${t('samples.late')}` : ''}
              </Text>
              {canWrite && next.length ? (
                <View style={styles.btns}>
                  {next.map((to) => (
                    <Pressable key={to} accessibilityRole="button" onPress={() => setActionStatus(a, to)} style={[styles.btn, to === 'cancelled' && styles.btnGhost]}>
                      <Text style={[styles.btnText, to === 'cancelled' && styles.btnTextGhost]}>{t(`quality.toActionStatus.${to}` as never)}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </Card>

      {canWrite && open ? (
        <Card>
          <Text style={styles.section}>{t('quality.addAction')}</Text>
          <ChoiceChips value={aType} onChange={setAType} options={ACTION_TYPES.map((s) => ({ value: s, label: t(`quality.actionType.${s}`) }))} />
          <TextField label={t('quality.f.actionDescription')} value={aText} onChangeText={setAText} multiline style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }} />
          <TextField label={`${t('quality.f.dueOn')} (31.12.2026)`} value={aDue} onChangeText={setADue} keyboardType="numbers-and-punctuation" maxLength={10} />
          {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
          <Button label={t('quality.addAction')} onPress={addAction} loading={busy} variant="secondary" />
        </Card>
      ) : null}

      <PhotoSection relatedTable="nonconformities" relatedId={nc.id} category="nonconformity_evidence" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { gap: 2 },
  no: { fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.textMuted },
  title: { fontFamily: fonts.display, fontSize: fontSize.xl },
  sub: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted, lineHeight: 20 },
  section: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.text },
  body: { fontFamily: fonts.body, fontSize: fontSize.md, color: semantic.text, lineHeight: 22 },
  link: { fontFamily: fonts.bodySemibold, fontSize: fontSize.md, color: semantic.link },
  action: { gap: 4, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: semantic.border },
  actionText: { fontFamily: fonts.bodyMedium, fontSize: fontSize.md, color: semantic.text },
  btns: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: 4 },
  btn: { minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 10, borderWidth: 1, borderColor: semantic.border, backgroundColor: semantic.surface },
  btnGhost: { borderColor: 'transparent', backgroundColor: 'transparent' },
  btnText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.text },
  btnTextGhost: { color: semantic.textMuted },
});
