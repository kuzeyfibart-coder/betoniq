import { z } from 'zod';

import { optionalDecimal } from './aggregate';
import { msg } from './messages';
import { CONCRETE_CLASSES, CONSISTENCY_CLASS_VALUES } from './samples';

const text = (min: number, max: number, field: Parameters<typeof msg>[0]) =>
  z
    .string()
    .trim()
    .min(min, { error: msg('validation.textMin', { field, min }) })
    .max(max, { error: msg('validation.textMax', { field, max }) });

const optional = (max: number, field: Parameters<typeof msg>[0]) =>
  z
    .string()
    .trim()
    .max(max, { error: msg('validation.textMax', { field, max }) })
    .transform((v) => (v === '' ? null : v));

const optionalUuid = z
  .string()
  .transform((v) => (v === '' ? null : v))
  .pipe(z.uuid({ error: msg('validation.invalidId') }).nullable());

const consistency = z
  .string()
  .transform((v) => (v === '' ? null : v))
  .pipe(z.enum(CONSISTENCY_CLASS_VALUES, { error: msg('samples.v.consistency') }).nullable());

export const customerSchema = z.object({
  name: text(2, 300, 'production.f.customerName'),
  phone: optional(30, 'fields.phone'),
  contact_name: optional(200, 'production.f.contact'),
});

export const projectSchema = z.object({
  customer_id: z.uuid({ error: msg('production.v.customer') }),
  name: text(2, 300, 'production.f.siteName'),
  address: optional(500, 'fields.address'),
  building_inspection_firm: optional(200, 'production.f.inspection'),
});

export const recipeSchema = z.object({
  code: text(1, 40, 'production.f.recipeCode'),
  name: optional(200, 'production.f.recipeName'),
  concrete_class: z.enum(CONCRETE_CLASSES, { error: msg('samples.v.concreteClass') }),
  consistency_class: consistency,
  exposure_class: optional(60, 'production.f.exposure'),
  dmax_mm: optionalDecimal('production.f.dmax', { min: 4, max: 125 }),
  cement_type: optional(60, 'production.f.cementType'),
  cement_kg: optionalDecimal('production.f.cement', { min: 0, max: 1500 }),
  water_kg: optionalDecimal('production.f.water', { min: 0, max: 600 }),
  mineral_admixture: optional(100, 'production.f.mineral'),
  mineral_admixture_kg: optionalDecimal('production.f.mineralKg', { min: 0, max: 800 }),
  chemical_admixture: optional(100, 'production.f.chemical'),
  chemical_admixture_kg: optionalDecimal('production.f.chemicalKg', { min: 0, max: 100 }),
  aggregates: z
    .array(z.object({ aggregate_id: z.uuid(), kg: optionalDecimal('production.f.aggregateKg', { min: 0, max: 2500 }) }))
    .max(10),
  notes: optional(2000, 'aggregate.f.notes'),
});

export const deliverySchema = z.object({
  delivery_no: text(1, 60, 'production.f.deliveryNo'),
  departed_at: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, { error: msg('samples.v.dateTime') }),
  arrival_time: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: msg('samples.v.time') }).nullable()),
  plant_id: z.uuid({ error: msg('production.v.plant') }),
  customer_id: z.uuid({ error: msg('production.v.customer') }),
  project_id: optionalUuid,
  recipe_id: optionalUuid,
  concrete_class: z
    .string()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.enum(CONCRETE_CLASSES, { error: msg('samples.v.concreteClass') }).nullable()),
  consistency_class: consistency,
  truck_plate: optional(20, 'samples.f.truckPlate'),
  driver_name: optional(200, 'production.f.driver'),
  quantity_m3: optionalDecimal('production.f.quantity', { gt: 0, max: 999 }),
  pump_used: z.boolean(),
  notes: optional(2000, 'aggregate.f.notes'),
});
export type DeliveryInput = z.infer<typeof deliverySchema>;
