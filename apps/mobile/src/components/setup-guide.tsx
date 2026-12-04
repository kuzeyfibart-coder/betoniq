import { colors, fonts, fontSize, radius, spacing, semantic } from '@betoniq/shared';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { requireSupabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';
import { useT } from '@/providers/i18n-provider';

import { Icons } from './icons';

type Step = { title: string; hint: string; done: boolean; onPress?: () => void };

function Ring({ done, total }: { done: number; total: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const pct = total === 0 ? 0 : done / total;
  return (
    <View style={styles.ring}>
      <Svg width={64} height={64} viewBox="0 0 64 64" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx="32" cy="32" r={r} stroke={semantic.surfacePressed} strokeWidth={6} fill="none" />
        <Circle
          cx="32"
          cy="32"
          r={r}
          stroke={pct === 1 ? semantic.highlight : colors.amber500}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c}`}
          strokeDashoffset={c * (1 - pct)}
        />
      </Svg>
      <Text style={styles.ringText}>
        {done}
        <Text style={styles.ringTotal}>/{total}</Text>
      </Text>
    </View>
  );
}

/**
 * Set-up checklist from the company's real data. Company-level steps are
 * completed in the web panel; the profile step opens the Profile tab.
 */
export function SetupGuide() {
  const { session } = useAuth();
  const { activeCompany, subscription } = useCompany();
  const t = useT();
  const [data, setData] = useState<{ phone: boolean; logo: boolean; report: boolean; profile: boolean } | null>(null);

  useEffect(() => {
    const companyId = activeCompany?.company_id;
    const userId = session?.user.id;
    if (!companyId || !userId) return;
    let cancelled = false;
    const supabase = requireSupabase();
    void Promise.all([
      supabase.from('company_settings').select('logo_path, phone, address, report_title').eq('company_id', companyId).single(),
      supabase.from('profiles').select('full_name, job_title').eq('id', userId).single(),
    ]).then(([{ data: s }, { data: p }]) => {
      if (cancelled) return;
      setData({
        phone: Boolean(s?.phone || s?.address),
        logo: Boolean(s?.logo_path),
        report: Boolean(s?.report_title),
        profile: Boolean(p?.full_name && p?.job_title),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [activeCompany?.company_id, session?.user.id]);

  if (!data || activeCompany?.is_demo) return null;
  const web = t('setup.webDoes');
  const steps: Step[] = [
    { title: t('mobile.setupContact'), hint: web, done: data.phone },
    { title: t('mobile.setupLogo'), hint: web, done: data.logo },
    { title: t('mobile.setupReport'), hint: web, done: data.report },
    { title: t('mobile.setupPlants'), hint: web, done: Number(subscription?.active_plants ?? 0) > 0 },
    { title: t('mobile.setupTeam'), hint: web, done: Number(subscription?.members ?? 0) > 1 },
    { title: t('mobile.setupProfile'), hint: t('mobile.setupProfileHint'), done: data.profile, onPress: () => router.push('/profile') },
  ];
  const done = steps.filter((s) => s.done).length;
  const complete = done === steps.length;
  // Once everything is set up the guide steps aside (the web panel does the same).
  if (complete) return null;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Ring done={done} total={steps.length} />
        <View style={styles.headText}>
          <Text style={styles.title}>{complete ? t('setup.titleDone') : t('setup.title')}</Text>
          <Text style={styles.subtitle}>{complete ? t('setup.introDone') : t('mobile.setupIntro')}</Text>
        </View>
      </View>
      {complete ? null : (
        <View style={styles.list}>
          {steps.map((s) => {
            const body = (
              <>
                <View style={[styles.dot, s.done && styles.dotDone]}>{s.done ? <Icons.check size={14} color={colors.graphite950} /> : null}</View>
                <View style={styles.stepText}>
                  <Text style={[styles.stepTitle, s.done && styles.stepTitleDone]}>{s.title}</Text>
                  {!s.done ? <Text style={styles.stepHint}>{s.hint}</Text> : null}
                </View>
                {!s.done && s.onPress ? <Icons.arrowRight size={16} color={colors.concrete400} /> : null}
              </>
            );
            return !s.done && s.onPress ? (
              <Pressable key={s.title} accessibilityRole="button" onPress={s.onPress} style={styles.step}>
                {body}
              </Pressable>
            ) : (
              <View key={s.title} style={styles.step}>
                {body}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, padding: spacing.lg, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headText: { flex: 1, gap: 2 },
  title: { fontSize: fontSize.lg, fontFamily: fonts.display, color: semantic.text },
  subtitle: { fontSize: fontSize.sm, fontFamily: fonts.body, color: semantic.textMuted },
  ring: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  ringText: { position: 'absolute', fontSize: fontSize.lg, fontFamily: fonts.display, color: semantic.text },
  ringTotal: { fontSize: fontSize.sm, fontFamily: fonts.bodyMedium, color: semantic.textMuted },
  list: { gap: spacing.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 6 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: semantic.border, alignItems: 'center', justifyContent: 'center' },
  dotDone: { backgroundColor: colors.amber500, borderColor: colors.amber500 },
  stepText: { flex: 1 },
  stepTitle: { fontSize: fontSize.sm, fontFamily: fonts.bodySemibold, color: semantic.text },
  stepTitleDone: { color: semantic.textMuted, textDecorationLine: 'line-through' },
  stepHint: { fontSize: fontSize.xs, fontFamily: fonts.body, color: semantic.textMuted },
});
