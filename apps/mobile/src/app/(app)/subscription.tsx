import { colors, daysLeft, fonts, fontSize, PLAN_LABELS, spacing, SUBSCRIPTION_STATUS_LABELS } from '@betoniq/shared';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Muted, Notice, PhotoBand, Screen } from '@/components/ui';
import { photos } from '@/lib/photos';
import { useCompany } from '@/providers/company-provider';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

function fmt(date: string | null): string {
  return date ? new Date(date).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
}

/**
 * Subscription status. In-store purchase (Google Play / App Store) is added in
 * Milestone 03; until then the button is disabled.
 */
export default function SubscriptionScreen() {
  const { subscription: s, activeCompany } = useCompany();
  if (!s) {
    return (
      <Screen>
        <Notice tone="error">Abonelik bilgisi bulunamadı.</Notice>
      </Screen>
    );
  }
  const isAdmin = activeCompany?.role === 'company_admin';
  const trialing = s.status === 'trialing';

  return (
    <Screen>
      <PhotoBand
        source={photos.pumpSunset}
        title="Abonelik"
        subtitle="Abonelik şirkete bağlanır; bütün ekibiniz web ve mobilde kullanır."
        stats={[
          { label: 'Plan', value: PLAN_LABELS[s.plan] ?? s.plan },
          trialing
            ? { label: 'Denemede kalan', value: daysLeft(s.trial_ends_at), suffix: 'gün' }
            : { label: 'Dönem sonu', value: fmt(s.current_period_end) },
        ]}
      />
      {!s.writable ? (
        <Notice tone="error">Aboneliğinizin süresi doldu. Kayıtlarınızı görüntüleyebilirsiniz; yeni kayıt girilemez.</Notice>
      ) : null}
      <Card>
        <Row label="Plan" value={PLAN_LABELS[s.plan] ?? s.plan} />
        <Row label="Durum" value={SUBSCRIPTION_STATUS_LABELS[s.status] ?? s.status} />
        <Row
          label={trialing ? 'Deneme bitişi' : 'Dönem sonu'}
          value={`${fmt(trialing ? s.trial_ends_at : s.current_period_end)}${trialing ? ` (${daysLeft(s.trial_ends_at)} gün)` : ''}`}
        />
        <Row label="Aktif tesis" value={`${s.active_plants} / ${s.max_plants ?? 'Sınırsız'}`} />
        <Row label="Kullanıcı" value={`${s.members} / ${s.max_members ?? 'Sınırsız'}`} />
      </Card>
      {isAdmin ? (
        <Card>
          <Text style={styles.heading}>Abone ol</Text>
          <Muted>Abonelik Google Play / App Store üzerinden alınır ve şirketinize bağlanır. Uygulama içi satın alma yakında açılacak.</Muted>
          <Button label="Abone ol (yakında)" onPress={() => undefined} disabled />
        </Card>
      ) : (
        <Muted>Aboneliği şirket yöneticiniz yönetir.</Muted>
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
