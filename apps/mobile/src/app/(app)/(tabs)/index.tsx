import { colors, daysLeft, fonts, fontSize, radius, spacing, type MessageKey } from '@betoniq/shared';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ImageBackground, StyleSheet, Text, View } from 'react-native';

import { Icons } from '@/components/icons';
import { SetupGuide } from '@/components/setup-guide';
import { Button, Notice, PhotoTile, Screen, StrengthCurve } from '@/components/ui';
import { photos } from '@/lib/photos';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';
import { useT } from '@/providers/i18n-provider';

const MODULES = [
  { title: 'dashboard.moduleSamples' as MessageKey, text: 'mobile.moduleSamplesText' as MessageKey, source: photos.cubes, icon: Icons.sample },
  { title: 'dashboard.moduleLab' as MessageKey, text: 'mobile.moduleLabText' as MessageKey, source: photos.concreteTemp, icon: Icons.lab },
  { title: 'dashboard.moduleField' as MessageKey, text: 'mobile.moduleFieldText' as MessageKey, source: photos.bootsConcrete, icon: Icons.field },
  { title: 'dashboard.moduleQuality' as MessageKey, text: 'mobile.moduleQualityText' as MessageKey, source: photos.mixerChute, icon: Icons.quality },
];

export default function DashboardScreen() {
  const { session } = useAuth();
  const { activeCompany, subscription } = useCompany();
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
        <Text style={styles.greeting}>Merhaba{name ? `, ${name}` : ''}</Text>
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
        <Text style={styles.sectionTitle}>{t('dashboard.modulesTitle')}</Text>
        <Text style={styles.sectionText}>{t('dashboard.modulesIntro')}</Text>
      </View>
      {MODULES.map((m) => (
        <PhotoTile key={m.title} source={m.source} title={t(m.title)} text={t(m.text)} tag={t('common.soon')} icon={<m.icon size={22} />} />
      ))}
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
  sectionText: { fontSize: fontSize.sm, fontFamily: fonts.body, color: colors.concrete500, lineHeight: 20 },
});
