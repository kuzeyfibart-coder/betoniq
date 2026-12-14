import { airTestApplicable, checkAmbientTemperature, CONSISTENCY_CLASSES, consistencyKind, roundAir, roundSlump } from '@betoniq/calculations';
import { colors, fonts, fontSize, spacing, friendlyError, semantic } from '@betoniq/shared';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { PickerField } from '@/components/picker';
import { Button, Card, Muted, Notice, Screen, TextField, Title } from '@/components/ui';
import { enqueue, isNetworkError } from '@/lib/offline-queue';
import { useFocusTick } from '@/lib/use-focus-tick';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

const CLASSES = ['C20/25', 'C25/30', 'C30/37', 'C35/45', 'C40/50', 'C45/55', 'C50/60'];
const SLUMP: string[] = [...CONSISTENCY_CLASSES];
const CURING = ['water_tank', 'moist_room', 'field', 'other'] as const;

const num = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const isTime = (v: string) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** One horizontally scrolling row, so a long list of saved names never grows the form downwards. */
function ChipRow({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chipRow} contentContainerStyle={styles.chipRowContent}>
      {options.map((o) => (
        <Pressable
          key={o}
          accessibilityRole="button"
          accessibilityState={{ selected: value === o }}
          onPress={() => onChange(value === o ? '' : o)}
          style={[styles.chip, value === o && styles.chipOn]}
        >
          <Text style={[styles.chipText, value === o && styles.chipTextOn]}>{o}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

type Recent = { id: string; sample_no: string; concrete_class: string | null; site_name: string | null; sampled_at: string };

/** "Numune al": the site technician registers a sample with fresh concrete readings. */
export default function SampleScreen() {
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const empty = { plate: '', dep: '', arr: '', site: '', customer: '', note: '', element: '', slump: '', flow: '', ctemp: '', atemp: '', air: '' };
  const emptyPlan = [{ age: '7', count: '3' }, { age: '28', count: '3' }];
  const [f, setF] = useState(empty);
  // Cube plan: one row per test age (7 and 28 days by default; other ages can be added).
  const [plan, setPlan] = useState(emptyPlan);
  const setRow = (i: number, k: 'age' | 'count', v: string) => setPlan((p) => p.map((r, j) => (j === i ? { ...r, [k]: v.replace(/\D/g, '') } : r)));
  const [cls, setCls] = useState('C30/37');
  const [slumpClass, setSlumpClass] = useState('S4');
  const [curing, setCuring] = useState<(typeof CURING)[number]>('water_tank');
  const showFlow = ['flow', 'slump_flow'].includes(consistencyKind(slumpClass) ?? '');
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const focusTick = useFocusTick();
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [recent, setRecent] = useState<Recent[]>([]);
  const set = (k: keyof typeof empty) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const fetchRecent = useCallback(async (): Promise<Recent[]> => {
    if (!activeCompany) return [];
    const { data } = await requireSupabase()
      .from('samples')
      .select('id, sample_no, concrete_class, site_name, sampled_at')
      .eq('company_id', activeCompany.company_id)
      .is('deleted_at', null)
      .order('sampled_at', { ascending: false })
      .limit(5);
    return (data ?? []) as Recent[];
  }, [activeCompany]);

  useEffect(() => {
    let alive = true;
    fetchRecent().then((r) => {
      if (alive) setRecent(r);
    });
    return () => {
      alive = false;
    };
  }, [fetchRecent, focusTick]);

  // Saved customers and their sites, in a searchable list (a company can have dozens of customers).
  const [directory, setDirectory] = useState<{ name: string; sites: string[] }[]>([]);
  const [recentPairs, setRecentPairs] = useState<{ customer: string; site: string | null }[]>([]);
  const loadDirectory = useCallback(async () => {
    if (!activeCompany) return;
    const sb = requireSupabase();
    const [{ data: cs }, { data: ps }, { data: ss }] = await Promise.all([
      sb.from('customers').select('id, name').eq('company_id', activeCompany.company_id).eq('is_active', true).is('deleted_at', null).order('name').limit(1000),
      sb.from('projects').select('customer_id, name').eq('company_id', activeCompany.company_id).is('deleted_at', null).order('name').limit(2000),
      sb
        .from('samples')
        .select('customer_name, site_name')
        .eq('company_id', activeCompany.company_id)
        .is('deleted_at', null)
        .not('customer_name', 'is', null)
        .order('sampled_at', { ascending: false })
        .limit(150),
    ]);
    setDirectory(
      (cs ?? []).map((c) => ({ name: c.name, sites: (ps ?? []).filter((p) => p.customer_id === c.id).map((p) => p.name) })),
    );
    setRecentPairs((ss ?? []).map((s) => ({ customer: s.customer_name as string, site: s.site_name })));
  }, [activeCompany]);
  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const norm = (s: string) => s.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
  const matched = directory.find((c) => norm(c.name) === norm(f.customer));
  const customerOptions = useMemo(() => directory.map((c) => c.name), [directory]);
  const recentCustomers = useMemo(() => [...new Set(recentPairs.map((r) => r.customer))], [recentPairs]);
  const siteOptions = matched?.sites ?? [];
  const recentSites = useMemo(
    () => [...new Set(recentPairs.filter((r) => r.site && norm(r.customer) === norm(f.customer)).map((r) => r.site as string))],
    [recentPairs, f.customer],
  );
  // Choosing another customer drops a site that belonged to the previous one.
  const pickCustomer = (v: string) => setF((p) => ({ ...p, customer: v, site: v === p.customer ? p.site : '' }));

  if (!permissions.has('samples.write')) {
    return (
      <Screen>
        <Title>{t('mobile.sampleTab')}</Title>
        <Notice tone="info">{t('samples.writerRequired')}</Notice>
      </Screen>
    );
  }

  async function save(confirmed: boolean) {
    setMsg(null);
    if (!isTime(f.dep) || !isTime(f.arr)) return setMsg({ tone: 'error', text: t('samples.v.time') });
    // Same age entered twice: counts add up (one schedule line per age).
    const byAge = new Map<number, number>();
    for (const r of plan) {
      const age = Number(r.age);
      const count = Number(r.count || 0);
      if (age >= 1 && age <= 365 && count > 0) byAge.set(age, Math.min(12, (byAge.get(age) ?? 0) + count));
    }
    const specimens = [...byAge].sort((a, b) => a[0] - b[0]).map(([age, count]) => ({ count, type: 'cube_150', age, curing }));
    if (!specimens.length) return setMsg({ tone: 'error', text: t('samples.v.noSpecimens') });
    if (f.note.trim() && !f.customer.trim()) return setMsg({ tone: 'error', text: t('samples.v.customerForDelivery') });
    const fm: Record<string, number> = {};
    const s = num(f.slump);
    if (s !== null) fm.slump_mm = roundSlump(s);
    const fl = num(f.flow);
    if (fl !== null) fm.flow_mm = roundSlump(fl);
    const ct = num(f.ctemp);
    if (ct !== null) fm.concrete_temp_c = ct;
    const at = num(f.atemp);
    if (at !== null) fm.ambient_temp_c = at;
    const air = num(f.air);
    if (air !== null) fm.air_content_pct = roundAir(air);

    // Nothing typed at all: an accidental tap must not create a sample number.
    const anyInput = [f.customer, f.site, f.note, f.plate, f.element, f.slump, f.flow, f.ctemp, f.atemp, f.air].some((v) => v.trim() !== '');
    if (!anyInput) return setMsg({ tone: 'error', text: t('mobile.emptySample') });
    if (!confirmed) {
      setConfirmOpen(true);
      return;
    }

    setBusy(true);
    const args = {
      p_sample: {
        company_id: activeCompany!.company_id,
        concrete_class: cls || null,
        consistency_class: slumpClass || null,
        sampled_at: new Date().toISOString(),
        customer_name: f.customer.trim() || null,
        site_name: f.site.trim() || null,
        delivery_note_no: f.note.trim() || null,
        truck_plate: f.plate.trim() || null,
        truck_departure_time: f.dep || null,
        truck_arrival_time: f.arr || null,
        // Only sampled deliveries are recorded: the delivery comes from this entry.
        ...(f.note.trim() || f.customer.trim()
          ? {
              delivery: {
                delivery_no: f.note.trim() || null,
                customer_name: f.customer.trim() || null,
                site_name: f.site.trim() || null,
                truck_plate: f.plate.trim() || null,
                departure: f.dep || null,
                arrival: f.arr || null,
                concrete_class: cls || null,
                consistency_class: slumpClass || null,
              },
            }
          : {}),
        structural_element: f.element.trim() || null,
        field_measurements: fm,
      },
      p_specimens: specimens,
    };
    let result: { data: unknown; error: { message: string; code?: string } | null };
    try {
      result = await requireSupabase().rpc('create_sample', args);
    } catch (e) {
      result = { data: null, error: { message: (e as Error).message } };
    }
    const { data, error } = result;
    if (error && isNetworkError(error)) {
      // No signal on site: keep the sample on the phone (with its real time) and send it later.
      await enqueue({
        kind: 'create_sample',
        companyId: activeCompany!.company_id,
        label: t('mobile.offlineSampleLabel', { info: [cls, f.site.trim() || f.customer.trim()].filter(Boolean).join(' · ') }),
        args,
      });
      setBusy(false);
      setMsg({ tone: 'success', text: t('mobile.offlineSavedSample') });
      setF(empty);
      setPlan(emptyPlan);
      return;
    }
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error.message, locale) });
    const { data: row } = await requireSupabase().from('samples').select('sample_no').eq('id', data as string).maybeSingle();
    setMsg({ tone: 'success', text: t('samples.created', { no: row?.sample_no ?? '' }) });
    setF(empty);
    setPlan(emptyPlan);
    setRecent(await fetchRecent());
    loadDirectory();
  }

  return (
    <Screen>
      <Title>{t('mobile.sampleTab')}</Title>
      <Muted>{t('mobile.sampleIntro')}</Muted>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}

      <Card>
        <PickerField label={t('samples.f.customer')} value={f.customer} onChange={pickCustomer} options={customerOptions} recent={recentCustomers} />
        <PickerField label={t('samples.f.site')} value={f.site} onChange={set('site')} options={siteOptions} recent={recentSites} />
        <Text style={styles.section}>{t('samples.f.concreteClass')}</Text>
        <ChipRow value={cls} options={CLASSES} onChange={setCls} />
        <Text style={styles.section}>{t('samples.f.consistency')}</Text>
        <ChipRow value={slumpClass} options={SLUMP} onChange={setSlumpClass} />
        <TextField label={t('samples.f.element')} value={f.element} onChangeText={set('element')} autoComplete="off" />
      </Card>

      <Card>
        <Text style={styles.section}>{t('samples.truck')}</Text>
        <TextField label={t('samples.f.truckPlate')} value={f.plate} onChangeText={set('plate')} autoCapitalize="characters" autoComplete="off" placeholder="33 ABC 123" />
        <TextField label={t('samples.f.deliveryNote')} value={f.note} onChangeText={set('note')} autoComplete="off" />
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={t('samples.f.truckTime')} value={f.dep} onChangeText={set('dep')} placeholder="08:40" keyboardType="numbers-and-punctuation" maxLength={5} />
          </View>
          <View style={styles.flex}>
            <TextField label={t('samples.f.truckArrival')} value={f.arr} onChangeText={set('arr')} placeholder="09:25" keyboardType="numbers-and-punctuation" maxLength={5} />
          </View>
        </View>
      </Card>

      <Card>
        <Text style={styles.section}>{t('samples.sectionFresh')}</Text>
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={`${t('samples.f.slump')} (mm)`} value={f.slump} onChangeText={set('slump')} keyboardType="decimal-pad" />
          </View>
          {showFlow ? (
            <View style={styles.flex}>
              <TextField label={`${t('samples.f.flow')} (mm)`} value={f.flow} onChangeText={set('flow')} keyboardType="decimal-pad" />
            </View>
          ) : null}
          <View style={styles.flex}>
            <TextField label={`${t('samples.f.air')} (%)`} value={f.air} onChangeText={set('air')} keyboardType="decimal-pad" />
          </View>
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={`${t('samples.f.concreteTemp')} (°C)`} value={f.ctemp} onChangeText={set('ctemp')} keyboardType="decimal-pad" />
          </View>
          <View style={styles.flex}>
            <TextField label={`${t('samples.f.ambientTemp')} (°C)`} value={f.atemp} onChangeText={set('atemp')} keyboardType="decimal-pad" />
          </View>
        </View>
        {num(f.air) !== null && !airTestApplicable(num(f.slump)) ? <Notice tone="info">{t('samples.warnAirSlump')}</Notice> : null}
        {checkAmbientTemperature(num(f.atemp)) === 'low' ? <Notice tone="info">{t('samples.warnAmbientLow')}</Notice> : null}
        {checkAmbientTemperature(num(f.atemp)) === 'high' ? <Notice tone="info">{t('samples.warnAmbientHigh')}</Notice> : null}
      </Card>

      <Card>
        <Text style={styles.section}>{t('mobile.cubesTitle')}</Text>
        {plan.map((r, i) => (
          <View key={i} style={styles.planRow}>
            <View style={styles.flex}>
              <TextField label={t('mobile.cubesAgeLabel')} value={r.age} onChangeText={(v) => setRow(i, 'age', v)} keyboardType="number-pad" maxLength={3} />
            </View>
            <View style={styles.flex}>
              <TextField label={t('mobile.cubesCountLabel')} value={r.count} onChangeText={(v) => setRow(i, 'count', v)} keyboardType="number-pad" maxLength={2} />
            </View>
            {plan.length > 1 ? (
              <Pressable accessibilityRole="button" accessibilityLabel={t('mobile.cubesRemove')} onPress={() => setPlan((p) => p.filter((_, j) => j !== i))} style={styles.removeBtn}>
                <Text style={styles.removeText}>✕</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
        {plan.length < 6 ? <Button label={t('mobile.cubesAddAge')} variant="secondary" onPress={() => setPlan((p) => [...p, { age: '', count: '3' }])} /> : null}
        <Text style={styles.section}>{t('samples.f.curing')}</Text>
        <View style={styles.curingRow}>
          {CURING.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="button"
              accessibilityState={{ selected: curing === c }}
              onPress={() => setCuring(c)}
              style={[styles.chip, curing === c && styles.chipOn]}
            >
              <Text style={[styles.chipText, curing === c && styles.chipTextOn]}>{t(`samples.curing.${c}` as never)}</Text>
            </Pressable>
          ))}
        </View>
        <Muted>{t('mobile.cubesHint')}</Muted>
      </Card>

      <Button label={t('samples.save')} onPress={() => void save(false)} loading={busy} />
      <ConfirmDialog
        visible={confirmOpen}
        title={t('mobile.confirmSaveTitle')}
        message={t('mobile.confirmSaveBody', { cls: cls || '-', slump: slumpClass || '-' })}
        confirmLabel={t('samples.save')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          setConfirmOpen(false);
          void save(true);
        }}
        onCancel={() => setConfirmOpen(false)}
      />

      {recent.length ? (
        <Card>
          <Text style={styles.section}>{t('samples.listTitle')}</Text>
          {recent.map((r) => (
            <Pressable key={r.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/sample-detail', params: { id: r.id } })} style={styles.recent}>
              <Text style={styles.recentNo}>{r.sample_no}</Text>
              <Text style={styles.recentMeta}>{[r.concrete_class, r.site_name].filter(Boolean).join(' · ')}</Text>
            </Pressable>
          ))}
          <Button label={t('mobile.historyAll')} variant="secondary" onPress={() => router.push('/samples')} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  curingRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', gap: spacing.md },
  section: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.text, marginBottom: spacing.sm },
  planRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  removeBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: semantic.border },
  removeText: { fontSize: fontSize.md, color: semantic.textMuted },
  chipRow: { flexGrow: 0, marginBottom: spacing.md },
  chipRowContent: { gap: spacing.sm, paddingRight: spacing.md },
  chip: { borderWidth: 1, borderColor: semantic.border, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: 8, backgroundColor: semantic.surface },
  chipOn: { backgroundColor: colors.amber500, borderColor: colors.amber500 },
  chipText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.textSoft },
  chipTextOn: { color: colors.graphite950 },
  recent: { paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: semantic.border },
  recentNo: { fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.text },
  recentMeta: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
});
