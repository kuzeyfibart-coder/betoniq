import { colors, daysLeft, fonts, fontSize, formatDate, spacing } from '@betoniq/shared';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Muted, Notice, PhotoBand, Screen } from '@/components/ui';
import { photos } from '@/lib/photos';
import { useI18n } from '@/providers/i18n-provider';
import { useCompany } from '@/providers/company-provider';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}


/**
 * Subscription status. In-store purchase (Google Play / App Store) is added in
 * Milestone 03; until then the button is disabled.
 */
export default function SubscriptionScreen() {
  const { subscription: s, activeCompany } = useCompany();
  const { t, locale } = useI18n();
  const fmt = (date: string | null) => formatDate(locale, date);
  if (!s) {
    return (
      <Screen>
        <Notice tone="error">{t('subscription.notFound')}</Notice>
      </Screen>
    );
  }
  const isAdmin = activeCompany?.role === 'company_admin';
  const trialing = s.status === 'trialing';
  const planLabel = t(`plans.${s.plan as 'trial' | 'plant_1' | 'plant_3' | 'unlimited'}`);

  return (
    <Screen>
      <PhotoBand
        source={photos.pumpSunset}
        title={t('subscription.title')}
        subtitle={t('mobile.subscriptionIntro')}
        stats={[
          { label: t('subscription.statPlan'), value: planLabel },
          trialing
            ? { label: t('subscription.statTrialLeft'), value: daysLeft(s.trial_ends_at), suffix: t('subscription.daysUnit') }
            : { label: t('subscription.statPeriodEnd'), value: fmt(s.current_period_end) },
        ]}
      />
      {!s.writable ? (
        <Notice tone="error">{t('mobile.expiredNotice')}</Notice>
      ) : null}
      <Card>
        <Row label={t('subscription.statPlan')} value={planLabel} />
        <Row label={t('mobile.status')} value={t(`subscriptionStatus.${s.status as 'trialing' | 'active' | 'past_due' | 'canceled' | 'expired'}`)} />
        <Row
          label={trialing ? t('mobile.trialEnd') : t('subscription.statPeriodEnd')}
          value={`${fmt(trialing ? s.trial_ends_at : s.current_period_end)}${trialing ? ` (${t('common.days', { count: daysLeft(s.trial_ends_at) })})` : ''}`}
        />
        <Row label={t('subscription.activePlants')} value={`${s.active_plants} / ${s.max_plants ?? t('common.unlimited')}`} />
        <Row label={t('mobile.users')} value={`${s.members} / ${s.max_members ?? t('common.unlimited')}`} />
      </Card>
      {isAdmin ? (
        <Card>
          <Text style={styles.heading}>{t('mobile.subscribeTitle')}</Text>
          <Muted>{t('mobile.subscribeText')}</Muted>
          <Button label={t('mobile.subscribeSoon')} onPress={() => undefined} disabled />
        </Card>
      ) : (
        <Muted>{t('mobile.adminManages')}</Muted>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: fontSize.md, fontFamily: fonts.display, color: colors.graphite900 },
  row: { gap: 2, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.concrete100 },
  label: { fontSize: fontSize.xs, color: colors.concrete400, fontFamily: fonts.body },
  value: { fontSize: fontSize.md, color: colors.graphite900, fontFamily: fonts.bodySemibold },
});
