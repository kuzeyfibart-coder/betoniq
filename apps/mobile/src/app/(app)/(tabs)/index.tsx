import { colors, daysLeft, fonts, fontSize, radius, spacing, semantic } from '@betoniq/shared';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';

import { DemoBanner, DemoOffer } from '@/components/demo-offer';
import { PendingSync } from '@/components/offline-sync';
import { SetupGuide } from '@/components/setup-guide';
import { OutlineText } from '@/components/outline-text';
import { Notice, Screen, StrengthCurve } from '@/components/ui';
import { awaitingDecision, fetchDecisions, fetchVolumes } from '@/lib/conformity-data';
import { requireSupabase } from '@/lib/supabase';
import { photos } from '@/lib/photos';
import { useFocusTick } from '@/lib/use-focus-tick';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';
import { useT } from '@/providers/i18n-provider';

type Today = { dueToday: number; late: number; openNc: number; autoNc: number; awaiting: number | null };

export default function DashboardScreen() {
  const { session } = useAuth();
  const { activeCompany, companies, subscription, permissions } = useCompany();
  const [today, setToday] = useState<Today | null>(null);
  const focusTick = useFocusTick();
  const canSample = permissions.has('samples.write');
  const canLab = permissions.has('lab.write') || permissions.has('lab.approve');
  const canQuality = permissions.has('quality.write');
  const canApprove = permissions.has('lab.approve');

  const fetchToday = useCallback(async (): Promise<Today | null> => {
    if (!activeCompany) return null;
    const sb = requireSupabase();
    const day = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
    const [{ data: due }, { count }, { count: autoCount }, awaiting] = await Promise.all([
      // Computed in the database: complete however many samples exist.
      sb.rpc('due_sample_groups', { p_company_id: activeCompany.company_id, p_until: day }),
      sb
        .from('nonconformities')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', activeCompany.company_id)
        .is('deleted_at', null)
        .not('status', 'in', '(closed,cancelled)'),
      // Open records that the system opened itself after a "nonconforming" decision.
      sb
        .from('nonconformities')
        .select('id', { count: 'exact', head: true })
        .eq('company_id', activeCompany.company_id)
        .is('deleted_at', null)
        .not('conformity_group_key', 'is', null)
        .not('status', 'in', '(closed,cancelled)'),
      // Only approvers see (and pay for) the volumes waiting for a decision.
      canApprove
        ? Promise.all([fetchVolumes(activeCompany.company_id), fetchDecisions(activeCompany.company_id)]).then(([v, d]) => (v && d ? awaitingDecision(v, d).length : null))
        : Promise.resolve(null),
    ]);
    const dues = (due ?? []).map((g) => g.due_on);
    return { dueToday: dues.filter((d) => d === day).length, late: dues.filter((d) => d < day).length, openNc: count ?? 0, autoNc: autoCount ?? 0, awaiting };
  }, [activeCompany, canApprove]);

  useEffect(() => {
    let alive = true;
    fetchToday().then((v) => {
      if (alive) setToday(v);
    });
    return () => {
      alive = false;
    };
  }, [fetchToday, focusTick]);
  const [sampleCount, setSampleCount] = useState<number | null>(null);
  const companyId = activeCompany?.company_id;
  useEffect(() => {
    if (!companyId) return;
    let alive = true;
    requireSupabase()
      .from('samples')
      .select('id', { count: 'exact', head: true })
      .eq('company_id', companyId)
      .is('deleted_at', null)
      .then(({ count }) => {
        if (alive) setSampleCount(count ?? 0);
      });
    return () => {
      alive = false;
    };
  }, [companyId, focusTick]);
  const t = useT();
  const trialDays = subscription?.status === 'trialing' ? daysLeft(subscription.trial_ends_at) : null;
  const userId = session?.user.id;
  const [profileName, setProfileName] = useState<string | null>(null);
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    requireSupabase()
      .from('profiles')
      .select('full_name')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (alive) setProfileName(data?.full_name?.trim() || null);
      });
    return () => {
      alive = false;
    };
  }, [userId]);
  const name =
    profileName ?? (session?.user.user_metadata?.full_name as string | undefined) ?? session?.user.email ?? '';

  return (
    <Screen>
      <ImageBackground source={photos.pourRebar} resizeMode="cover" style={styles.header} imageStyle={styles.headerImage}>
        <LinearGradient
          colors={['rgba(23,33,38,0.97)', 'rgba(23,33,38,0.80)', 'rgba(23,33,38,0.35)']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[StyleSheet.absoluteFill, styles.headerImage]}
        />
        <Text style={styles.overline}>{activeCompany?.display_name ?? activeCompany?.company_name}</Text>
        {name ? (
          <Text style={styles.greeting} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {name}
          </Text>
        ) : null}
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

      <PendingSync />
      <DemoBanner />
      {sampleCount === 0 && !activeCompany?.is_demo && !companies.some((c) => c.is_demo) ? <DemoOffer /> : null}

      <SetupGuide />

      <View style={styles.sectionHead}>
        <OutlineText style={styles.sectionTitle}>{t('today.title')}</OutlineText>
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
          <Pressable accessibilityRole="button" onPress={() => router.push('/quality')} style={[styles.kpi, (today?.openNc ?? 0) > 0 && styles.kpiWarn]}>
            <Text style={styles.kpiValue}>{today?.openNc ?? '—'}</Text>
            <Text style={styles.kpiLabel}>{t('today.kpiNc')}</Text>
          </Pressable>
        ) : null}
      </View>
      {canApprove && today?.awaiting != null ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/conformity')} style={[styles.alert, today.awaiting > 0 && styles.kpiWarn]}>
          <Text style={styles.alertValue}>{today.awaiting}</Text>
          <Text style={styles.alertLabel}>{t('mobile.confKpi')}</Text>
          <Text style={styles.moduleChevron}>›</Text>
        </Pressable>
      ) : null}
      {canQuality && (today?.autoNc ?? 0) > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/quality')} style={[styles.alert, styles.kpiBad]}>
          <Text style={styles.alertValue}>{today?.autoNc}</Text>
          <Text style={styles.alertLabel}>{t('mobile.autoNcKpi')}</Text>
          <Text style={styles.moduleChevron}>›</Text>
        </Pressable>
      ) : null}

      <View style={styles.sectionHead}>
        <OutlineText style={styles.sectionTitle}>{t('mobile.moreTitle')}</OutlineText>
      </View>
      <View style={styles.modules}>
        {(
          [
            ['mobile.moreSamples', '/samples'],
            ['mobile.moreQuality', '/quality'],
            ['mobile.moreConformity', '/conformity'],
            ['mobile.moreAggregate', '/aggregate'],
            ['mobile.moreReports', '/reports'],
          ] as const
        ).map(([label, href], i) => (
          <Pressable key={href} accessibilityRole="button" onPress={() => router.push(href)} style={({ pressed }) => [styles.module, i > 0 && styles.moduleBorder, pressed && styles.modulePressed]}>
            <Text style={styles.moduleText}>{t(label)}</Text>
            <Text style={styles.moduleChevron}>›</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.sectionText}>{t('mobile.webHint')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { borderRadius: radius.lg, padding: spacing.xl, paddingBottom: spacing.xl + 36, gap: spacing.xs, overflow: 'hidden', backgroundColor: colors.graphite900 },
  headerImage: { borderRadius: radius.lg },
  overline: { color: colors.amber400, fontSize: fontSize.sm, fontFamily: fonts.bodyMedium },
  greeting: { fontSize: fontSize.xl, fontFamily: fonts.display, color: colors.amber500 },
  role: { color: semantic.textMuted, fontSize: fontSize.sm, fontFamily: fonts.body },
  pill: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: 'rgba(247,235,212,0.12)',
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: semantic.highlight },
  pillText: { color: semantic.text, fontSize: fontSize.xs, fontFamily: fonts.bodyMedium },
  sectionHead: { gap: 4, marginTop: spacing.sm },
  sectionTitle: { fontSize: fontSize.xl, fontFamily: fonts.display },
  kpis: { flexDirection: 'row', gap: spacing.sm },
  kpi: { flex: 1, backgroundColor: semantic.surface, borderRadius: radius.lg, padding: spacing.md, borderWidth: 1, borderColor: semantic.border },
  kpiWarn: { borderColor: '#F59E0B', backgroundColor: semantic.warningSoft },
  kpiBad: { borderColor: '#EF4444', backgroundColor: semantic.dangerSoft },
  kpiValue: { fontFamily: fonts.display, fontSize: fontSize.xl, color: semantic.text },
  kpiLabel: { fontFamily: fonts.body, fontSize: fontSize.xs, color: semantic.textMuted },
  alert: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, paddingHorizontal: spacing.lg },
  alertValue: { fontFamily: fonts.display, fontSize: fontSize.xl, color: semantic.text },
  alertLabel: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: fontSize.md, color: semantic.text },
  modules: { backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, overflow: 'hidden' },
  module: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg },
  moduleBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: semantic.border },
  modulePressed: { backgroundColor: semantic.surfaceAlt },
  moduleText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.md, color: semantic.text },
  moduleChevron: { fontFamily: fonts.display, fontSize: fontSize.xl, color: semantic.textMuted },
  sectionText: { fontSize: fontSize.sm, fontFamily: fonts.body, color: semantic.textMuted, lineHeight: 20 },
});
