import { colors, daysLeft, fonts, fontSize, radius, spacing } from '@betoniq/shared';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';

import { SetupGuide } from '@/components/setup-guide';
import { Button, Card, Notice, Screen, StrengthCurve } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { photos } from '@/lib/photos';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';
import { useT } from '@/providers/i18n-provider';

type Today = { dueToday: number; late: number; openNc: number };

/** Due date (YYYY-MM-DD, Türkiye time). */
const dueOn = (sampledAt: string, age: number) => {
  const d = new Date(Date.parse(sampledAt) + 3 * 3600_000);
  d.setUTCDate(d.getUTCDate() + age);
  return d.toISOString().slice(0, 10);
};

export default function DashboardScreen() {
  const { session } = useAuth();
  const { activeCompany, subscription, permissions } = useCompany();
  const [today, setToday] = useState<Today | null>(null);
  const canSample = permissions.has('samples.write');
  const canLab = permissions.has('lab.write') || permissions.has('lab.approve');
  const canQuality = permissions.has('quality.write');

  const fetchToday = useCallback(async (): Promise<Today | null> => {
    if (!activeCompany) return null;
    const sb = requireSupabase();
    const [{ data: specs }, { count }] = await Promise.all([
      sb
        .from('sample_specimens')
        .select('sample_id, planned_test_age_days, samples!inner(sampled_at, deleted_at, status)')
        .eq('company_id', activeCompany.company_id)
        .in('status', ['curing', 'ready'])
        .is('deleted_at', null)
        .is('samples.deleted_at', null)
        .limit(1000),
      sb
        .from('nonconformities')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', activeCompany.company_id)
        .is('deleted_at', null)
        .not('status', 'in', '(closed,cancelled)'),
    ]);
    const day = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
    const groups = new Map<string, string>();
    for (const r of specs ?? []) {
      const smp = r.samples as unknown as { sampled_at: string; status: string };
      if (!r.planned_test_age_days || smp.status === 'cancelled') continue;
      groups.set(`${r.sample_id}-${r.planned_test_age_days}`, dueOn(smp.sampled_at, r.planned_test_age_days));
    }
    const dues = [...groups.values()];
    return { dueToday: dues.filter((d) => d === day).length, late: dues.filter((d) => d < day).length, openNc: count ?? 0 };
  }, [activeCompany]);

  useEffect(() => {
    let alive = true;
    fetchToday().then((v) => {
      if (alive) setToday(v);
    });
    return () => {
      alive = false;
    };
  }, [fetchToday]);
  const t = useT();
  const trialDays = subscription?.status === 'trialing' ? daysLeft(subscription.trial_ends_at) : null;
  const name = (session?.user.user_metadata?.full_name as string | undefined) ?? session?.user.email ?? '';

  return (
    <Screen>
      <ImageBackground source={photos.pourRebar} resizeMode="cover" style={styles.header} imageStyle={styles.headerImage}>
        <LinearGradient
          colors={['rgba(8,18,29,0.97)', 'rgba(8,18,29,0.80)', 'rgba(8,18,29,0.35)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[StyleSheet.absoluteFill, styles.headerImage]}
        />
        <Text style={styles.overline}>{activeCompany?.display_name ?? activeCompany?.company_name}</Text>
        <Text style={styles.greeting} numberOfLines={1} adjustsFontSizeToFit>
          {t('mobile.hello')}{name ? `, ${name}` : ''}
        </Text>
        {activeCompany ? <Text style={styles.role}>{t(`roles.${activeCompany.role}`)}</Text> : null}
        {trialDays !== null ? (
          <View style={styles.pill}>
            <View style={styles.dot} />
            <Text style={styles.pillText}>{t('mobile.trialPill', { days: trialDays })}</Text>
          </View>
        ) : null}
        <StrengthCurve />
      </ImageBackground>

      {subscription && !subscription.writable ? (
        <Notice tone="error">{t('mobile.readOnlyNotice')}</Notice>
      ) : trialDays !== null && trialDays <= 7 ? (
        <Notice tone="info">{t('banner.trialEndsIn', { days: trialDays })}</Notice>
      ) : null}
      {activeCompany?.role === 'company_admin' && subscription ? (
        <Button label={t('nav.subscription')} variant="secondary" onPress={() => router.push('/subscription')} />
      ) : null}

      <SetupGuide />

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{t('today.title')}</Text>
      </View>
      <View style={styles.kpis}>
        {canLab || canSample ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/lab')} style={[styles.kpi, (today?.dueToday ?? 0) > 0 && styles.kpiWarn]}>
            <Text style={styles.kpiValue}>{today?.dueToday ?? '—'}</Text>
            <Text style={styles.kpiLabel}>{t('today.kpiToday')}</Text>
          </Pressable>
        ) : null}
        {canLab || canSample ? (
          <Pressable accessibilityRole="button" onPress={() => router.push('/lab')} style={[styles.kpi, (today?.late ?? 0) > 0 && styles.kpiBad]}>
            <Text style={styles.kpiValue}>{today?.late ?? '—'}</Text>
            <Text style={styles.kpiLabel}>{t('today.kpiLate')}</Text>
          </Pressable>
        ) : null}
        {canQuality ? (
          <View style={[styles.kpi, (today?.openNc ?? 0) > 0 && styles.kpiWarn]}>
            <Text style={styles.kpiValue}>{today?.openNc ?? '—'}</Text>
            <Text style={styles.kpiLabel}>{t('today.kpiNc')}</Text>
          </View>
        ) : null}
      </View>

      <Card>
        {canSample ? <Button label={t('mobile.sampleTab')} onPress={() => router.push('/sample')} /> : null}
        {canLab ? (
          <View style={{ marginTop: canSample ? spacing.sm : 0 }}>
            <Button label={t('mobile.labTab')} variant="secondary" onPress={() => router.push('/lab')} />
          </View>
        ) : null}
        <Text style={styles.sectionText}>{t('mobile.webHint')}</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { borderRadius: radius.lg, padding: spacing.xl, paddingBottom: spacing.xl + 36, gap: spacing.xs, overflow: 'hidden', backgroundColor: colors.graphite900 },
  headerImage: { borderRadius: radius.lg },
  overline: { color: colors.amber400, fontSize: fontSize.sm, fontFamily: fonts.bodyMedium },
  greeting: { color: colors.white, fontSize: fontSize.xl, fontFamily: fonts.display },
  role: { color: colors.concrete300, fontSize: fontSize.sm, fontFamily: fonts.body },
  pill: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime400 },
  pillText: { color: colors.white, fontSize: fontSize.xs, fontFamily: fonts.bodyMedium },
  sectionHead: { gap: 4, marginTop: spacing.sm },
  sectionTitle: { fontSize: fontSize.lg, fontFamily: fonts.display, color: colors.graphite900 },
  kpis: { flexDirection: 'row', gap: spacing.sm },
  kpi: { flex: 1, backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: colors.concrete200 },
  kpiWarn: { borderColor: '#F59E0B', backgroundColor: '#FFFBEB' },
  kpiBad: { borderColor: '#EF4444', backgroundColor: '#FEF2F2' },
  kpiValue: { fontFamily: fonts.display, fontSize: fontSize.xl, color: colors.graphite900 },
  kpiLabel: { fontFamily: fonts.body, fontSize: fontSize.xs, color: colors.concrete500 },
  sectionText: { fontSize: fontSize.sm, fontFamily: fonts.body, color: colors.concrete500, lineHeight: 20 },
});
