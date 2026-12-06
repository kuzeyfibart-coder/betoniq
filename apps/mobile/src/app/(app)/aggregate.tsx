import { colors, fonts, fontSize, formatDate, radius, semantic, spacing } from '@betoniq/shared';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';

import { Button, Notice } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Row = {
  id: string;
  conformity: string;
  status: string;
  tested_at: string | null;
  created_at: string;
  aggregate_sources: { name: string } | null;
  test_methods: { name: string } | null;
};

/** "Agrega deneyleri": latest aggregate tests with their conformity (entering sieve data stays on the web panel). */
export default function AggregateScreen() {
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!activeCompany) return;
    const { data, error: err } = await requireSupabase()
      .from('aggregate_tests')
      .select('id, conformity, status, tested_at, created_at, aggregate_sources(name), test_methods(name)')
      .eq('company_id', activeCompany.company_id)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(100);
    setError(Boolean(err));
    setRows((data ?? []) as unknown as Row[]);
  }, [activeCompany]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        refreshing={false}
        onRefresh={load}
        ListHeaderComponent={
          <View style={styles.head}>
            <Text style={styles.intro}>{t('mobile.aggIntro')}</Text>
            {permissions.has('aggregate.write') ? (
              <View style={styles.actions}>
                <Button label={`+ ${t('aggregate.goAddAggregate')}`} onPress={() => router.push('/aggregate-new')} />
                <Button label={t('aggregate.sieveTitle')} variant="secondary" onPress={() => router.push('/aggregate-sieve')} />
                <Button label={t('aggregate.mbTitle')} variant="secondary" onPress={() => router.push('/aggregate-mb')} />
              </View>
            ) : null}
            {error ? <Notice tone="error">{t('aggregate.loadError')}</Notice> : null}
          </View>
        }
        ListEmptyComponent={rows === null ? <ActivityIndicator color={colors.amber500} style={styles.spin} /> : <Text style={styles.empty}>{t('mobile.aggEmpty')}</Text>}
        renderItem={({ item }) => {
          const bad = item.conformity === 'nonconforming';
          const ok = item.conformity === 'conforming';
          return (
            <View style={styles.card}>
              <View style={styles.top}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.aggregate_sources?.name ?? '—'}
                </Text>
                <View style={[styles.badge, ok && styles.badgeOk, bad && styles.badgeBad]}>
                  <Text style={[styles.badgeText, ok && styles.badgeTextOk, bad && styles.badgeTextBad]}>{t(`aggregate.conformity.${item.conformity}` as never)}</Text>
                </View>
              </View>
              <Text style={styles.meta}>
                {item.test_methods?.name ?? '—'} · {formatDate(locale, item.tested_at ?? item.created_at, 'short')}
              </Text>
              <Text style={styles.metaLight}>{t(`aggregate.status.${item.status}` as never)}</Text>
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
  actions: { gap: spacing.sm },
  intro: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted, lineHeight: 20 },
  spin: { marginTop: spacing.xl },
  empty: { textAlign: 'center', marginTop: spacing.xl, fontFamily: fonts.body, color: semantic.textMuted },
  card: { backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, padding: spacing.md, gap: 4 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.text },
  badge: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 3, backgroundColor: semantic.surfaceAlt },
  badgeOk: { backgroundColor: semantic.successSoft },
  badgeBad: { backgroundColor: semantic.dangerSoft },
  badgeText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs, color: semantic.textSoft },
  badgeTextOk: { color: semantic.success },
  badgeTextBad: { color: semantic.danger },
  meta: { fontFamily: fonts.bodyMedium, fontSize: fontSize.sm, color: semantic.textSoft },
  metaLight: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
});
