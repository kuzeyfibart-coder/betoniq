import { volumes, type VolumeSample } from '@betoniq/calculations';
import { colors, fonts, fontSize, formatDate, radius, semantic, spacing } from '@betoniq/shared';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import { Notice } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Vol = ReturnType<typeof volumes>[number];

/** "Uygunluk": concrete volumes (same day, site and class) judged per TS 13515 Annex B1 on 28-day results. */
export default function ConformityScreen() {
  const { activeCompany } = useCompany();
  const { t, locale } = useI18n();
  const [list, setList] = useState<Vol[] | null>(null);
  const [error, setError] = useState(false);
  const fmt = (n: number) => n.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const load = useCallback(async () => {
    if (!activeCompany) return;
    const from = new Date(Date.now() - 120 * 86_400_000).toISOString();
    const { data, error: err } = await requireSupabase()
      .from('samples')
      .select(
        'id, sample_no, sampled_at, concrete_class, site_name, customer_name, sample_specimens(id, specimen_type, planned_test_age_days, status), test_sessions(test_age_days, test_results(sample_specimen_id, calc_value, status))',
      )
      .eq('company_id', activeCompany.company_id)
      .is('deleted_at', null)
      .neq('status', 'cancelled')
      .gte('sampled_at', from)
      .order('sampled_at', { ascending: false })
      .limit(1500);
    setError(Boolean(err));
    setList(volumes((data ?? []) as unknown as VolumeSample[]));
  }, [activeCompany]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <FlatList
        data={list ?? []}
        keyExtractor={(v) => v.key}
        contentContainerStyle={styles.list}
        refreshing={false}
        onRefresh={load}
        ListHeaderComponent={
          <View style={styles.head}>
            <Text style={styles.intro}>{t('mobile.confIntro')}</Text>
            {error ? <Notice tone="error">{t('samples.loadError')}</Notice> : null}
          </View>
        }
        ListEmptyComponent={list === null ? <ActivityIndicator color={colors.amber500} style={styles.spin} /> : <Text style={styles.empty}>{t('mobile.confEmpty')}</Text>}
        renderItem={({ item: v }) => {
          const g = v.group;
          const decided = g && g.conformity !== 'no_data';
          const ok = g?.conformity === 'conforming';
          const waiting = v.samples.filter((s) => s.waiting).length;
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
            </View>
          );
        }}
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
});
