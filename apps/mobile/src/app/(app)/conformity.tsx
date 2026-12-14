import { type Volume } from '@betoniq/calculations';
import { colors, fonts, fontSize, formatDate, radius, semantic, spacing } from '@betoniq/shared';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import { ChoiceChips } from '@/components/choice';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { Button, Notice } from '@/components/ui';
import { approveVolume, awaitingDecision, decisionChanged, fetchDecisions, fetchVolumes, type SavedDecision } from '@/lib/conformity-data';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Vol = Volume;
type Filter = 'awaiting' | 'all';

/** "Uygunluk": concrete volumes (same day, site and class) judged per TS 13515 Annex B1 on 28-day results; an approver records the decision here too. */
export default function ConformityScreen() {
  const { activeCompany, permissions, subscription } = useCompany();
  const { t, locale } = useI18n();
  const canApprove = permissions.has('lab.approve') && (subscription?.writable ?? true);
  const [list, setList] = useState<Vol[] | null>(null);
  const [saved, setSaved] = useState<Map<string, SavedDecision>>(new Map());
  const [filter, setFilter] = useState<Filter>('awaiting');
  const [error, setError] = useState(false);
  const [confirm, setConfirm] = useState<Vol | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'success' | 'info'; text: string } | null>(null);
  const fmt = (n: number) => n.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const load = useCallback(async () => {
    if (!activeCompany) return;
    const [vols, decisions] = await Promise.all([fetchVolumes(activeCompany.company_id), fetchDecisions(activeCompany.company_id)]);
    setError(vols === null || decisions === null);
    setList(vols ?? []);
    setSaved(decisions ?? new Map());
  }, [activeCompany]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function record() {
    const v = confirm;
    if (!v || !activeCompany) return;
    setBusy(true);
    const res = await approveVolume(activeCompany.company_id, v);
    setBusy(false);
    setConfirm(null);
    if (res.ok) setMsg({ tone: 'success', text: t(res.nonconforming ? 'conformityRecord.doneNc' : 'conformityRecord.done') });
    else if (res.reason === 'changed') setMsg({ tone: 'info', text: t('mobile.confStale') });
    else if (res.reason === 'notReady') setMsg({ tone: 'error', text: t('conformityRecord.notReady') });
    else setMsg({ tone: 'error', text: res.message ?? t('samples.loadError') });
    await load();
  }

  const awaiting = list ? awaitingDecision(list, saved) : [];
  const shown = filter === 'awaiting' ? awaiting : (list ?? []);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <FlatList
        data={shown}
        keyExtractor={(v) => v.key}
        contentContainerStyle={styles.list}
        refreshing={false}
        onRefresh={load}
        ListHeaderComponent={
          <View style={styles.head}>
            <Text style={styles.intro}>{t('mobile.confIntro')}</Text>
            <ChoiceChips
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'awaiting', label: `${t('mobile.confFilterAwaiting')}${list ? ` (${awaiting.length})` : ''}` },
                { value: 'all', label: t('mobile.confFilterAll') },
              ]}
            />
            {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
            {error ? <Notice tone="error">{t('samples.loadError')}</Notice> : null}
          </View>
        }
        ListEmptyComponent={
          list === null ? (
            <ActivityIndicator color={colors.amber500} style={styles.spin} />
          ) : (
            <Text style={styles.empty}>{t(filter === 'awaiting' ? 'mobile.confAwaitingEmpty' : 'mobile.confEmpty')}</Text>
          )
        }
        renderItem={({ item: v }) => {
          const g = v.group;
          const decided = g && g.conformity !== 'no_data';
          const ok = g?.conformity === 'conforming';
          const waiting = v.samples.filter((s) => s.waiting).length;
          const rec = saved.get(v.key);
          const changed = Boolean(rec && decisionChanged(rec, g));
          const canRecord = canApprove && decided && v.fck !== null && (!rec || changed);
          return (
            <View style={styles.card}>
              <View style={styles.top}>
                <Text style={styles.cls}>
                  {v.concreteClass}
                  {v.fck !== null ? <Text style={styles.fck}>{`  fck ${v.fck}`}</Text> : null}
                </Text>
                <View style={[styles.badge, decided ? (ok ? styles.badgeOk : styles.badgeBad) : styles.badgeWait]}>
                  <Text style={[styles.badgeText, decided ? (ok ? styles.badgeTextOk : styles.badgeTextBad) : null]}>{t(`samples.conf.${decided ? g!.conformity : 'no_data'}` as never)}</Text>
                </View>
              </View>
              <Text style={styles.meta} numberOfLines={1}>
                {formatDate(locale, `${v.day}T12:00:00Z`, 'short')} · {v.site ?? '—'}
              </Text>
              {v.customer ? <Text style={styles.metaLight}>{v.customer}</Text> : null}
              {g && decided ? (
                <View style={styles.stats}>
                  <Text style={styles.stat}>
                    n {g.n} · {t('conformity.fcm')}: <Text style={[styles.bold, g.meanCriterion && !g.meanCriterion.ok && styles.bad]}>{g.fcm != null ? fmt(g.fcm) : '—'}</Text>
                    {g.meanCriterion ? ` (≥ ${fmt(g.meanCriterion.required)})` : ''}
                  </Text>
                  {g.minCriterion ? (
                    <Text style={styles.stat}>
                      {t('conformity.lowest')}: <Text style={[styles.bold, !g.minCriterion.ok && styles.bad]}>{fmt(g.minCriterion.lowest)}</Text>
                      {` (≥ ${fmt(g.minCriterion.required)})`}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {waiting > 0 ? <Text style={styles.wait}>{t('conformity.morePending', { count: waiting })}</Text> : null}
              <View style={styles.samples}>
                {v.samples.map((s) => (
                  <Pressable key={s.id} accessibilityRole="link" onPress={() => router.push({ pathname: '/sample-detail', params: { id: s.id } })} style={styles.sampleLink}>
                    <Text style={styles.sampleText}>
                      {s.no}
                      {s.result28?.fci != null ? ` · ${fmt(s.result28.fci)}${s.result28.valid ? '' : ` (${t('samples.invalidShort')})`}` : ''}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {rec ? (
                <Text style={[styles.recorded, changed && styles.recordedChanged]}>
                  {changed ? t('mobile.confChangedBadge') : t('mobile.confSavedBadge')} · {t(`samples.conf.${rec.decision}` as never)} · {formatDate(locale, rec.evaluated_at, 'short')}
                </Text>
              ) : null}
              {canRecord ? <Button label={t(rec ? 'mobile.confSaveAgain' : 'mobile.confSave')} onPress={() => setConfirm(v)} /> : null}
            </View>
          );
        }}
      />
      <ConfirmDialog
        visible={confirm !== null}
        title={t('mobile.confConfirmTitle')}
        message={
          confirm
            ? `${t('mobile.confConfirmBody', {
                cls: confirm.concreteClass,
                site: confirm.site ?? '—',
                result: t(`samples.conf.${confirm.group?.conformity ?? 'no_data'}` as never),
              })}${confirm.group?.conformity === 'nonconforming' ? `\n\n${t('mobile.confConfirmBodyNc')}` : ''}`
            : ''
        }
        confirmLabel={busy ? '…' : t('conformityRecord.save')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => void record()}
        onCancel={() => (busy ? undefined : setConfirm(null))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: semantic.background },
  list: { padding: spacing.lg, gap: spacing.sm },
  head: { gap: spacing.sm, marginBottom: spacing.sm },
  intro: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted, lineHeight: 20 },
  spin: { marginTop: spacing.xl },
  empty: { textAlign: 'center', marginTop: spacing.xl, fontFamily: fonts.body, color: semantic.textMuted },
  card: { backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, padding: spacing.md, gap: 4 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cls: { fontFamily: fonts.display, fontSize: fontSize.lg, color: semantic.text },
  fck: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  badge: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3, backgroundColor: semantic.surfaceAlt },
  badgeOk: { backgroundColor: semantic.successSoft },
  badgeBad: { backgroundColor: semantic.dangerSoft },
  badgeWait: { backgroundColor: semantic.surfaceAlt },
  badgeText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs, color: semantic.textSoft },
  badgeTextOk: { color: semantic.success },
  badgeTextBad: { color: semantic.danger },
  meta: { fontFamily: fonts.bodyMedium, fontSize: fontSize.sm, color: semantic.textSoft },
  metaLight: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  stats: { marginTop: 4, gap: 2 },
  stat: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textSoft },
  bold: { fontFamily: fonts.bodySemibold, color: semantic.text },
  bad: { color: semantic.danger },
  wait: { fontFamily: fonts.body, fontSize: fontSize.xs, color: semantic.warning },
  samples: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  sampleLink: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: 8, backgroundColor: semantic.surfaceAlt },
  sampleText: { fontFamily: fonts.bodyMedium, fontSize: fontSize.xs, color: semantic.text },
  recorded: { fontFamily: fonts.bodyMedium, fontSize: fontSize.xs, color: semantic.textMuted, marginTop: spacing.xs },
  recordedChanged: { color: semantic.warning },
});
