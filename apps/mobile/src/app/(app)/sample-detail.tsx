import { checkMouldTime, mouldDuration } from '@betoniq/calculations';
import { colors, fonts, fontSize, formatDate, radius, semantic, spacing } from '@betoniq/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/confirm-dialog';
import { OutlineText } from '@/components/outline-text';
import { PhotoSection } from '@/components/photo-section';
import { Button, Card, LoadingView, Notice, Screen } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Result = { calc_value: number | null; status: string };
type Specimen = {
  id: string;
  specimen_no: number;
  specimen_type: string;
  planned_test_age_days: number | null;
  status: string;
  test_results: Result[] | null;
};
type Sample = {
  id: string;
  sample_no: string;
  sampled_at: string;
  status: string;
  demoulded_at: string | null;
  concrete_class: string | null;
  consistency_class: string | null;
  customer_name: string | null;
  site_name: string | null;
  structural_element: string | null;
  delivery_note_no: string | null;
  truck_plate: string | null;
  truck_departure_time: string | null;
  truck_arrival_time: string | null;
  field_measurements: Record<string, number> | null;
  notes: string | null;
};

const DAY = 86_400_000;

/** One sample: where it was taken, fresh readings, and every cube with its test date and result. */
export default function SampleDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const [sample, setSample] = useState<Sample | null | undefined>(undefined);
  const [specs, setSpecs] = useState<Specimen[]>([]);
  const [mouldBusy, setMouldBusy] = useState(false);
  const [mouldErr, setMouldErr] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  useEffect(() => {
    if (!activeCompany || !id) return;
    let alive = true;
    const sb = requireSupabase();
    Promise.all([
      sb
        .from('samples')
        .select(
          'id, sample_no, sampled_at, status, demoulded_at, concrete_class, consistency_class, customer_name, site_name, structural_element, delivery_note_no, truck_plate, truck_departure_time, truck_arrival_time, field_measurements, notes',
        )
        .eq('company_id', activeCompany.company_id)
        .eq('id', id)
        .is('deleted_at', null)
        .maybeSingle(),
      sb
        .from('sample_specimens')
        .select('id, specimen_no, specimen_type, planned_test_age_days, status, test_results(calc_value, status)')
        .eq('company_id', activeCompany.company_id)
        .eq('sample_id', id)
        .is('deleted_at', null)
        .order('planned_test_age_days')
        .order('specimen_no'),
    ]).then(([s, sp]) => {
      if (!alive) return;
      setSample((s.data as unknown as Sample) ?? null);
      setSpecs((sp.data ?? []) as unknown as Specimen[]);
    });
    return () => {
      alive = false;
    };
  }, [activeCompany, id]);

  if (sample === undefined) return <LoadingView />;
  if (sample === null)
    return (
      <Screen underHeader>
        <Notice tone="error">{t('mobile.detailNotFound')}</Notice>
      </Screen>
    );

  const markDemoulded = async () => {
    setMouldBusy(true);
    setMouldErr('');
    const at = new Date().toISOString();
    const { error } = await requireSupabase().from('samples').update({ demoulded_at: at }).eq('id', sample.id).eq('company_id', activeCompany!.company_id);
    setMouldBusy(false);
    if (error) return setMouldErr(t('serverErrors.invalidRequest'));
    setSample({ ...sample, demoulded_at: at });
  };
  const hasResults = specs.some((s) => s.status === 'tested' || (s.test_results ?? []).length > 0);
  const removeSample = async () => {
    setDeleteOpen(false);
    setDeleteBusy(true);
    setMouldErr('');
    const { error } = await requireSupabase().rpc('delete_sample', { p_sample_id: sample.id });
    setDeleteBusy(false);
    if (error) return setMouldErr(error.code === '23514' ? t('samples.delete.hasResults') : t('serverErrors.invalidRequest'));
    router.back();
  };
  const mouldD = mouldDuration(sample.sampled_at, sample.demoulded_at);
  const mouldText = mouldD ? t('samples.mould.duration', { h: mouldD.hours, m: mouldD.minutes }) : '';
  const mouldState = checkMouldTime(sample.sampled_at, sample.demoulded_at);
  const fm = sample.field_measurements ?? {};
  const fresh: [string, string][] = [
    [`${t('samples.f.slump')} (mm)`, fm.slump_mm],
    [`${t('samples.f.flow')} (mm)`, fm.flow_mm],
    [`${t('samples.f.air')} (%)`, fm.air_content_pct],
    [`${t('samples.f.concreteTemp')} (°C)`, fm.concrete_temp_c],
    [`${t('samples.f.ambientTemp')} (°C)`, fm.ambient_temp_c],
  ]
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([l, v]) => [l as string, String(v).replace('.', locale === 'en' ? '.' : ',')]);

  // Group the cubes by test age; the date is the sampling day plus that many days.
  const ages = [...new Set(specs.map((s) => s.planned_test_age_days ?? 0))];
  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
  const line = (label: string, value: string | null | undefined) => (value ? { label, value } : null);
  const info = [
    line(t('samples.f.customer'), sample.customer_name),
    line(t('samples.f.site'), sample.site_name),
    line(t('samples.f.concreteClass'), [sample.concrete_class, sample.consistency_class].filter(Boolean).join(' · ')),
    line(t('samples.f.element'), sample.structural_element),
  ].filter((x): x is { label: string; value: string } => x !== null);
  const truck = [
    line(t('samples.f.truckPlate'), sample.truck_plate),
    line(t('samples.f.deliveryNote'), sample.delivery_note_no),
    line(t('samples.f.truckTime'), sample.truck_departure_time?.slice(0, 5)),
    line(t('samples.f.truckArrival'), sample.truck_arrival_time?.slice(0, 5)),
  ].filter((x): x is { label: string; value: string } => x !== null);

  return (
    <Screen underHeader>
      <View style={styles.head}>
        <OutlineText style={styles.no}>{sample.sample_no}</OutlineText>
        <Text style={styles.sub}>
          {formatDate(locale, sample.sampled_at, 'long')} · {t(`samples.status.${sample.status}` as never)}
        </Text>
      </View>

      <Card>
        {info.map((r) => (
          <Item key={r.label} label={r.label} value={r.value} />
        ))}
      </Card>

      {fresh.length ? (
        <Card>
          <Text style={styles.section}>{t('mobile.detailFresh')}</Text>
          <View style={styles.grid}>
            {fresh.map(([l, v]) => (
              <View key={l} style={styles.cell}>
                <Text style={styles.label}>{l}</Text>
                <Text style={styles.big}>{v}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      {truck.length ? (
        <Card>
          <Text style={styles.section}>{t('mobile.detailTruck')}</Text>
          {truck.map((r) => (
            <Item key={r.label} label={r.label} value={r.value} />
          ))}
        </Card>
      ) : null}

      <Card>
        <Text style={styles.section}>{t('samples.mould.title')}</Text>
        {mouldD !== null ? (
          <Text style={[styles.value, mouldState !== 'ok' && styles.late]}>
            {t('samples.mould.hours', { d: mouldText })}
          </Text>
        ) : (
          <Text style={styles.label}>{t('samples.mould.none')}</Text>
        )}
        {mouldState === 'low' || mouldState === 'high' ? <Notice tone="info">{t(mouldState === 'low' ? 'samples.mould.low' : 'samples.mould.high', { d: mouldText })}</Notice> : null}
        {mouldErr ? <Notice tone="error">{mouldErr}</Notice> : null}
        {permissions.has('samples.write') && !sample.demoulded_at ? <Button label={t('mobile.mouldNow')} variant="secondary" onPress={markDemoulded} loading={mouldBusy} /> : null}
      </Card>

      <Card>
        <Text style={styles.section}>{t('mobile.detailSpecimens')}</Text>
        {ages.map((age) => {
          const group = specs.filter((s) => (s.planned_test_age_days ?? 0) === age);
          const due = new Date(new Date(sample.sampled_at).getTime() + age * DAY);
          const dueDay = new Date(due.getTime() + 3 * 3600_000).toISOString().slice(0, 10);
          const vals = group
            .map((s) => (s.test_results ?? []).filter((r) => r.status !== 'invalidated' && r.calc_value !== null).at(-1)?.calc_value ?? null)
            .filter((v): v is number => v !== null);
          const mean = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
          const done = vals.length === group.length && group.length > 0;
          return (
            <View key={age} style={styles.ageBox}>
              <View style={styles.ageHead}>
                <Text style={styles.ageTitle}>{t('samples.ageDays', { age })}</Text>
                <Text style={[styles.ageDue, !done && dueDay < today && styles.late]}>
                  {formatDate(locale, due, 'short')}
                  {!done && dueDay < today ? ` · ${t('samples.late')}` : !done && dueDay === today ? ` · ${t('samples.today')}` : ''}
                </Text>
              </View>
              {group.map((s) => {
                const v = (s.test_results ?? []).filter((r) => r.status !== 'invalidated' && r.calc_value !== null).at(-1)?.calc_value ?? null;
                return (
                  <View key={s.id} style={styles.spec}>
                    <Text style={styles.specName}>
                      #{s.specimen_no} · {t(`samples.types.${s.specimen_type}` as never)}
                    </Text>
                    <Text style={[styles.specVal, v === null && styles.specNone]}>
                      {v === null ? t('mobile.detailNoResult') : `${v.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MPa`}
                    </Text>
                  </View>
                );
              })}
              {mean !== null ? (
                <Text style={styles.mean}>
                  {t('samples.mean')}: {mean.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MPa
                </Text>
              ) : null}
            </View>
          );
        })}
      </Card>

      {sample.notes ? (
        <Card>
          <Text style={styles.section}>{t('mobile.detailNotes')}</Text>
          <Text style={styles.noteText}>{sample.notes}</Text>
        </Card>
      ) : null}

      <PhotoSection relatedTable="samples" relatedId={sample.id} category="photo" />

      {permissions.has('lab.write') ? <Button label={t('mobile.detailCrushNow')} variant="secondary" onPress={() => router.navigate('/lab')} /> : null}
      {permissions.has('samples.write') && !hasResults ? <Button label={t('samples.delete.button')} variant="danger" onPress={() => setDeleteOpen(true)} loading={deleteBusy} /> : null}
      <ConfirmDialog
        visible={deleteOpen}
        danger
        title={t('samples.delete.confirmTitle')}
        message={t('samples.delete.confirmBody', { no: sample.sample_no })}
        confirmLabel={t('samples.delete.button')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => void removeSample()}
        onCancel={() => setDeleteOpen(false)}
      />
    </Screen>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.item}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { gap: 2 },
  no: { fontFamily: fonts.display, fontSize: fontSize.xl },
  sub: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  section: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.text },
  item: { gap: 2 },
  label: { fontFamily: fonts.body, fontSize: fontSize.xs, color: semantic.textMuted },
  value: { fontFamily: fonts.bodyMedium, fontSize: fontSize.md, color: semantic.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  cell: { width: '47%', gap: 2 },
  big: { fontFamily: fonts.display, fontSize: fontSize.lg, color: semantic.text },
  ageBox: { gap: spacing.xs, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: semantic.border },
  ageHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ageTitle: { fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.text },
  ageDue: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  late: { color: semantic.danger, fontFamily: fonts.bodySemibold },
  spec: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  specName: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textSoft },
  specVal: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.text },
  specNone: { fontFamily: fonts.body, color: semantic.textMuted },
  mean: { fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.text, marginTop: spacing.xs, borderRadius: radius.sm },
  noteText: { fontFamily: fonts.body, fontSize: fontSize.md, color: semantic.text, lineHeight: 22 },
});
