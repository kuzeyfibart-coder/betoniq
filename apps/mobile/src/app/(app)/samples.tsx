import { colors, fonts, fontSize, formatDate, radius, semantic, spacing } from '@betoniq/shared';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Notice } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useFocusTick } from '@/lib/use-focus-tick';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

const PAGE = 30;

type Row = {
  id: string;
  sample_no: string;
  concrete_class: string | null;
  site_name: string | null;
  customer_name: string | null;
  status: string;
  sampled_at: string;
};

/** Commas, parentheses and wildcards would break the PostgREST filter text. */
const clean = (s: string) => s.trim().replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ');

/** "Numune geçmişi": every sample of the company, newest first, searchable. */
export default function SamplesHistory() {
  const { activeCompany } = useCompany();
  const { t, locale } = useI18n();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const seq = useRef(0);
  const focusTick = useFocusTick();

  const load = useCallback(
    async (text: string, from: number) => {
      if (!activeCompany) return;
      const mine = ++seq.current;
      setLoading(true);
      let query = requireSupabase()
        .from('samples')
        .select('id, sample_no, concrete_class, site_name, customer_name, status, sampled_at')
        .eq('company_id', activeCompany.company_id)
        .is('deleted_at', null)
        .order('sampled_at', { ascending: false })
        .range(from, from + PAGE);
      const s = clean(text);
      if (s) query = query.or(`sample_no.ilike.%${s}%,site_name.ilike.%${s}%,customer_name.ilike.%${s}%`);
      const { data, error: err } = await query;
      if (mine !== seq.current) return; // a newer search replaced this one
      setLoading(false);
      if (err) return setError(true);
      setError(false);
      const got = (data ?? []) as Row[];
      setMore(got.length > PAGE);
      const page = got.slice(0, PAGE);
      setRows((prev) => (from === 0 ? page : [...prev, ...page]));
    },
    [activeCompany],
  );

  // Search as the user types, after a short pause.
  useEffect(() => {
    const id = setTimeout(() => load(q, 0), q ? 300 : 0);
    return () => clearTimeout(id);
  }, [q, load, focusTick]);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <View style={styles.searchWrap}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t('mobile.historySearch')}
          placeholderTextColor={semantic.textMuted}
          autoCorrect={false}
          returnKeyType="search"
          style={styles.search}
        />
      </View>
      {error ? (
        <View style={styles.pad}>
          <Notice tone="error">{t('mobile.historyLoadError')}</Notice>
        </View>
      ) : null}
      <FlatList
        data={rows}
        keyExtractor={(r) => r.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        refreshing={loading && rows.length > 0}
        onRefresh={() => load(q, 0)}
        ListEmptyComponent={
          loading ? <ActivityIndicator color={colors.amber500} style={styles.spin} /> : error ? <View /> : <Text style={styles.empty}>{t('mobile.historyEmpty')}</Text>
        }
        ListFooterComponent={
          more ? (
            <Pressable accessibilityRole="button" onPress={() => load(q, rows.length)} style={styles.moreBtn} disabled={loading}>
              <Text style={styles.moreText}>{loading ? '…' : t('mobile.historyMore')}</Text>
            </Pressable>
          ) : (
            <View />
          )
        }
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/sample-detail', params: { id: item.id } })} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
            <View style={styles.top}>
              <Text style={styles.no}>{item.sample_no}</Text>
              <Text style={styles.date}>{formatDate(locale, item.sampled_at, 'short')}</Text>
            </View>
            <Text style={styles.meta} numberOfLines={1}>
              {[item.site_name, item.concrete_class].filter(Boolean).join(' · ') || '—'}
            </Text>
            {item.customer_name ? (
              <Text style={styles.metaLight} numberOfLines={1}>
                {item.customer_name}
              </Text>
            ) : null}
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t(`samples.status.${item.status}` as never)}</Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: semantic.background },
  searchWrap: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  search: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: semantic.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: fontSize.md,
    fontFamily: fonts.body,
    color: semantic.text,
    backgroundColor: semantic.surface,
  },
  pad: { paddingHorizontal: spacing.lg },
  list: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.sm },
  spin: { marginTop: spacing.xl },
  empty: { textAlign: 'center', marginTop: spacing.xl, fontFamily: fonts.body, color: semantic.textMuted },
  card: { backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, padding: spacing.md, gap: 4 },
  cardPressed: { backgroundColor: semantic.surfaceAlt },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  no: { fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.text },
  date: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  meta: { fontFamily: fonts.bodyMedium, fontSize: fontSize.sm, color: semantic.textSoft },
  metaLight: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  badge: { alignSelf: 'flex-start', backgroundColor: semantic.accentSoft, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 2, marginTop: 2 },
  badgeText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs, color: semantic.link },
  moreBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: semantic.border, backgroundColor: semantic.surface },
  moreText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.md, color: semantic.text },
});
