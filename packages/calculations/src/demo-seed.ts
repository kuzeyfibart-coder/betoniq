import { COMPRESSIVE_STRENGTH, calculateCompressiveStrength, type SpecimenType } from './concrete';

/**
 * Fills a freshly created demo company with about a month of realistic records.
 * Everything goes through the same RPCs a real user triggers (create_sample,
 * record_compressive_tests), so the sample numbers, schedules, strengths and the
 * conformity groups are produced by the real rules - nothing is inserted by hand.
 */

const DAY = 86_400_000;
const HOUR = 3_600_000;

type SpecimenRow = { id: string; specimen_type: string; planned_test_age_days: number | null; specimen_no: number };

type Site = { customer: string; site: string; cls: string; fck: number; slump: number; plate: string };

const SITES: Site[] = [
  { customer: 'Akın Yapı İnşaat', site: 'Güneş Sitesi A Blok', cls: 'C30/37', fck: 37, slump: 180, plate: '33 ABC 123' },
  { customer: 'Demirci Konut', site: 'Vadi Evleri', cls: 'C25/30', fck: 30, slump: 170, plate: '33 KLM 456' },
  { customer: 'Yıldız Altyapı', site: 'Organize Sanayi Yolu', cls: 'C20/25', fck: 25, slump: 160, plate: '33 TUV 789' },
];

/** Days ago for each demo sample (oldest first) and the site it belongs to. */
const PLAN: { ago: number; site: number }[] = [
  { ago: 31, site: 0 },
  { ago: 29, site: 1 },
  { ago: 26, site: 2 },
  { ago: 23, site: 0 },
  { ago: 20, site: 1 },
  { ago: 17, site: 0 },
  { ago: 14, site: 2 },
  { ago: 11, site: 1 },
  { ago: 9, site: 0 },
  { ago: 7, site: 2 },
  { ago: 5, site: 1 },
  { ago: 3, site: 0 },
  { ago: 1, site: 1 },
  { ago: 0, site: 0 },
];

/** Fixed, repeatable "noise" so the demo looks the same every time. */
const NOISE = [-2.4, 1.6, 0.8, 2.1, -1.2, -0.9, 1.9, -1.7, 0.4];
/** This sample (index in PLAN) is weak on purpose, so Uygunluk shows a failing group. */
const WEAK_INDEX = 4;

const load = (mpa: number) => Math.round(mpa * 22.5 * 10) / 10; // 150 mm cube: 22,500 mm²

/** The few Supabase calls the seeder needs (structural, so web and mobile clients both fit). */
export type DemoSeedClient = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  from: (table: string) => any;
};

export async function seedDemoData(sb: DemoSeedClient, companyId: string, onProgress?: (done: number, total: number) => void): Promise<void> {
  const now = Date.now();

  for (let i = 0; i < PLAN.length; i++) {
    const { ago, site: siteIdx } = PLAN[i]!;
    const s = SITES[siteIdx]!;
    const sampledAt = new Date(now - ago * DAY - ((i * 37) % 5) * HOUR - 30 * 60_000);
    const no = String(i + 1).padStart(3, '0');

    const { data: sampleId, error } = await sb.rpc('create_sample', {
      p_sample: {
        company_id: companyId,
        concrete_class: s.cls,
        consistency_class: 'S4',
        sampled_at: sampledAt.toISOString(),
        customer_name: s.customer,
        site_name: s.site,
        delivery_note_no: `IRS-${no}`,
        truck_plate: s.plate,
        truck_departure_time: '08:40',
        truck_arrival_time: '09:25',
        delivery: {
          delivery_no: `IRS-${no}`,
          customer_name: s.customer,
          site_name: s.site,
          truck_plate: s.plate,
          departure: '08:40',
          arrival: '09:25',
          concrete_class: s.cls,
          consistency_class: 'S4',
        },
        structural_element: ['Temel', 'Kolon', 'Perde', 'Döşeme'][i % 4],
        field_measurements: {
          slump_mm: s.slump + ((i * 10) % 30),
          concrete_temp_c: 18 + (i % 4),
          ambient_temp_c: 8 + (i % 6),
          air_content_pct: 2 + (i % 3) * 0.3,
        },
      },
      p_specimens: [
        { count: 3, type: 'cube_150', age: 7 },
        { count: 3, type: 'cube_150', age: 28 },
      ],
    });
    if (error || !sampleId) throw new Error(error?.message ?? 'Örnek numune oluşturulamadı.');

    const { data: specs, error: specError }: { data: SpecimenRow[] | null; error: { message: string } | null } = await sb
      .from('sample_specimens')
      .select('id, specimen_type, planned_test_age_days, specimen_no')
      .eq('sample_id', sampleId as string)
      .order('specimen_no');
    if (specError) throw new Error(specError.message);

    for (const age of [7, 28]) {
      const testedAt = new Date(sampledAt.getTime() + age * DAY + 2 * HOUR);
      if (testedAt.getTime() > now) continue; // not due yet: stays in the Kırım calendar
      const group = (specs ?? []).filter((x) => x.planned_test_age_days === age);
      if (!group.length) continue;
      const base = i === WEAK_INDEX ? s.fck - 9 : s.fck + 6;
      const target = age === 28 ? base : base * 0.7;
      const results = group.map((sp, k) => {
        const mpa = target + NOISE[(i + k) % NOISE.length]!;
        const r = calculateCompressiveStrength({ specimenType: sp.specimen_type as SpecimenType, loadKn: load(mpa) });
        return { specimen_id: sp.id, raw: { max_load_kn: load(mpa), failure_type: 'satisfactory' }, value: r.strengthMpa, details: r };
      });
      const { error: testError } = await sb.rpc('record_compressive_tests', {
        p_sample_id: sampleId as string,
        p_age_days: age,
        p_tested_at: testedAt.toISOString(),
        p_method: COMPRESSIVE_STRENGTH.method,
        p_version: COMPRESSIVE_STRENGTH.version,
        p_results: results,
      });
      if (testError) throw new Error(testError.message);
    }
    onProgress?.(i + 1, PLAN.length);
  }
}
