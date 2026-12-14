import { colors, fonts, fontSize, formatDate, radius, semantic, spacing } from '@betoniq/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChoiceChips } from '@/components/choice';
import { Button, Notice } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Row = { id: string; nc_no: string; title: string; severity: string; status: string; detected_at: string; conformity_group_key: string | null };
type Filter = 'open' | 'all';

const SEVERITY_COLOR: Record<string, string> = { minor: colors.concrete500, major: semantic.warning, critical: semantic.danger };

/** "DÖF": nonconformities, open ones first; opens the detail to follow the root cause and actions. */
export default function QualityList() {
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const [filter, setFilter] = useState<Filter>('open');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!activeCompany) return;
    let q = requireSupabase()
      .from('nonconformities')
      .select('id, nc_no, title, severity, status, detected_at, conformity_group_key')
      .eq('company_id', activeCompany.company_id)
      .is('deleted_at', null)
      .order('detected_at', { ascending: false })
      .limit(200);
    if (filter === 'open') q = q.not('status', 'in', '(closed,cancelled)');
    const { data, error: err } = await q;
    setError(Boolean(err));
    setRows((data ?? []) as Row[]);
  }, [activeCompany, filter]);

  // Reload whenever the filter changes or the screen comes back (after a status change).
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
            <ChoiceChips
              value={filter}
              onChange={(v) => {
                setRows(null);
                setFilter(v);
              }}
              options={[
                { value: 'open', label: t('quality.statOpen') },
                { value: 'all', label: t('mobile.pickerAll') },
              ]}
            />
            {permissions.has('quality.write') ? <Button label={t('quality.open')} onPress={() => router.push('/quality-new')} /> : null}
            {error ? <Notice tone="error">{t('quality.loadError')}</Notice> : null}
          </View>
        }
        ListEmptyComponent={rows === null ? <ActivityIndicator color={colors.amber500} style={styles.spin} /> : <Text style={styles.empty}>{t('quality.empty')}</Text>}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/quality-detail', params: { id: item.id } })} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
            <View style={styles.top}>
              <Text style={styles.no}>{item.nc_no}</Text>
              <Text style={styles.date}>{formatDate(locale, item.detected_at, 'short')}</Text>
            </View>
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
            <View style={styles.badges}>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{t(`quality.status.${item.status}` as never)}</Text>
              </View>
              <Text style={[styles.sev, { color: SEVERITY_COLOR[item.severity] ?? colors.concrete500 }]}>{t(`quality.severity.${item.severity}` as never)}</Text>
              {item.conformity_group_key ? (
                <View style={styles.autoBadge}>
                  <Text style={styles.autoText}>{t('quality.auto')}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: semantic.background },
  list: { padding: spacing.lg, gap: spacing.sm },
  head: { gap: spacing.md, marginBottom: spacing.sm },
  spin: { marginTop: spacing.xl },
  empty: { textAlign: 'center', marginTop: spacing.xl, fontFamily: fonts.body, color: semantic.textMuted },
  card: { backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, padding: spacing.md, gap: 4 },
  cardPressed: { backgroundColor: semantic.surfaceAlt },
  top: { flexDirection: 'row', justifyContent: 'space-between' },
  no: { fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.text },
  date: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  title: { fontFamily: fonts.bodyMedium, fontSize: fontSize.md, color: semantic.text },
  badges: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 2 },
  badge: { backgroundColor: semantic.accentSoft, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  badgeText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs, color: semantic.link },
  sev: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs },
  autoBadge: { backgroundColor: semantic.warningSoft, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2 },
  autoText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs, color: semantic.warning },
});
