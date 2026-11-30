import { describe, expect, it } from 'vitest';

import { sampleSchema } from './index';

const base = {
  delivery_id: '',
  sampled_at: '2026-12-01T09:00',
  plant_id: '',
  concrete_class: 'C30/37',
  customer_name: '',
  site_name: '',
  delivery_note_no: '',
  consistency_class: 'S4',
  structural_element: '',
  sampling_location: '',
  notes: '',
  slump_mm: '',
  concrete_temp_c: '',
  ambient_temp_c: '',
  air_content_pct: '',
  fresh_density: '',
  specimens: [{ count: '3', type: 'cube_150', age: '28', curing: 'water_tank' }],
};

describe('sample form times', () => {
  it('accepts HH:MM from a time input', () => {
    const r = sampleSchema.safeParse({ ...base, truck_plate: '', truck_departure_time: '15:23', truck_arrival_time: '17:24' });
    expect(r.success).toBe(true);
    if (r.success) expect([r.data.truck_departure_time, r.data.truck_arrival_time]).toEqual(['15:23', '17:24']);
  });
  it('accepts empty and rejects impossible times', () => {
    expect(sampleSchema.safeParse({ ...base, truck_plate: '', truck_departure_time: '', truck_arrival_time: '' }).success).toBe(true);
    expect(sampleSchema.safeParse({ ...base, truck_plate: '', truck_departure_time: '25:00', truck_arrival_time: '' }).success).toBe(false);
  });
});
