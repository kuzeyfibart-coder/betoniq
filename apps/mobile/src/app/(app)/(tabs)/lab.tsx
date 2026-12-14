import {
  COMPRESSIVE_STRENGTH,
  calculateCompressiveStrength,
  checkLabTemperature,
  checkLoadingRate,
  meanStrength,
  type SpecimenType,
} from '@betoniq/calculations';
import { colors, fonts, fontSize, radius, spacing, friendlyError, semantic } from '@betoniq/shared';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, LoadingView, Muted, Notice, Screen, TextField, Title } from '@/components/ui';
import { enqueue, isNetworkError, readCache, useOfflineQueue, writeCache } from '@/lib/offline-queue';
import { requireSupabase } from '@/lib/supabase';
import { useFocusTick } from '@/lib/use-focus-tick';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Spec = { id: string; sample_id: string; specimen_no: number; specimen_type: string; planned_test_age_days: number | null };
type Device = { id: string; name: string; dueOn: string | null };
type Group = { key: string; sampleId: string; sampleNo: string; age: number; due: string; label: string; specs: Spec[] };

const num = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/** Groups due until `limit`; null when the request failed because there is no connection. */
async function loadRows(companyId: string, limit: string) {
  const { data, error } = await requireSupabase().rpc('due_sample_groups', { p_company_id: companyId, p_until: limit });
  if (error) {
    if (isNetworkError(error)) return null;
    throw error;
  }
  return data ?? [];
}

/** "Kırım": the lab technician sees what is due and enters failure loads. */
export default function LabScreen() {
  const { activeCompany, permissions } = useCompany();
  const { t, locale } = useI18n();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [loads, setLoads] = useState<Record<string, string>>({});
  const [rates, setRates] = useState<Record<string, string>>({});
  const [labTemp, setLabTemp] = useState('');
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<Device[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [offline, setOffline] = useState(false);
  const queued = useOfflineQueue();
  const focusTick = useFocusTick();

  const fetchGroups = useCallback(async (): Promise<Group[]> => {
    if (!activeCompany) return [];
    const limit = new Date(Date.now() + 3 * 3600_000 + 7 * 86_400_000).toISOString().slice(0, 10);
    // Groups (sample + age) due within 7 days, computed in the database.
    const cacheName = `lab-groups-${activeCompany.company_id}.json`;
    let rows: Awaited<ReturnType<typeof loadRows>>;
    try {
      rows = await loadRows(activeCompany.company_id, limit);
    } catch {
      rows = null;
    }
    if (rows) {
      setOffline(false);
      void writeCache(cacheName, rows);
    } else {
      // No signal: show the list that was loaded last.
      setOffline(true);
      rows = await readCache<NonNullable<typeof rows>>(cacheName);
    }
    return (rows ?? []).map((r) => ({
      key: `${r.sample_id}-${r.age_days}`,
      sampleId: r.sample_id,
      sampleNo: r.sample_no,
      age: r.age_days,
      due: r.due_on,
      label: [r.concrete_class, r.site_name].filter(Boolean).join(' · '),
      specs: (r.specimens as unknown as { id: string; no: number; type: string }[]).map((s) => ({
        id: s.id,
        sample_id: r.sample_id,
        specimen_no: s.no,
        specimen_type: s.type,
        planned_test_age_days: r.age_days,
      })),
    }));
  }, [activeCompany]);

  useEffect(() => {
    let alive = true;
    fetchGroups().then((g) => {
      if (alive) setGroups(g);
    });
    return () => {
      alive = false;
    };
  }, [fetchGroups, focusTick]);
  useEffect(() => {
    if (!activeCompany) return;
    requireSupabase()
      .from('devices')
      .select('id, name, calibration_due_on')
      .eq('company_id', activeCompany.company_id)
      .eq('device_type', 'compression_machine')
      .eq('status', 'active')
      .is('deleted_at', null)
      .order('name')
      .then(({ data }) => setDevices((data ?? []).map((d) => ({ id: d.id, name: d.name, dueOn: d.calibration_due_on }))));
  }, [activeCompany]);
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
  // Groups whose results already wait in the queue are not shown again.
  const waiting = new Set(queued.filter((j) => j.kind === 'record_tests').map((j) => `${j.args.p_sample_id}-${j.args.p_age_days}`));
  const visible = groups.filter((g) => !waiting.has(g.key));

  async function save(g: Group) {
    setMsg(null);
    const entries = g.specs.filter((s) => num(loads[s.id] ?? '') !== null);
    if (!entries.length) return setMsg({ tone: 'error', text: t('samples.v.noResults') });
    let results;
    try {
      results = entries.map((s) => {
        const r = calculateCompressiveStrength({ specimenType: s.specimen_type as SpecimenType, loadKn: num(loads[s.id]!)! });
        const raw = {
          max_load_kn: num(loads[s.id]!)!,
          loading_rate_mpa_s: num(rates[s.id] ?? ''),
          lab_temp_c: num(labTemp),
          failure_type: 'satisfactory',
        };
        return { specimen_id: s.id, raw, value: r.strengthMpa, details: r };
      });
    } catch {
      return setMsg({ tone: 'error', text: t('samples.calc.load') });
    }
    setBusy(true);
    const args = {
      p_sample_id: g.sampleId,
      p_age_days: g.age,
      p_tested_at: new Date().toISOString(),
      p_method: COMPRESSIVE_STRENGTH.method,
      p_version: COMPRESSIVE_STRENGTH.version,
      p_results: results,
      ...(deviceId ? { p_device_id: deviceId } : {}),
    };
    let error: { message: string; code?: string } | null;
    try {
      ({ error } = await requireSupabase().rpc('record_compressive_tests', args));
    } catch (e) {
      error = { message: (e as Error).message };
    }
    if (error && isNetworkError(error)) {
      // No signal in the lab: keep the results (with the crush time) and send them later.
      await enqueue({
        kind: 'record_tests',
        companyId: activeCompany!.company_id,
        label: t('mobile.offlineTestLabel', { no: g.sampleNo, age: g.age }),
        args,
      });
      setBusy(false);
      setMsg({ tone: 'success', text: t('mobile.offlineSavedTest', { age: g.age }) });
      setOpen(null);
      { setLoads({}); setRates({}); }
      return;
    }
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error.message, locale) });
    setMsg({ tone: 'success', text: t('samples.testedSaved', { age: g.age }) });
    setOpen(null);
    { setLoads({}); setRates({}); }
    setGroups(await fetchGroups());
  }

  return (
    <Screen>
      <Title>{t('mobile.labTab')}</Title>
      <Muted>{t('mobile.labIntro')}</Muted>
      {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
      {offline ? <Notice tone="info">{t('mobile.offlineCached')}</Notice> : null}
      {visible.length === 0 ? <Notice tone="info">{t('samples.noneSoon')}</Notice> : null}
      {visible.map((g) => {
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
                {g.specs.map((s) => {
                  const rateCheck = checkLoadingRate(num(rates[s.id] ?? ''));
                  return (
                    <View key={s.id}>
                      <TextField
                        label={`#${s.specimen_no} · ${t(`samples.types.${s.specimen_type}` as never)} · ${t('samples.f.load')} (kN)`}
                        value={loads[s.id] ?? ''}
                        onChangeText={(v) => setLoads((p) => ({ ...p, [s.id]: v }))}
                        keyboardType="decimal-pad"
                      />
                      <TextField
                        label={`${t('samples.f.loadingRate')} (MPa/s)`}
                        value={rates[s.id] ?? ''}
                        onChangeText={(v) => setRates((p) => ({ ...p, [s.id]: v }))}
                        keyboardType="decimal-pad"
                        placeholder="0,6"
                      />
                      {rateCheck && rateCheck !== 'ok' ? (
                        <Notice tone="info">{t(rateCheck === 'low' ? 'samples.warnRateLow' : 'samples.warnRateHigh')}</Notice>
                      ) : null}
                    </View>
                  );
                })}
                <TextField
                  label={`${t('samples.f.labTemp')} (°C)`}
                  value={labTemp}
                  onChangeText={setLabTemp}
                  keyboardType="decimal-pad"
                  placeholder="20"
                />
                {checkLabTemperature(num(labTemp)) === 'low' ? <Notice tone="info">{t('samples.warnLabTempLow')}</Notice> : null}
                {checkLabTemperature(num(labTemp)) === 'high' ? <Notice tone="info">{t('samples.warnLabTempHigh')}</Notice> : null}
                {devices.length > 0 ? (
                  <View style={styles.devices}>
                    <Text style={styles.deviceLabel}>{t('labTests.f.equipment' as never)}</Text>
                    {[{ id: '', name: t('labTests.noEquipment' as never), dueOn: null as string | null }, ...devices].map((d) => {
                      const expired = d.id !== '' && (!d.dueOn || d.dueOn < today);
                      const on = (deviceId ?? '') === d.id;
                      return (
                        <Pressable key={d.id || 'none'} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => setDeviceId(d.id || null)} style={[styles.chip, on ? styles.chipOn : null]}>
                          <Text style={[styles.chipText, on ? styles.chipTextOn : null]}>
                            {d.name}
                            {expired ? ` — ${t('labTests.expiredShort' as never)}` : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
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
  ageLate: { backgroundColor: semantic.danger },
  ageToday: { backgroundColor: semantic.warning },
  ageNum: { fontFamily: fonts.display, fontSize: fontSize.lg, color: semantic.text, lineHeight: fontSize.lg + 2 },
  ageUnit: { fontFamily: fonts.body, fontSize: 10, color: semantic.text },
  no: { fontFamily: fonts.display, fontSize: fontSize.md, color: semantic.text },
  meta: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  body: { marginTop: spacing.md, gap: spacing.xs },
  devices: { gap: spacing.xs, marginTop: spacing.sm },
  deviceLabel: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  chip: { borderWidth: 1, borderColor: semantic.border, borderRadius: radius.lg, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  chipOn: { backgroundColor: colors.amber500, borderColor: colors.amber500 },
  chipText: { fontFamily: fonts.body, fontSize: fontSize.md, color: semantic.text },
  chipTextOn: { color: colors.graphite950 },
  mean: { fontFamily: fonts.display, fontSize: fontSize.lg, color: semantic.text, marginVertical: spacing.sm },
});
