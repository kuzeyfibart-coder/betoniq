import { colors, daysLeft, fonts, fontSize, radius, ROLE_LABELS, spacing } from '@betoniq/shared';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ImageBackground, StyleSheet, Text, View } from 'react-native';

import { Button, Notice, PhotoTile, Screen, StrengthCurve } from '@/components/ui';
import { photos } from '@/lib/photos';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';

/** Figures arrive with the quality modules; until then the tiles show what is coming. */
const UPCOMING = [
  { title: 'Bugünkü numuneler', hint: 'Numune modülü' },
  { title: 'Bu hafta kırılacak', hint: '7 / 28 günlük plan' },
  { title: 'Kalibrasyonu yaklaşan', hint: 'Cihaz yönetimi' },
  { title: 'Açık DÖF', hint: 'Kalite yönetimi' },
];

const MODULES = [
  { title: 'Numuneler', text: 'Döküm anında numune, kür ve kırım takvimi.', source: photos.cubes },
  { title: 'Laboratuvar', text: 'Kırım sonuçları ve cihaz kayıtları.', source: photos.concreteTemp },
  { title: 'Saha kontrol', text: 'Çökme, sıcaklık ve hava içeriği ölçümleri.', source: photos.bootsConcrete },
  { title: 'Uygunluk ve DÖF', text: 'Dayanım uygunluğu ve düzeltici faaliyetler.', source: photos.mixerChute },
];

export default function DashboardScreen() {
  const { session } = useAuth();
  const { activeCompany, subscription } = useCompany();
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
        {activeCompany ? <Text style={styles.role}>{ROLE_LABELS[activeCompany.role]}</Text> : null}
        {trialDays !== null ? (
          <View style={styles.pill}>
            <View style={styles.dot} />
            <Text style={styles.pillText}>{`Deneme: ${trialDays} gün kaldı`}</Text>
          </View>
        ) : null}
        <StrengthCurve />
      </ImageBackground>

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
          <View key={item.title} style={styles.kpi}>
            <Text style={styles.kpiValue}>—</Text>
            <Text style={styles.kpiTitle}>{item.title}</Text>
            <Text style={styles.kpiHint}>{`${item.hint} · yakında`}</Text>
          </View>
        ))}
      </View>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Kalite modülleri</Text>
        <Text style={styles.sectionText}>Sıradaki sürümlerde açılacak.</Text>
      </View>
      {MODULES.map((m) => (
        <PhotoTile key={m.title} source={m.source} title={m.title} text={m.text} tag="Yakında" />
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  kpi: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.concrete200,
    padding: spacing.lg,
    gap: 4,
  },
  kpiValue: { fontSize: fontSize.xxl, fontFamily: fonts.display, color: colors.concrete300 },
  kpiTitle: { fontSize: fontSize.sm, fontFamily: fonts.bodySemibold, color: colors.graphite800 },
  kpiHint: { fontSize: fontSize.xs, fontFamily: fonts.body, color: colors.concrete400 },
  sectionHead: { gap: 4, marginTop: spacing.sm },
  sectionTitle: { fontSize: fontSize.lg, fontFamily: fonts.display, color: colors.graphite900 },
  sectionText: { fontSize: fontSize.sm, fontFamily: fonts.body, color: colors.concrete500, lineHeight: 20 },
});
