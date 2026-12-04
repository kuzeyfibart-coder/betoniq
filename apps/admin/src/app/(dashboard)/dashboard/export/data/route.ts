import { fetchAllPages, type MessageKey, type Permission } from '@betoniq/shared';
import ExcelJS from 'exceljs';

import { requireActiveCompany } from '@/lib/auth';
import { volumes, type VolumeSample } from '@/lib/conformity';
import { listSavedDecisions } from '@/lib/conformity-store';
import { deviceNames, listDevices } from '@/lib/equipment';
import { getLocale, getT } from '@/lib/i18n';
import { physicalOutputs, physicalSpecByCode } from '@/lib/physical-tests';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const DATASETS = ['samples', 'compression', 'conformity', 'aggregate', 'equipment'] as const;
type Dataset = (typeof DATASETS)[number];

/** Who may export what. The queries below also run with the user's own JWT, so RLS applies on top. */
const ALLOWED: Record<Dataset, Permission[]> = {
  samples: ['samples.write', 'lab.write', 'lab.approve', 'quality.write'],
  compression: ['lab.write', 'lab.approve', 'quality.write', 'reports.run'],
  conformity: ['lab.approve', 'quality.write', 'reports.run'],
  aggregate: ['aggregate.write', 'lab.approve', 'quality.write', 'reports.run'],
  equipment: ['devices.manage', 'lab.write', 'aggregate.write', 'lab.approve'],
};

const MAX_ROWS = 20_000;
const TR_OFFSET_MS = 3 * 3600_000;

type Cell = string | number | null;

/** "2026-11-30 09:15" in Türkiye time. */
function trDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Date(Date.parse(iso) + TR_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' ');
}

/** CSV-escape one value (RFC 4180) and neutralise spreadsheet formula injection. */
function csvCell(value: Cell): string {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s))) s = `'${s}`;
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

type Table = { sheet: string; header: string[]; rows: Cell[][]; truncated: boolean };

function range(from: string | null, to: string | null) {
  const today = new Date(Date.now() + TR_OFFSET_MS).toISOString().slice(0, 10);
  const end = to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? to : today;
  const start =
    from && /^\d{4}-\d{2}-\d{2}$/.test(from)
      ? from
      : new Date(Date.parse(`${end}T12:00:00Z`) - 90 * 86_400_000).toISOString().slice(0, 10);
  return {
    start,
    end,
    startIso: new Date(Date.parse(`${start}T00:00:00+03:00`)).toISOString(),
    endIso: new Date(Date.parse(`${end}T00:00:00+03:00`) + 86_400_000).toISOString(),
  };
}

export async function GET(request: Request) {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const url = new URL(request.url);
  const dataset = url.searchParams.get('dataset') as Dataset | null;
  const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx';
  if (!dataset || !DATASETS.includes(dataset)) return new Response('Bad request', { status: 400 });
  if (!ALLOWED[dataset].some((p) => permissions.has(p))) return new Response('Forbidden', { status: 403 });

  const r = range(url.searchParams.get('from'), url.searchParams.get('to'));
  const companyId = company.company_id;
  const supabase = await createSupabaseServerClient();
  const col = (k: string) => t(`exportData.cols.${k}` as MessageKey);
  const confLabel = (c: string | null | undefined) => (c ? t(`samples.conf.${c}` as MessageKey) : '');
  let table: Table | null = null;

  if (dataset === 'samples') {
    const all = await fetchAllPages(
      (a, b) =>
        supabase
          .from('samples')
          .select('sample_no, sampled_at, concrete_class, customer_name, site_name, delivery_note_no, truck_plate, truck_departure_time, truck_arrival_time, field_measurements, status')
          .eq('company_id', companyId)
          .is('deleted_at', null)
          .gte('sampled_at', r.startIso)
          .lt('sampled_at', r.endIso)
          .order('sampled_at', { ascending: false })
          .order('id')
          .range(a, b),
      { maxRows: MAX_ROWS },
    );
    if (!all) return new Response('Server error', { status: 500 });
    table = {
      sheet: t('exportData.datasets.samples'),
      header: ['sampleNo', 'sampledAt', 'concreteClass', 'customer', 'site', 'deliveryNote', 'truckPlate', 'departure', 'arrival', 'slump', 'concreteTemp', 'status'].map(col),
      truncated: all.truncated,
      rows: all.rows.map((s) => {
        const fm = (s.field_measurements ?? {}) as { slump_mm?: number; concrete_temp_c?: number };
        return [
          s.sample_no,
          trDateTime(s.sampled_at),
          s.concrete_class,
          s.customer_name,
          s.site_name,
          s.delivery_note_no,
          s.truck_plate,
          s.truck_departure_time?.slice(0, 5) ?? null,
          s.truck_arrival_time?.slice(0, 5) ?? null,
          fm.slump_mm ?? null,
          fm.concrete_temp_c ?? null,
          t(`samples.status.${s.status}` as MessageKey),
        ];
      }),
    };
  }

  if (dataset === 'compression') {
    type Row = {
      calc_value: number | string | null;
      raw_measurements: { max_load_kn?: number } | null;
      sample_specimens: { specimen_no: number; specimen_type: string } | null;
      test_sessions: {
        tested_at: string | null;
        test_age_days: number | null;
        device_id: string | null;
        calibration_id: string | null;
        samples: { sample_no: string; sampled_at: string; concrete_class: string | null; site_name: string | null } | null;
      } | null;
    };
    const all = await fetchAllPages(
      (a, b) =>
        supabase
          .from('test_results')
          .select(
            'calc_value, raw_measurements, status, sample_specimens(specimen_no, specimen_type), test_sessions!inner(tested_at, test_age_days, device_id, calibration_id, samples(sample_no, sampled_at, concrete_class, site_name))',
          )
          .eq('company_id', companyId)
          .neq('status', 'invalidated')
          .gte('test_sessions.tested_at', r.startIso)
          .lt('test_sessions.tested_at', r.endIso)
          .order('measured_at', { ascending: false })
          .order('id')
          .range(a, b),
      { maxRows: MAX_ROWS },
    );
    if (!all) return new Response('Server error', { status: 500 });
    const rows = all.rows as unknown as Row[];
    const names = await deviceNames(companyId, rows.map((x) => x.test_sessions?.device_id).filter((x): x is string => Boolean(x)));
    table = {
      sheet: t('exportData.datasets.compression'),
      header: ['sampleNo', 'sampledAt', 'concreteClass', 'site', 'specimenNo', 'specimenType', 'ageDays', 'testedAt', 'loadKn', 'strengthMpa', 'equipment', 'calibration'].map(col),
      truncated: all.truncated,
      rows: rows.map((x) => [
        x.test_sessions?.samples?.sample_no ?? null,
        trDateTime(x.test_sessions?.samples?.sampled_at),
        x.test_sessions?.samples?.concrete_class ?? null,
        x.test_sessions?.samples?.site_name ?? null,
        x.sample_specimens?.specimen_no ?? null,
        x.sample_specimens?.specimen_type ?? null,
        x.test_sessions?.test_age_days ?? null,
        trDateTime(x.test_sessions?.tested_at),
        x.raw_measurements?.max_load_kn ?? null,
        x.calc_value === null ? null : Number(x.calc_value),
        x.test_sessions?.device_id ? (names.get(x.test_sessions.device_id) ?? '') : '',
        x.test_sessions?.device_id ? (x.test_sessions.calibration_id ? t('exportData.valid') : t('exportData.missing')) : '',
      ]),
    };
  }

  if (dataset === 'conformity') {
    const days = Math.min(800, Math.max(1, Math.ceil((Date.now() - Date.parse(r.startIso)) / 86_400_000) + 1));
    const [samples, saved] = await Promise.all([
      fetchAllPages(
        (a, b) =>
          supabase
            .from('samples')
            .select(
              'id, sample_no, sampled_at, concrete_class, site_name, customer_name, sample_specimens(id, specimen_type, planned_test_age_days, status), test_sessions(test_age_days, test_results(sample_specimen_id, calc_value, status))',
            )
            .eq('company_id', companyId)
            .is('deleted_at', null)
            .neq('status', 'cancelled')
            .gte('sampled_at', new Date(Date.now() - days * 86_400_000).toISOString())
            .order('sampled_at', { ascending: false })
            .order('id')
            .range(a, b),
        { pageSize: 500, maxRows: 10_000 },
      ),
      listSavedDecisions(companyId),
    ]);
    if (!samples || !saved) return new Response('Server error', { status: 500 });
    const list = volumes(samples.rows as unknown as VolumeSample[]).filter((v) => v.day >= r.start && v.day <= r.end);
    table = {
      sheet: t('exportData.datasets.conformity'),
      header: ['day', 'site', 'customer', 'concreteClass', 'fck', 'samples', 'n', 'fcm', 'lowest', 'calcDecision', 'savedDecision', 'savedAt', 'standard'].map(col),
      truncated: samples.truncated,
      rows: list.map((v) => {
        const s = saved.get(v.key);
        return [
          v.day,
          v.site,
          v.customer,
          v.concreteClass,
          v.fck,
          v.samples.map((x) => x.no).join(', '),
          v.group?.n ?? 0,
          v.group?.fcm ?? null,
          v.group?.minCriterion?.lowest ?? null,
          confLabel(v.group?.conformity ?? 'no_data'),
          s ? confLabel(s.decision) : '',
          s ? trDateTime(s.evaluated_at) : '',
          s ? 'TS 13515 Ek B1' : '',
        ];
      }),
    };
  }

  if (dataset === 'aggregate') {
    type Row = {
      device_id: string | null;
      calibration_id: string | null;
      tested_at: string | null;
      sample_ref: string | null;
      conformity: string;
      status: string;
      calc_results: Record<string, unknown> | null;
      test_methods: { code: string } | null;
      aggregate_sources: { name: string; size_fraction: string | null } | null;
    };
    const all = await fetchAllPages(
      (a, b) =>
        supabase
          .from('aggregate_tests')
          .select('device_id, calibration_id, tested_at, sample_ref, conformity, status, calc_results, test_methods!inner(code), aggregate_sources!inner(name, size_fraction)')
          .eq('company_id', companyId)
          .is('deleted_at', null)
          .neq('status', 'invalidated')
          .gte('tested_at', r.startIso)
          .lt('tested_at', r.endIso)
          .order('tested_at', { ascending: false })
          .order('id')
          .range(a, b),
      { maxRows: MAX_ROWS },
    );
    if (!all) return new Response('Server error', { status: 500 });
    const rows = all.rows as unknown as Row[];
    const names = await deviceNames(companyId, rows.map((x) => x.device_id).filter((x): x is string => Boolean(x)));
    const kindTitle: Record<string, MessageKey> = {
      AGG_SIEVE: 'labTests.kind.sieve.title',
      AGG_METHYLENE_BLUE: 'labTests.kind.mb.title',
      AGG_WATER_ABSORPTION: 'labTests.kind.waterAbsorption.title',
      AGG_MOISTURE: 'labTests.kind.moisture.title',
      AGG_BULK_DENSITY: 'labTests.kind.bulkDensity.title',
    };
    table = {
      sheet: t('exportData.datasets.aggregate'),
      header: ['testedAt', 'aggregate', 'fraction', 'test', 'result', 'unit', 'conformity', 'sampleRef', 'equipment', 'calibration'].map(col),
      truncated: all.truncated,
      rows: rows.map((x) => {
        const code = x.test_methods?.code ?? '';
        const calc = x.calc_results;
        let result: number | null = null;
        let unit = '';
        if (code === 'AGG_SIEVE') {
          result = typeof calc?.finesPct === 'number' ? calc.finesPct : null;
          unit = '% (0.063)';
        } else if (code === 'AGG_METHYLENE_BLUE') {
          result = typeof calc?.mbValue === 'number' ? calc.mbValue : null;
          unit = 'g/kg';
        } else {
          const spec = physicalSpecByCode(code);
          const main = spec ? physicalOutputs(spec, calc).find((o) => o.main) : undefined;
          result = main?.value ?? null;
          unit = main?.unit ?? '';
        }
        return [
          trDateTime(x.tested_at),
          x.aggregate_sources?.name ?? null,
          x.aggregate_sources?.size_fraction?.replace('-', '/') ?? null,
          kindTitle[code] ? t(kindTitle[code]) : code,
          result,
          unit,
          t(`aggregate.conformity.${x.conformity}` as MessageKey),
          x.sample_ref,
          x.device_id ? (names.get(x.device_id) ?? '') : '',
          x.device_id ? (x.calibration_id ? t('exportData.valid') : t('exportData.missing')) : '',
        ];
      }),
    };
  }

  if (dataset === 'equipment') {
    const today = new Date(Date.now() + TR_OFFSET_MS).toISOString().slice(0, 10);
    const devices = await listDevices(companyId, today);
    if (!devices) return new Response('Server error', { status: 500 });
    table = {
      sheet: t('exportData.datasets.equipment'),
      header: ['name', 'type', 'manufacturer', 'model', 'serial', 'asset', 'status', 'lastCal', 'nextCal', 'calStatus'].map(col),
      truncated: false,
      rows: devices.map((d) => [
        d.name,
        t(`equipment.type.${d.device_type}` as MessageKey),
        d.manufacturer,
        d.model,
        d.serial_no,
        d.asset_tag,
        t(`equipment.status.${d.status}` as MessageKey),
        d.last_calibrated_on,
        d.calibration_due_on,
        t(`equipment.cal.${d.cal}` as MessageKey),
      ]),
    };
  }

  if (!table) return new Response('Bad request', { status: 400 });
  const stamp = new Date().toISOString().slice(0, 10);
  const base = `betoniq-${dataset}-${stamp}`;
  const noteRow = table.truncated ? [[t('samples.truncated')]] : [];
  void locale;

  if (format === 'csv') {
    const body = [table.header, ...table.rows, ...noteRow].map((row) => row.map(csvCell).join(';')).join('\r\n');
    // BOM so Excel opens UTF-8 (Turkish characters) correctly; ';' separator for Turkish locale.
    return new Response(`﻿${body}\r\n`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${base}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'BetonIQ';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(table.sheet.slice(0, 31));
  sheet.addRow(table.header);
  for (const row of table.rows) sheet.addRow(row);
  for (const row of noteRow) sheet.addRow(row);
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF4F8' } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: table.header.length } };
  sheet.columns.forEach((c, i) => {
    const longest = Math.max(table.header[i]?.length ?? 8, ...table.rows.slice(0, 200).map((row) => String(row[i] ?? '').length));
    c.width = Math.min(40, Math.max(10, longest + 2));
  });
  const buffer = await workbook.xlsx.writeBuffer();
  return new Response(buffer as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${base}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
