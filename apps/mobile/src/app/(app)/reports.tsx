import { colors, fonts, fontSize, formatDate, radius, semantic, spacing } from '@betoniq/shared';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { router, useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Notice, Screen } from '@/components/ui';
import { requireSupabase } from '@/lib/supabase';
import { useCompany } from '@/providers/company-provider';
import { useI18n } from '@/providers/i18n-provider';

type Summary = { samples: number; ncs: number; agg: number; aggBad: number; ncList: { id: string; nc_no: string; title: string; status: string }[] };

const TR_OFFSET = 3 * 3600_000;

/** "Raporlar": monthly summary of samples, nonconformities and aggregate tests (printable reports stay on the web). */
export default function ReportsScreen() {
  const { activeCompany } = useCompany();
  const { t, locale } = useI18n();
  const now = new Date(Date.now() + TR_OFFSET);
  const [ym, setYm] = useState({ y: now.getUTCFullYear(), m: now.getUTCMonth() });
  const [data, setData] = useState<Summary | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!activeCompany) return;
    // Month boundaries in Turkish time (UTC+3).
    const from = new Date(Date.UTC(ym.y, ym.m, 1) - TR_OFFSET).toISOString();
    const to = new Date(Date.UTC(ym.y, ym.m + 1, 1) - TR_OFFSET).toISOString();
    const sb = requireSupabase();
    const id = activeCompany.company_id;
    const [s, n, a] = await Promise.all([
      sb.from('samples').select('id', { count: 'exact', head: true }).eq('company_id', id).is('deleted_at', null).neq('status', 'cancelled').gte('sampled_at', from).lt('sampled_at', to),
      sb.from('nonconformities').select('id, nc_no, title, status').eq('company_id', id).is('deleted_at', null).gte('detected_at', from).lt('detected_at', to).order('detected_at', { ascending: false }).limit(50),
      sb.from('aggregate_tests').select('conformity').eq('company_id', id).is('deleted_at', null).gte('created_at', from).lt('created_at', to).limit(1000),
    ]);
    setError(Boolean(s.error || n.error || a.error));
    setData({
      samples: s.count ?? 0,
      ncs: (n.data ?? []).length,
      agg: (a.data ?? []).length,
      aggBad: (a.data ?? []).filter((r) => r.conformity === 'nonconforming').length,
      ncList: n.data ?? [],
    });
  }, [activeCompany, ym]);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const move = (d: number) => {
    setData(null);
    setYm(({ y, m }) => {
      const t0 = new Date(Date.UTC(y, m + d, 1));
      return { y: t0.getUTCFullYear(), m: t0.getUTCMonth() };
    });
  };
  const monthLabel = new Date(Date.UTC(ym.y, ym.m, 15)).toLocaleDateString(locale === 'en' ? 'en-US' : 'tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const isCurrent = ym.y === now.getUTCFullYear() && ym.m === now.getUTCMonth();
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  async function sharePdf() {
    if (!data || !activeCompany) return;
    setPdfError(null);
    setPdfBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) throw new Error(t('mobile.repPdfUnavailable'));
      const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const rows = data.ncList
        .map((nc) => `<tr><td>${esc(nc.nc_no)}</td><td>${esc(nc.title)}</td><td>${esc(t(`quality.status.${nc.status}` as never))}</td></tr>`)
        .join('');
      const html = `<html><head><meta charset="utf-8"/><style>
        body{font-family:Helvetica,Arial,sans-serif;color:#14262E;padding:24px}
        h1{font-size:22px;margin:0}h2{font-size:15px;margin:22px 0 8px}
        .sub{color:#555;font-size:13px;margin:4px 0 18px}
        .kpis{display:flex;gap:12px}.kpi{flex:1;border:1px solid #bbb;border-radius:8px;padding:10px}
        .kpi b{font-size:24px;display:block}.kpi span{font-size:12px;color:#555}
        table{width:100%;border-collapse:collapse;font-size:13px}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left}
        .foot{margin-top:28px;font-size:11px;color:#777}
      </style></head><body>
        <h1>${esc(activeCompany.display_name ?? activeCompany.company_name)}</h1>
        <div class="sub">${esc(t('mobile.repPdfTitle'))} · ${esc(monthLabel)}</div>
        <div class="kpis">
          <div class="kpi"><b>${data.samples}</b><span>${esc(t('reports.kpiSamples'))}</span></div>
          <div class="kpi"><b>${data.ncs}</b><span>${esc(t('reports.kpiNcs'))}</span></div>
          <div class="kpi"><b>${data.agg}</b><span>${esc(t('reports.kpiAgg'))}</span></div>
        </div>
        ${data.agg > 0 ? `<p>${esc(t('reports.aggLine', { total: data.agg, bad: data.aggBad }))}</p>` : ''}
        <h2>${esc(t('reports.ncTitle'))}</h2>
        ${data.ncList.length === 0 ? `<p>${esc(t('reports.noNc'))}</p>` : `<table>${rows}</table>`}
        <div class="foot">${esc(t('mobile.repPdfGenerated'))}: ${esc(formatDate(locale, new Date()))} · BetonIQ</div>
      </body></html>`;
      // Write the PDF bytes into our own cache file: the print path itself is not shareable in Expo Go.
      const { base64 } = await Print.printToFileAsync({ html, base64: true });
      if (!base64) throw new Error(t('mobile.repPdfError'));
      const raw = atob(base64);
      const bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
      const target = new File(Paths.cache, `BetonIQ-Ozet-${ym.y}-${String(ym.m + 1).padStart(2, '0')}.pdf`);
      if (target.exists) target.delete();
      target.create();
      await target.write(bytes);
      await Sharing.shareAsync(target.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: t('mobile.repPdfTitle') });
    } catch (e) {
      setPdfError((e as Error).message || t('mobile.repPdfError'));
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <Screen underHeader>
      <Text style={styles.intro}>{t('mobile.repIntro')}</Text>
      <View style={styles.monthRow}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('mobile.repPrev')} onPress={() => move(-1)} style={styles.navBtn}>
          <Text style={styles.navText}>‹</Text>
        </Pressable>
        <Text style={styles.month}>{monthLabel}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('mobile.repNext')} onPress={() => move(1)} disabled={isCurrent} style={[styles.navBtn, isCurrent && styles.navOff]}>
          <Text style={styles.navText}>›</Text>
        </Pressable>
      </View>
      {error ? <Notice tone="error">{t('samples.loadError')}</Notice> : null}
      <View style={styles.kpis}>
        <Kpi value={data?.samples} label={t('reports.kpiSamples')} />
        <Kpi value={data?.ncs} label={t('reports.kpiNcs')} />
        <Kpi value={data?.agg} label={t('reports.kpiAgg')} />
      </View>
      {data && data.agg > 0 ? <Text style={styles.line}>{t('reports.aggLine', { total: data.agg, bad: data.aggBad })}</Text> : null}
      <Text style={styles.section}>{t('reports.ncTitle')}</Text>
      {data && data.ncList.length === 0 ? <Text style={styles.empty}>{t('reports.noNc')}</Text> : null}
      {(data?.ncList ?? []).map((nc) => (
        <Pressable key={nc.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/quality-detail', params: { id: nc.id } })} style={styles.nc}>
          <Text style={styles.ncNo}>{nc.nc_no}</Text>
          <Text style={styles.ncTitle} numberOfLines={2}>
            {nc.title}
          </Text>
          <Text style={styles.ncStatus}>{t(`quality.status.${nc.status}` as never)}</Text>
        </Pressable>
      ))}
      {pdfError ? <Notice tone="error">{pdfError}</Notice> : null}
      <Button label={t('mobile.repPdfButton')} variant="secondary" onPress={sharePdf} loading={pdfBusy} disabled={!data || pdfBusy} />
    </Screen>
  );
}

function Kpi({ value, label }: { value: number | undefined; label: string }) {
  return (
    <View style={styles.kpi}>
      <Text style={styles.kpiValue}>{value ?? '—'}</Text>
      <Text style={styles.kpiLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted, lineHeight: 20 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { width: 48, height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: semantic.border, backgroundColor: semantic.surface, alignItems: 'center', justifyContent: 'center' },
  navOff: { opacity: 0.35 },
  navText: { fontFamily: fonts.display, fontSize: fontSize.xl, color: semantic.text, lineHeight: fontSize.xl + 4 },
  month: { fontFamily: fonts.display, fontSize: fontSize.lg, color: colors.amber500, textTransform: 'capitalize' },
  kpis: { flexDirection: 'row', gap: spacing.sm },
  kpi: { flex: 1, backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, padding: spacing.md },
  kpiValue: { fontFamily: fonts.display, fontSize: fontSize.xl, color: semantic.text },
  kpiLabel: { fontFamily: fonts.body, fontSize: fontSize.xs, color: semantic.textMuted },
  line: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textSoft },
  section: { fontFamily: fonts.bodySemibold, fontSize: fontSize.md, color: semantic.text, marginTop: spacing.sm },
  empty: { fontFamily: fonts.body, fontSize: fontSize.sm, color: semantic.textMuted },
  nc: { backgroundColor: semantic.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: semantic.border, padding: spacing.md, gap: 2 },
  ncNo: { fontFamily: fonts.display, fontSize: fontSize.sm, color: semantic.textMuted },
  ncTitle: { fontFamily: fonts.bodyMedium, fontSize: fontSize.md, color: semantic.text },
  ncStatus: { fontFamily: fonts.bodySemibold, fontSize: fontSize.xs, color: semantic.link },
});
