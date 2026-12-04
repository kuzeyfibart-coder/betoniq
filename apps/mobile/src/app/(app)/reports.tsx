import { colors, fonts, fontSize, formatDate, radius, semantic, spacing } from '@betoniq/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Notice, Screen } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Summary = { samples: number; ncs: number; agg: number; aggBad: number; ncList: { id: string; nc_no: string; title: string; status: string }[] };

const TR_OFFSET = 3 * 3600_000;

/** "Raporlar": monthly summary of samples, nonconformities and aggregate tests (printable reports stay on the web). */
export default function ReportsScreen() {
  const { activeCompany } = useCompany();
  const { t, locale } = useI18n();
  const now = new Date(Date.now() + TR_OFFSET);
  const [ym, setYm] = useState({ y: now.getUTCFullYear(), m: now.getUTCMonth() });
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!activeCompany) return;
    // Month boundaries in Turkish time (UTC+3).
    const from = new Date(Date.UTC(ym.y, ym.m, 1) - TR_OFFSET).toISOString();
    const to = new Date(Date.UTC(ym.y, ym.m + 1, 1) - TR_OFFSET).toISOString();
    const sb = requireSupabase();
    const id = activeCompany.company_id;
    const [s, n, a] = await Promise.all([
      sb.from('samples').select('id', { count: 'exact', head: true }).eq('company_id', id).is('deleted_at', null).neq('status', 'cancelled').gte('sampled_at', from).lt('sampled_at', to),
      sb.from('nonconformities').select('id, nc_no, title, status').eq('company_id', id).is('deleted_at', null).gte('detected_at', from).lt('detected_at', to).order('detected_at', { ascending: false }).limit(50),
      sb.from('aggregate_tests').select('conformity').eq('company_id', id).is('deleted_at', null).gte('created_at', from).lt('created_at', to).limit(1000),
    ]);
    setError(Boolean(s.error || n.error || a.error));
    setData({
      samples: s.count ?? 0,
      ncs: (n.data ?? []).length,
      agg: (a.data ?? []).length,
      aggBad: (a.data ?? []).filter((r) => r.conformity === 'nonconforming').length,
      ncList: n.data ?? [],
    });
  }, [activeCompany, ym]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const move = (d: number) => {
    setData(null);
    setYm(({ y, m }) => {
      const t0 = new Date(Date.UTC(y, m + d, 1));
      return { y: t0.getUTCFullYear(), m: t0.getUTCMonth() };
    });
  };
  const monthLabel = new Date(Date.UTC(ym.y, ym.m, 15)).toLocaleDateString(locale === 'en' ? 'en-US' : 'tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const isCurrent = ym.y === now.getUTCFullYear() && ym.m === now.getUTCMonth();

  return (
    <Screen underHeader>
      <Text style={styles.intro}>{t('mobile.repIntro')}</Text>
      <View style={styles.monthRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('mobile.repPrev')} onPress={() => move(-1)} style={styles.navBtn}>
          <Text style={styles.navText}>‹</Text>
        </Pressable>
        <Text style={styles.month}>{monthLabel}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('mobile.repNext')} onPress={() => move(1)} disabled={isCurrent} style={[styles.navBtn, isCurrent && styles.navOff]}>
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>
      {error ? <Notice tone="error">{t('samples.loadError')}</Notice> : null}
      <View style={styles.kpis}>
        <Kpi value={data?.samples} label={t('reports.kpiSamples')} />
        <Kpi value={data?.ncs} label={t('reports.kpiNcs')} />
        <Kpi value={data?.agg} label={t('reports.kpiAgg')} />
      </View>
      {data && data.agg > 0 ? <Text style={styles.line}>{t('reports.aggLine', { total: data.agg, bad: data.aggBad })}</Text> : null}
      <Text style={styles.section}>{t('reports.ncTitle')}</Text>
      {data && data.ncList.length === 0 ? <Text style={styles.empty}>{t('reports.noNc')}</Text> : null}
      {(data?.ncList ?? []).map((nc) => (
        <Pressable key={nc.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/quality-detail', params: { id: nc.id } })} style={styles.nc}>
          <Text style={styles.ncNo}>{nc.nc_no}</Text>
          <Text style={styles.ncTitle} numberOfLines={2}>
            {nc.title}
          </Text>
          <Text style={styles.ncStatus}>{t(`quality.status.${nc.status}` as never)}</Text>
        </Pressable>
      ))}
    </Screen>
  );
}

function Kpi({ value, label }: { value: number | undefined; label: string }) {
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiValue}>{value ?? '—'}</Text>
      <Text style={styles.kpiLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.concrete500, lineHeight: 20 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { width: 48, height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.concrete300, backgroundColor: semantic.surface, alignItems: 'center', justifyContent: 'center' },
  navOff: { opacity: 0.35 },
  navText: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.graphite900, lineHeight: fontSize.xl + 4 },
  month: { fontFamily: fonts.display, fontSize: fontSize.lg, color: colors.graphite900, textTransform: 'capitalize' },
  kpis: { flexDirection: 'row', gap: spacing.sm },
  kpi: { flex: 1, backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, padding: spacing.md },
  kpiValue: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.graphite900 },
  kpiLabel: { fontFamily: fonts.body, fontSize: fontSize.xs, color: colors.concrete500 },
  line: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.graphite700 },
  section: { fontFamily: fonts.bodySemibold, fontSize: fontSize.md, color: colors.graphite900, marginTop: spacing.sm },
  empty: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.concrete500 },
  nc: { backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, padding: spacing.md, gap: 2 },
  ncNo: { fontFamily: fonts.display, fontSize: fontSize.sm, color: colors.concrete500 },
  ncTitle: { fontFamily: fonts.bodyMedium, fontSize: fontSize.md, color: semantic.text },
  ncStatus: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs, color: colors.amber600 },
});
