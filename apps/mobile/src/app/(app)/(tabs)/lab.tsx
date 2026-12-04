import { COMPRESSIVE_STRENGTH, calculateCompressiveStrength, meanStrength, type SpecimenType } from '@betoniq/calculations';
import { colors, fonts, fontSize, radius, spacing, friendlyError } from '@betoniq/shared';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, LoadingView, Muted, Notice, Screen, TextField, Title } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Spec = { id: string; sample_id: string; specimen_no: number; specimen_type: string; planned_test_age_days: number | null };
type Group = { key: string; sampleId: string; sampleNo: string; age: number; due: string; label: string; specs: Spec[] };

const num = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
/** Due date (YYYY-MM-DD, Türkiye time). */
const dueOn = (sampledAt: string, age: number) => {
  const d = new Date(Date.parse(sampledAt) + 3 * 3600_000);
  d.setUTCDate(d.getUTCDate() + age);
  return d.toISOString().slice(0, 10);
};

/** "Kırım": the lab technician sees what is due and enters failure loads. */
export default function LabScreen() {
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [loads, setLoads] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);

  const fetchGroups = useCallback(async (): Promise<Group[]> => {
    if (!activeCompany) return [];
    const { data } = await requireSupabase()
      .from('sample_specimens')
      .select('id, sample_id, specimen_no, specimen_type, planned_test_age_days, samples!inner(sample_no, sampled_at, concrete_class, site_name, deleted_at, status)')
      .eq('company_id', activeCompany.company_id)
      .in('status', ['curing', 'ready'])
      .is('deleted_at', null)
      .is('samples.deleted_at', null)
      .limit(500);
    const limit = new Date(Date.now() + 3 * 3600_000 + 7 * 86_400_000).toISOString().slice(0, 10);
    const map = new Map<string, Group>();
    for (const r of data ?? []) {
      const s = r.samples as unknown as { sample_no: string; sampled_at: string; concrete_class: string | null; site_name: string | null; status: string };
      if (!r.planned_test_age_days || s.status === 'cancelled') continue;
      const due = dueOn(s.sampled_at, r.planned_test_age_days);
      if (due > limit) continue;
      const key = `${r.sample_id}-${r.planned_test_age_days}`;
      const g = map.get(key) ?? {
        key,
        sampleId: r.sample_id,
        sampleNo: s.sample_no,
        age: r.planned_test_age_days,
        due,
        label: [s.concrete_class, s.site_name].filter(Boolean).join(' · '),
        specs: [],
      };
      g.specs.push(r as Spec);
      map.set(key, g);
    }
    const list = [...map.values()].sort((a, b) => a.due.localeCompare(b.due));
    list.forEach((g) => g.specs.sort((a, b) => a.specimen_no - b.specimen_no));
    return list;
  }, [activeCompany]);

  useEffect(() => {
    let alive = true;
    fetchGroups().then((g) => {
      if (alive) setGroups(g);
    });
    return () => {
      alive = false;
    };
  }, [fetchGroups]);
  const [today] = useState(() => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10));

  if (!permissions.has('lab.write')) {
    return (
      <Screen>
        <Title>{t('mobile.labTab')}</Title>
        <Notice tone="info">{t('samples.labWriterRequired')}</Notice>
      </Screen>
    );
  }
  if (!groups) return <LoadingView />;

  async function save(g: Group) {
    setMsg(null);
    const entries = g.specs.filter((s) => num(loads[s.id] ?? '') !== null);
    if (!entries.length) return setMsg({ tone: 'error', text: t('samples.v.noResults') });
    let results;
    try {
      results = entries.map((s) => {
        const r = calculateCompressiveStrength({ specimenType: s.specimen_type as SpecimenType, loadKn: num(loads[s.id]!)! });
        return { specimen_id: s.id, raw: { max_load_kn: num(loads[s.id]!)!, failure_type: 'satisfactory' }, value: r.strengthMpa, details: r };
      });
    } catch {
      return setMsg({ tone: 'error', text: t('samples.calc.load') });
    }
    setBusy(true);
    const { error } = await requireSupabase().rpc('record_compressive_tests', {
      p_sample_id: g.sampleId,
      p_age_days: g.age,
      p_tested_at: new Date().toISOString(),
      p_method: COMPRESSIVE_STRENGTH.method,
      p_version: COMPRESSIVE_STRENGTH.version,
      p_results: results,
    });
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error.message, locale) });
    setMsg({ tone: 'success', text: t('samples.testedSaved', { age: g.age }) });
    setOpen(null);
    setLoads({});
    setGroups(await fetchGroups());
  }

  return (
    <Screen>
      <Title>{t('mobile.labTab')}</Title>
      <Muted>{t('mobile.labIntro')}</Muted>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      {groups.length === 0 ? <Notice tone="info">{t('samples.noneSoon')}</Notice> : null}
      {groups.map((g) => {
        const late = g.due < today;
        const isToday = g.due === today;
        const values = g.specs
          .map((s) => {
            const l = num(loads[s.id] ?? '');
            if (l === null || l <= 0) return null;
            try {
              return calculateCompressiveStrength({ specimenType: s.specimen_type as SpecimenType, loadKn: l }).strengthMpa;
            } catch {
              return null;
            }
          })
          .filter((v): v is number => v !== null);
        const mean = meanStrength(values);
        return (
          <Card key={g.key}>
            <Pressable accessibilityRole="button" onPress={() => setOpen(open === g.key ? null : g.key)} style={styles.head}>
              <View style={[styles.age, late ? styles.ageLate : isToday ? styles.ageToday : null]}>
                <Text style={styles.ageNum}>{g.age}</Text>
                <Text style={styles.ageUnit}>{t('samples.dayShort')}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.no}>{g.sampleNo}</Text>
                <Text style={styles.meta}>
                  {g.due.split('-').reverse().join('.')}
                  {late ? ` · ${t('samples.late')}` : isToday ? ` · ${t('samples.today')}` : ''}
                  {g.label ? ` · ${g.label}` : ''}
                </Text>
              </View>
            </Pressable>
            {open === g.key ? (
              <View style={styles.body}>
                {g.specs.map((s) => (
                  <TextField
                    key={s.id}
                    label={`#${s.specimen_no} · ${t(`samples.types.${s.specimen_type}` as never)} · ${t('samples.f.load')} (kN)`}
                    value={loads[s.id] ?? ''}
                    onChangeText={(v) => setLoads((p) => ({ ...p, [s.id]: v }))}
                    keyboardType="decimal-pad"
                  />
                ))}
                <Text style={styles.mean}>
                  {t('samples.mean')}: {mean !== null ? `${mean.toLocaleString(locale === 'en' ? 'en-US' : 'tr-TR')} MPa` : '—'}
                </Text>
                <Button label={t('samples.saveResults')} onPress={() => save(g)} loading={busy} />
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  age: { width: 52, height: 52, borderRadius: radius.lg, backgroundColor: colors.graphite900, alignItems: 'center', justifyContent: 'center' },
  ageLate: { backgroundColor: '#B91C1C' },
  ageToday: { backgroundColor: '#B45309' },
  ageNum: { fontFamily: fonts.display, fontSize: fontSize.lg, color: colors.white, lineHeight: fontSize.lg + 2 },
  ageUnit: { fontFamily: fonts.body, fontSize: 10, color: colors.white },
  no: { fontFamily: fonts.display, fontSize: fontSize.md, color: colors.graphite900 },
  meta: { fontFamily: fonts.body, fontSize: fontSize.sm, color: colors.concrete500 },
  body: { marginTop: spacing.md, gap: spacing.xs },
  mean: { fontFamily: fonts.display, fontSize: fontSize.lg, color: colors.graphite900, marginVertical: spacing.sm },
});
