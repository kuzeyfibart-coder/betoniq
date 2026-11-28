import { colors, daysLeft, fontSize, radius, ROLE_LABELS, spacing } from '@betoniq/shared';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, Button, Card, Muted, Notice, Screen } from '@/components/ui';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';

/** Milestone 01: dashboard placeholder. Real figures arrive with the quality modules. */
const UPCOMING = [
  { title: 'Bugünkü numuneler', hint: 'Numune kayıt modülü' },
  { title: 'Bekleyen deneyler', hint: '7 / 28 günlük kırım planı' },
  { title: 'Kalibrasyonu yaklaşan cihazlar', hint: 'Cihaz yönetimi' },
  { title: 'Açık uygunsuzluklar (DÖF)', hint: 'Kalite yönetimi' },
];

export default function DashboardScreen() {
  const { session } = useAuth();
  const { activeCompany, subscription } = useCompany();
  const trialDays = subscription?.status === 'trialing' ? daysLeft(subscription.trial_ends_at) : null;
  const name = (session?.user.user_metadata?.full_name as string | undefined) ?? session?.user.email ?? '';

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.overline}>{activeCompany?.display_name ?? activeCompany?.company_name}</Text>
        <Text style={styles.greeting}>Merhaba{name ? `, ${name}` : ''}</Text>
        {activeCompany ? <Text style={styles.role}>{ROLE_LABELS[activeCompany.role]}</Text> : null}
      </View>

      {subscription && !subscription.writable ? (
        <Notice tone="error">Salt okunur mod: aboneliğin süresi doldu. Kayıtları görüntüleyebilirsiniz, yeni kayıt girilemez.</Notice>
      ) : trialDays !== null && trialDays <= 7 ? (
        <Notice tone="info">{`Deneme sürenizin bitmesine ${trialDays} gün kaldı.`}</Notice>
      ) : null}
      {activeCompany?.role === 'company_admin' && subscription ? (
        <Button label="Abonelik" variant="secondary" onPress={() => router.push('/subscription')} />
      ) : null}

      <View style={styles.grid}>
        {UPCOMING.map((item) => (
          <View key={item.title} style={styles.tile}>
            <Text style={styles.tileValue}>—</Text>
            <Text style={styles.tileTitle}>{item.title}</Text>
            <Badge>Yakında</Badge>
          </View>
        ))}
      </View>

      <Card>
        <Text style={styles.cardTitle}>Altyapı hazır</Text>
        <Muted>
          Oturum, şirket seçimi ve yetkilendirme altyapısı aktif. Numune, laboratuvar, agrega, saha kontrol ve DÖF modülleri sonraki
          sürümlerde bu panele eklenecek.
        </Muted>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.graphite900,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.xs,
    borderLeftWidth: 4,
    borderLeftColor: colors.amber500,
  },
  overline: { color: colors.amber400, fontSize: fontSize.xs, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' },
  greeting: { color: colors.white, fontSize: fontSize.xl, fontWeight: '700' },
  role: { color: colors.concrete400, fontSize: fontSize.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.concrete200,
    padding: spacing.lg,
    gap: spacing.sm,
    minHeight: 120,
  },
  tileValue: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.concrete300 },
  tileTitle: { fontSize: fontSize.sm, fontWeight: '600', color: colors.graphite800 },
  cardTitle: { fontSize: fontSize.md, fontWeight: '700', color: colors.graphite900 },
});
