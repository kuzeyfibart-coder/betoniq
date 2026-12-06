import { METHYLENE_BLUE, calculateMethyleneBlue, effectiveMbMax, evaluateMethyleneBlue } from '@betoniq/calculations';
import { colors, fonts, fontSize, friendlyError, spacing, semantic } from '@betoniq/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { ChoiceChips } from '@/components/choice';
import { PickerField } from '@/components/picker';
import { Button, Card, LoadingView, Notice, Screen, TextField } from '@/components/ui';
import { methodId, rangeStatus, toNum, todayIso, useAggregateLookups } from '@/lib/aggregate-entry';
import { requireSupabase } from '@/lib/supabase';
import { useAuth } from '@/providers/auth-provider';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

/** "Metilen mavisi": MB value is calculated live from sample mass and dye volume. */
export default function AggregateMb() {
  const { session } = useAuth();
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const { sources, devices, failed } = useAggregateLookups(['scale', 'oven', 'sieve_set']);
  const [sourceName, setSourceName] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [mass, setMass] = useState('');
  const [dye, setDye] = useState('');
  const [sampleRef, setSampleRef] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const source = sources?.find((s) => s.name === sourceName) ?? null;
  const calc = useMemo(() => {
    const m = toNum(mass);
    const v = toNum(dye);
    if (m === null || v === null) return null;
    try {
      return { result: calculateMethyleneBlue({ sampleMassG: m, dyeVolumeMl: v }), problem: null as string | null };
    } catch (e) {
      return { result: null, problem: (e as { code?: string }).code ?? 'sampleMass' };
    }
  }, [mass, dye]);
  const verdict = calc?.result && source ? evaluateMethyleneBlue(calc.result.mbValue, source.limits) : null;
  const limitMax = source ? effectiveMbMax(source.limits) : null;
  const mbState = calc?.result && limitMax !== null ? rangeStatus(calc.result.mbValue, null, limitMax) : 'inside';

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
    if (!calc?.result || !verdict) return setError(calc?.problem ? t(`aggregate.calc.${calc.problem}` as never) : t('aggregate.chartEmpty'));
    setBusy(true);
    try {
      const method = await methodId('AGG_METHYLENE_BLUE');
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
          raw_measurements: { sample_mass_g: toNum(mass), dye_volume_ml: toNum(dye) },
          calc_results: JSON.parse(JSON.stringify({ ...calc.result, limit: effectiveMbMax(source.limits), failures: verdict.failures })),
          calculation_method: METHYLENE_BLUE.method,
          calculation_version: METHYLENE_BLUE.version,
          calculated_at: new Date().toISOString(),
          conformity: verdict.conformity,
          status: final ? 'final' : 'draft',
          notes: notes.trim() || null,
        });
      if (err) return setError(friendlyError(err.message, locale));
      router.replace('/aggregate');
    } finally {
      setBusy(false);
    }
  }

  const bad = verdict?.conformity === 'nonconforming';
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
            <Text style={styles.intro}>{t('aggregate.mbIntro')}</Text>
            <PickerField label={t('aggregate.f.aggregate')} value={sourceName} onChange={setSourceName} options={sources.map((s) => s.name)} title={t('aggregate.choose')} allowNew={false} />
            <TextField label={`${t('aggregate.f.sampleMass')} (M1, g)`} value={mass} onChangeText={setMass} keyboardType="decimal-pad" />
            <TextField label={`${t('aggregate.f.dyeVolume')} (V1, ml)`} value={dye} onChangeText={setDye} keyboardType="decimal-pad" />
          </Card>

          {calc?.result ? (
            <Card>
              <Text style={styles.kpiLabel}>{t('aggregate.mbValue')}</Text>
              <Text style={[styles.kpiValue, bad && { color: semantic.danger }]}>{calc.result.mbValue.toLocaleString('tr-TR')} g/kg</Text>
              {limitMax !== null ? (
                <>
                  <Text style={styles.intro}>{t('mobile.aggMbLimit' as never, { max: limitMax.toLocaleString('tr-TR') } as never)}</Text>
                  <Text style={[styles.verdict, mbState === 'above' && { color: semantic.danger }, mbState === 'edge' && { color: semantic.warning }, mbState === 'inside' && { color: semantic.success }]}>
                    {t(('mobile.agg' + { above: 'Above', edge: 'Edge', inside: 'Inside', below: 'Inside' }[mbState]) as never)}
                  </Text>
                </>
              ) : source ? (
                <Text style={styles.intro}>{t('mobile.aggMbNoLimit' as never)}</Text>
              ) : null}
              <Text style={styles.intro}>{t('aggregate.mbFormula')}</Text>
            </Card>
          ) : calc?.problem ? (
            <Notice tone="error">{t(`aggregate.calc.${calc.problem}` as never)}</Notice>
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

          <Button label={t('aggregate.saveFinal')} onPress={() => save(true)} loading={busy} disabled={!calc?.result || !source} />
          <Button label={t('aggregate.saveDraft')} variant="secondary" onPress={() => save(false)} disabled={busy || !calc?.result || !source} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted, lineHeight: 20 },
  kpiLabel: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  kpiValue: { fontFamily: fonts.display, fontSize: fontSize.xl, color: semantic.text },
  verdict: { fontFamily: fonts.bodySemibold, fontSize: fontSize.md, color: semantic.textSoft, marginBottom: spacing.xs },
});
