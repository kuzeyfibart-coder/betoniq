import {
  CalculationInputError,
  SIEVE_ANALYSIS,
  STANDARD_SIEVES_MM,
  calculateSieveAnalysis,
  combineConformity,
  defaultSieveSet,
  evaluateSieve,
  evaluateSieveStandard,
  gradingCategoriesFor,
  gradingSource,
  ownEnvelope,
  referenceEnvelope,
  type AggregateLimits,
  type SieveResult,
} from '@betoniq/calculations';
import { colors, fonts, fontSize, friendlyError, radius, semantic, spacing } from '@betoniq/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ChoiceChips } from '@/components/choice';
import { PickerField } from '@/components/picker';
import { Button, Card, LoadingView, Notice, Screen, TextField } from '@/components/ui';
import { methodId, rangeStatus, toNum, todayIso, useAggregateLookups, worseStatus, type RangeStatus } from '@/lib/aggregate-entry';
import { requireSupabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

const fmt = (n: number, d = 1) => n.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: d });

/** "Elek analizi": enter retained masses per sieve, see grading and conformity live, save as draft or final. */
export default function AggregateSieve() {
  const { session } = useAuth();
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const { sources, devices, failed } = useAggregateLookups(['sieve_set', 'scale', 'oven']);
  const [sourceName, setSourceName] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [sieves, setSieves] = useState<number[]>([]);
  const [masses, setMasses] = useState<Record<string, string>>({});
  const [dry, setDry] = useState('');
  const [washed, setWashed] = useState('');
  const [pan, setPan] = useState('');
  const [sampleRef, setSampleRef] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const source = sources?.find((s) => s.name === sourceName) ?? null;
  /** The card's limits; when no standard grading category was chosen, the first one that fits the d/D fraction is used. */
  const limitsOf = (s: NonNullable<typeof source> | null | undefined): AggregateLimits | null =>
    s
      ? { ...s.limits, standardGrading: s.limits.standardGrading ?? (s.fraction ? (gradingCategoriesFor(s.fraction.lower, s.fraction.upper)[0] ?? null) : null) }
      : null;
  const limits = limitsOf(source);

  function chooseSource(name: string) {
    setSourceName(name);
    const s = sources?.find((x) => x.name === name);
    const extra = [...(s?.limits.sieve ?? []).map((l) => l.sizeMm), ...referenceEnvelope(limitsOf(s), s?.fraction?.lower ?? null, s?.fraction?.upper ?? null).map((r) => r.sizeMm)];
    setSieves([...new Set([...defaultSieveSet(s?.fraction?.upper), ...extra])].sort((a, b) => b - a));
    setMasses({});
  }

  const { result, problem } = useMemo((): { result: SieveResult | null; problem: string | null } => {
    const d = toNum(dry);
    const w = toNum(washed);
    if (d === null || w === null || sieves.length === 0) return { result: null, problem: null };
    try {
      return {
        result: calculateSieveAnalysis({
          dryMassG: d,
          washedDryMassG: w,
          panMassG: toNum(pan) ?? 0,
          retained: sieves.map((s) => ({ sizeMm: s, massG: toNum(masses[String(s)] ?? '') ?? 0 })),
        }),
        problem: null,
      };
    } catch (e) {
      return { result: null, problem: e instanceof CalculationInputError ? e.code : 'dryMass' };
    }
  }, [dry, washed, pan, sieves, masses]);

  const own = result && limits ? evaluateSieve(result, limits) : null;
  const standard = result && source ? evaluateSieveStandard(result, limits, source.fraction?.lower ?? null, source.fraction?.upper ?? null) : null;
  const stdRows = referenceEnvelope(limits, source?.fraction?.lower ?? null, source?.fraction?.upper ?? null);
  const ownRows = ownEnvelope(limits);
  const stdInfo = limits?.standardGrading ? gradingSource(limits.standardGrading) : null;
  const overall = own && standard ? combineConformity(standard, own) : null;
  const failing = new Set([...(own?.failures ?? []), ...(standard?.failures ?? [])].flatMap((f) => (f.kind === 'sieve' ? [f.sizeMm] : [])));
  const addable = STANDARD_SIEVES_MM.filter((s) => !sieves.includes(s));

  if (!permissions.has('aggregate.write')) {
    return (
      <Screen underHeader>
        <Notice tone="info">{t('aggregate.writerRequired')}</Notice>
      </Screen>
    );
  }
  if (sources === null) return <LoadingView />;

  async function save(final: boolean) {
    setError(null);
    if (!source) return setError(t('aggregate.v.selectAggregate'));
    if (!result) return setError(problem ? t(`aggregate.calc.${problem}` as never) : t('aggregate.chartEmpty'));
    if (!own || !standard) return;
    setBusy(true);
    try {
      const method = await methodId('AGG_SIEVE');
      if (!method) return setError(t('serverErrors.unavailable'));
      const { error: err } = await requireSupabase()
        .from('aggregate_tests')
        .insert({
          company_id: activeCompany!.company_id,
          plant_id: source.plantId,
          aggregate_source_id: source.id,
          test_method_id: method,
          device_id: deviceId || null,
          sample_ref: sampleRef.trim() || null,
          tested_at: `${todayIso()}T12:00:00Z`,
          tested_by: session?.user.id ?? null,
          raw_measurements: {
            dry_mass_g: toNum(dry),
            washed_dry_mass_g: toNum(washed),
            pan_mass_g: toNum(pan) ?? 0,
            retained: sieves.map((s) => ({ sizeMm: s, massG: toNum(masses[String(s)] ?? '') ?? 0 })),
          },
          // Both checks are frozen with the result, together with the limits used (same as the web).
          calc_results: JSON.parse(JSON.stringify({ ...result, limits, fraction: source.fraction, own, standard })),
          calculation_method: SIEVE_ANALYSIS.method,
          calculation_version: SIEVE_ANALYSIS.version,
          calculated_at: new Date().toISOString(),
          conformity: combineConformity(standard, own),
          status: final ? 'final' : 'draft',
          notes: notes.trim() || null,
        });
      if (err) return setError(friendlyError(err.message, locale));
      router.replace('/aggregate');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen underHeader>
      {failed ? <Notice tone="error">{t('aggregate.loadError')}</Notice> : null}
      {sources.length === 0 ? (
        <>
          <Notice tone="info">{t('aggregate.noAggregatesTitle')}</Notice>
          <Button label={t('aggregate.goAddAggregate')} onPress={() => router.push('/aggregate-new')} />
        </>
      ) : (
        <>
          <Card>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <PickerField label={t('aggregate.f.aggregate')} value={sourceName} onChange={chooseSource} options={sources.map((s) => s.name)} title={t('aggregate.choose')} allowNew={false} />
            <TextField label={`${t('aggregate.f.dryMass')} (M1, g)`} value={dry} onChangeText={setDry} keyboardType="decimal-pad" />
            <TextField label={`${t('aggregate.f.washedMass')} (M2, g)`} value={washed} onChangeText={setWashed} keyboardType="decimal-pad" />
            <TextField label={`${t('aggregate.f.panMass')} (P, g)`} value={pan} onChangeText={setPan} keyboardType="decimal-pad" placeholder="0" />
          </Card>

          <Card>
            <Text style={styles.h}>{t('aggregate.retainedTitle')}</Text>
            {source ? (
              <Text style={styles.stdNote}>
                {stdInfo && limits?.standardGrading
                  ? t('mobile.aggStdTitle' as never, { standard: stdInfo.standard, table: stdInfo.table, category: limits.standardGrading } as never)
                  : t('mobile.aggStdNone' as never)}
              </Text>
            ) : null}
            <View style={styles.headRow}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.hc, { width: 72 }]}>{t('aggregate.sieveMm')}</Text>
              <Text numberOfLines={1} style={[styles.hc, { flex: 1 }]}>{t('aggregate.retainedG')}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.hc, { width: 72, textAlign: 'right' }]}>{t('aggregate.passingPct')}</Text>
              <View style={{ width: 36 }} />
            </View>
            {sieves.map((s) => {
              const row = result?.rows.find((r) => r.sizeMm === s);
              const bad = failing.has(s);
              const stdRow = stdRows.find((r) => Math.abs(r.sizeMm - s) < 1e-9);
              const ownRow = ownRows.find((r) => Math.abs(r.sizeMm - s) < 1e-9);
              const judge = (r: { min: number | null; max: number | null } | undefined): RangeStatus | null => (r && row ? rangeStatus(row.passingPct, r.min, r.max) : null);
              const sStd = judge(stdRow);
              const sOwn = judge(ownRow);
              const status = sStd && sOwn ? worseStatus(sStd, sOwn) : (sStd ?? sOwn);
              const range = (r: { min: number | null; max: number | null }) => `${r.min === null ? '' : fmt(r.min)}–${r.max === null ? '' : fmt(r.max)}`;
              return (
                <View key={s} style={[styles.cell, bad && styles.rowBad]}>
                <View style={styles.row}>
                  <Text style={styles.size}>{fmt(s, 3)}</Text>
                  <TextInput
                    style={styles.input}
                    value={masses[String(s)] ?? ''}
                    onChangeText={(v) => setMasses((p) => ({ ...p, [String(s)]: v }))}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={semantic.textMuted}
                    accessibilityLabel={`${fmt(s, 3)} mm`}
                  />
                  <Text style={[styles.pass, bad && { color: semantic.danger }]}>{row ? fmt(row.passingPct) : '—'}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('aggregate.removeSieve')} onPress={() => setSieves((l) => l.filter((x) => x !== s))} style={styles.x}>
                    <Text style={styles.xText}>✕</Text>
                  </Pressable>
                </View>
                {stdRow || ownRow ? (
                  <View style={styles.limitLine}>
                    <Text style={styles.limitText}>
                      {[stdRow ? `${t('mobile.aggLimitStd' as never)} ${range(stdRow)}` : null, ownRow ? `${t('mobile.aggLimitOwn' as never)} ${range(ownRow)}` : null].filter(Boolean).join(' · ')}
                    </Text>
                    {status ? (
                      <Text style={[styles.statusText, status === 'inside' && { color: semantic.success }, status === 'edge' && { color: semantic.warning }, (status === 'below' || status === 'above') && { color: semantic.danger }]}>
                        {t(('mobile.agg' + { below: 'Below', above: 'Above', edge: 'Edge', inside: 'Inside' }[status]) as never)}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
                </View>
              );
            })}
            {addable.length > 0 ? (
              <ChoiceChips
                label={`+ ${t('aggregate.addSieve')}`}
                value=""
                options={[...addable].reverse().map((s) => ({ value: String(s), label: `${fmt(s, 3)} mm` }))}
                onChange={(v) => setSieves((l) => [...l, Number(v)].sort((a, b) => b - a))}
              />
            ) : null}
          </Card>

          {result ? (
            <Card>
              <View style={styles.kpis}>
                <View style={styles.kpi}>
                  <Text style={styles.kpiLabel}>{t('aggregate.fines')}</Text>
                  <Text style={styles.kpiValue}>%{fmt(result.finesPct)}</Text>
                </View>
                <View style={styles.kpi}>
                  <Text style={styles.kpiLabel}>{t('aggregate.totalRetained')}</Text>
                  <Text style={styles.kpiValue}>{fmt(result.totalRetainedG)} g</Text>
                </View>
                <View style={styles.kpi}>
                  <Text style={styles.kpiLabel}>{t('aggregate.massBalance')}</Text>
                  <Text style={[styles.kpiValue, result.massBalanceWarning && { color: semantic.warning }]}>%{fmt(result.massBalancePct, 2)}</Text>
                </View>
              </View>
              {result.massBalanceWarning ? <Notice tone="error">{t('aggregate.massBalanceWarning')}</Notice> : null}
              {overall ? (
                <Text style={[styles.verdict, overall === 'nonconforming' && { color: semantic.danger }, overall === 'conforming' && { color: semantic.success }]}>
                  {t('aggregate.legendStd')}: {t(`aggregate.conformity.${standard!.conformity}` as never)} · {t('aggregate.legendOwn')}: {t(`aggregate.conformity.${own!.conformity}` as never)}
                </Text>
              ) : null}
              {standard?.unchecked?.length ? <Text style={styles.warn}>{t('aggregate.uncheckedSieves', { sieves: standard.unchecked.map((s) => fmt(s, 3)).join(', ') })}</Text> : null}
            </Card>
          ) : problem ? (
            <Notice tone="error">{t(`aggregate.calc.${problem}` as never)}</Notice>
          ) : null}

          <Card>
            {devices.length > 0 ? (
              <ChoiceChips
                label={t('labTests.f.equipment' as never)}
                value={deviceId}
                options={[{ value: '', label: t('labTests.noEquipment' as never) }, ...devices.map((d) => ({ value: d.id, label: d.name }))]}
                onChange={setDeviceId}
              />
            ) : null}
            <TextField label={t('aggregate.f.sampleRef')} value={sampleRef} onChangeText={setSampleRef} placeholder={t('aggregate.sampleRefPlaceholder')} />
            <TextField label={t('aggregate.f.notes')} value={notes} onChangeText={setNotes} multiline numberOfLines={3} style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 12 }} />
          </Card>

          <Button label={t('aggregate.saveFinal')} onPress={() => save(true)} loading={busy} disabled={!result || !source} />
          <Button label={t('aggregate.saveDraft')} variant="secondary" onPress={() => save(false)} disabled={busy || !result || !source} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  h: { fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.text },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hc: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs, color: semantic.textMuted, includeFontPadding: false },
  stdNote: { fontFamily: fonts.body, fontSize: fontSize.xs, color: semantic.textMuted, lineHeight: 18 },
  cell: { borderRadius: radius.md },
  limitLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, paddingLeft: 72, paddingBottom: 4 },
  limitText: { flex: 1, fontFamily: fonts.body, fontSize: fontSize.xs, color: semantic.textMuted },
  statusText: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md },
  rowBad: { backgroundColor: semantic.dangerSoft },
  size: { width: 72, fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.text },
  input: {
    flex: 1,
    height: 48,
    paddingVertical: 0,
    textAlignVertical: 'center',
    borderWidth: 1,
    borderColor: semantic.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.body,
    fontSize: fontSize.md,
    color: semantic.text,
    backgroundColor: semantic.surface,
  },
  pass: { width: 72, textAlign: 'right', fontFamily: fonts.bodySemibold, fontSize: fontSize.md, color: semantic.text },
  x: { width: 36, height: 48, alignItems: 'center', justifyContent: 'center' },
  xText: { color: semantic.textMuted, fontSize: fontSize.md },
  kpis: { flexDirection: 'row', gap: spacing.sm },
  kpi: { flex: 1, gap: 2 },
  kpiLabel: { fontFamily: fonts.body, fontSize: fontSize.xs, color: semantic.textMuted },
  kpiValue: { fontFamily: fonts.display, fontSize: fontSize.lg, color: semantic.text },
  verdict: { fontFamily: fonts.bodySemibold, fontSize: fontSize.sm, color: semantic.textSoft },
  warn: { fontFamily: fonts.body, fontSize: fontSize.xs, color: semantic.warning },
});
