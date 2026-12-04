import { roundSlump } from '@betoniq/calculations';
import { colors, fonts, fontSize, spacing, friendlyError } from '@betoniq/shared';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Muted, Notice, Screen, TextField, Title } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

const CLASSES = ['C20/25', 'C25/30', 'C30/37', 'C35/45', 'C40/50', 'C45/55', 'C50/60'];
const SLUMP = ['S1', 'S2', 'S3', 'S4', 'S5'];

const num = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const isTime = (v: string) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

function Chips({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <View style={styles.chips}>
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
    </View>
  );
}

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
  const empty = { plate: '', dep: '', arr: '', site: '', customer: '', note: '', element: '', slump: '', ctemp: '', atemp: '', air: '', n7: '3', n28: '3' };
  const [f, setF] = useState(empty);
  const [cls, setCls] = useState('C30/37');
  const [slumpClass, setSlumpClass] = useState('S4');
  const [busy, setBusy] = useState(false);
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
  }, [fetchRecent]);

  // Saved customers and their sites, offered as one-tap choices (typing a new name still works).
  const [directory, setDirectory] = useState<{ name: string; sites: string[] }[]>([]);
  const loadDirectory = useCallback(async () => {
    if (!activeCompany) return;
    const sb = requireSupabase();
    const [{ data: cs }, { data: ps }] = await Promise.all([
      sb.from('customers').select('id, name').eq('company_id', activeCompany.company_id).is('deleted_at', null).order('name').limit(200),
      sb.from('projects').select('customer_id, name').eq('company_id', activeCompany.company_id).is('deleted_at', null).order('name').limit(500),
    ]);
    setDirectory(
      (cs ?? []).map((c) => ({ name: c.name, sites: (ps ?? []).filter((p) => p.customer_id === c.id).map((p) => p.name) })),
    );
  }, [activeCompany]);
  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const norm = (s: string) => s.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
  const typedCustomer = norm(f.customer);
  const matched = directory.find((c) => norm(c.name) === typedCustomer);
  // While typing, narrow the list; once a saved name is chosen keep it visible (selected) so it can be cleared.
  const customerChoices = matched
    ? [matched.name]
    : directory.filter((c) => !typedCustomer || norm(c.name).includes(typedCustomer)).slice(0, 30).map((c) => c.name);
  const typedSite = norm(f.site);
  const matchedSite = (matched?.sites ?? []).find((s) => norm(s) === typedSite);
  const siteChoices = matchedSite
    ? [matchedSite]
    : (matched?.sites ?? []).filter((s) => !typedSite || norm(s).includes(typedSite)).slice(0, 30);

  if (!permissions.has('samples.write')) {
    return (
      <Screen>
        <Title>{t('mobile.sampleTab')}</Title>
        <Notice tone="info">{t('samples.writerRequired')}</Notice>
      </Screen>
    );
  }

  async function save() {
    setMsg(null);
    if (!isTime(f.dep) || !isTime(f.arr)) return setMsg({ tone: 'error', text: t('samples.v.time') });
    const n7 = Number(f.n7 || 0);
    const n28 = Number(f.n28 || 0);
    const plan = [
      ...(n7 > 0 ? [{ count: Math.min(12, n7), type: 'cube_150', age: 7 }] : []),
      ...(n28 > 0 ? [{ count: Math.min(12, n28), type: 'cube_150', age: 28 }] : []),
    ];
    if (!plan.length) return setMsg({ tone: 'error', text: t('samples.v.noSpecimens') });
    if (f.note.trim() && !f.customer.trim()) return setMsg({ tone: 'error', text: t('samples.v.customerForDelivery') });
    const fm: Record<string, number> = {};
    const s = num(f.slump);
    if (s !== null) fm.slump_mm = roundSlump(s);
    const ct = num(f.ctemp);
    if (ct !== null) fm.concrete_temp_c = ct;
    const at = num(f.atemp);
    if (at !== null) fm.ambient_temp_c = at;
    const air = num(f.air);
    if (air !== null) fm.air_content_pct = Math.round(air * 10) / 10;

    setBusy(true);
    const { data, error } = await requireSupabase().rpc('create_sample', {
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
      p_specimens: plan,
    });
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error.message, locale) });
    const { data: row } = await requireSupabase().from('samples').select('sample_no').eq('id', data as string).maybeSingle();
    setMsg({ tone: 'success', text: t('samples.created', { no: row?.sample_no ?? '' }) });
    setF(empty);
    setRecent(await fetchRecent());
    loadDirectory();
  }

  return (
    <Screen>
      <Title>{t('mobile.sampleTab')}</Title>
      <Muted>{t('mobile.sampleIntro')}</Muted>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}

      <Card>
        <Text style={styles.section}>{t('samples.f.concreteClass')}</Text>
        <Chips value={cls} options={CLASSES} onChange={setCls} />
        <Text style={styles.section}>{t('samples.f.consistency')}</Text>
        <Chips value={slumpClass} options={SLUMP} onChange={setSlumpClass} />
        <TextField label={t('samples.f.customer')} value={f.customer} onChangeText={set('customer')} autoComplete="off" />
        {customerChoices.length ? <ChipRow value={f.customer.trim()} options={customerChoices} onChange={set('customer')} /> : null}
        <TextField label={t('samples.f.site')} value={f.site} onChangeText={set('site')} autoComplete="off" />
        {siteChoices.length ? <ChipRow value={f.site.trim()} options={siteChoices} onChange={set('site')} /> : null}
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
      </Card>

      <Card>
        <Text style={styles.section}>{t('mobile.cubesTitle')}</Text>
        <View style={styles.row}>
          <View style={styles.flex}>
            <TextField label={t('mobile.cubes7')} value={f.n7} onChangeText={set('n7')} keyboardType="number-pad" maxLength={2} />
          </View>
          <View style={styles.flex}>
            <TextField label={t('mobile.cubes28')} value={f.n28} onChangeText={set('n28')} keyboardType="number-pad" maxLength={2} />
          </View>
        </View>
        <Muted>{t('mobile.cubesHint')}</Muted>
      </Card>

      <Button label={t('samples.save')} onPress={save} loading={busy} />

      {recent.length ? (
        <Card>
          <Text style={styles.section}>{t('samples.listTitle')}</Text>
          {recent.map((r) => (
            <View key={r.id} style={styles.recent}>
              <Text style={styles.recentNo}>{r.sample_no}</Text>
              <Text style={styles.recentMeta}>{[r.concrete_class, r.site_name].filter(Boolean).join(' · ')}</Text>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.md },
  section: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: colors.graphite900, marginBottom: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  chipRow: { flexGrow: 0, marginBottom: spacing.md },
  chipRowContent: { gap: spacing.sm, paddingRight: spacing.md },
  chip: { borderWidth: 1, borderColor: colors.concrete300, borderRadius: 999, paddingHorizontal: spacing.md, paddingVertical: 8, backgroundColor: colors.white },
  chipOn: { backgroundColor: colors.graphite900, borderColor: colors.graphite900 },
  chipText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: colors.graphite700 },
  chipTextOn: { color: colors.white },
  recent: { paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.concrete200 },
  recentNo: { fontFamily: fonts.display, fontSize: fontSize.md, color: colors.graphite900 },
  recentMeta: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.concrete500 },
});
