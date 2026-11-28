import type { TestDb } from './db.js';

/** Fixed user ids so failures are easy to read. */
export const U = {
  alice: '00000000-0000-4000-a000-00000000000a', // company_admin @ A
  bob: '00000000-0000-4000-a000-00000000000b', // laboratory_technician @ A
  carol: '00000000-0000-4000-a000-00000000000c', // quality_manager @ A (DISABLED)
  dave: '00000000-0000-4000-a000-00000000000d', // quality_manager @ A + laboratory_technician @ B
  erin: '00000000-0000-4000-a000-00000000000e', // company_admin @ B
  frank: '00000000-0000-4000-a000-00000000000f', // field_operator @ A, restricted to plant A1
  grace: '00000000-0000-4000-a000-000000000010', // customer_viewer @ A for customer A1
  oscar: '00000000-0000-4000-a000-000000000011', // no memberships
  paul: '00000000-0000-4000-a000-000000000012', // production_operator @ A
} as const;

export interface Fixture {
  companyA: string;
  companyB: string;
  plantA1: string;
  plantA2: string;
  plantB1: string;
  customerA1: string;
  customerA2: string;
  customerB1: string;
  projectA1: string;
  projectA2: string;
  projectB1: string;
  deliveryA1: string;
  deliveryA2: string;
  sampleA1: string;
  sampleA2: string;
  sampleB1: string;
  methodCompressive: string;
}

async function one<T>(promise: Promise<T[]>): Promise<T> {
  const rows = await promise;
  if (rows.length !== 1) throw new Error(`expected exactly one row, got ${rows.length}`);
  return rows[0] as T;
}

async function id(db: TestDb, sql: string, params: unknown[]): Promise<string> {
  return (await one(db.admin<{ id: string }>(sql, params))).id;
}

export async function seedFixture(db: TestDb): Promise<Fixture> {
  for (const [name, userId] of Object.entries(U)) {
    await db.admin(
      `insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`,
      [userId, `${name}@example.test`, JSON.stringify({ full_name: name })],
    );
  }

  // Tenants are created through the public RPC, exactly as the apps do.
  const companyA = (
    await one(
      db.as<{ id: string }>(U.alice, `select public.create_company('Anadolu Hazır Beton', 'ready_mix_plant', 'Merkez Tesis', 'A1') as id`),
    )
  ).id;
  const companyB = (
    await one(
      db.as<{ id: string }>(U.erin, `select public.create_company('Ege Yapı Laboratuvarı', 'independent_lab', 'Merkez Laboratuvar', 'B1') as id`),
    )
  ).id;

  const plantA1 = await id(db, `select id from public.plants where company_id = $1 and code = 'A1'`, [companyA]);
  const plantB1 = await id(db, `select id from public.plants where company_id = $1 and code = 'B1'`, [companyB]);
  const plantA2 = await id(db, `insert into public.plants (company_id, code, name) values ($1, 'A2', 'Kuzey Tesis') returning id`, [companyA]);

  const customerA1 = await id(db, `insert into public.customers (company_id, name, tax_number) values ($1, 'Yıldız İnşaat', '1234567890') returning id`, [companyA]);
  const customerA2 = await id(db, `insert into public.customers (company_id, name) values ($1, 'Mavi Yapı') returning id`, [companyA]);
  const customerB1 = await id(db, `insert into public.customers (company_id, name) values ($1, 'Deniz Konut') returning id`, [companyB]);

  const projectA1 = await id(db, `insert into public.projects (company_id, customer_id, name) values ($1, $2, 'Yıldız Rezidans') returning id`, [companyA, customerA1]);
  const projectA2 = await id(db, `insert into public.projects (company_id, customer_id, name) values ($1, $2, 'Mavi Plaza') returning id`, [companyA, customerA2]);
  const projectB1 = await id(db, `insert into public.projects (company_id, customer_id, name) values ($1, $2, 'Deniz Evleri') returning id`, [companyB, customerB1]);

  const memberships: [string, string, string, string, string | null][] = [
    [companyA, U.bob, 'laboratory_technician', 'active', null],
    [companyA, U.carol, 'quality_manager', 'disabled', null],
    [companyA, U.dave, 'quality_manager', 'active', null],
    [companyB, U.dave, 'laboratory_technician', 'active', null],
    [companyA, U.frank, 'field_operator', 'active', null],
    [companyA, U.grace, 'customer_viewer', 'active', customerA1],
    [companyA, U.paul, 'production_operator', 'active', null],
  ];
  for (const [companyId, userId, role, status, customerId] of memberships) {
    await db.admin(
      `insert into public.memberships (company_id, user_id, role, status, customer_id) values ($1, $2, $3, $4, $5)`,
      [companyId, userId, role, status, customerId],
    );
  }
  await db.admin(
    `insert into public.membership_plants (company_id, membership_id, plant_id)
     select m.company_id, m.id, $3 from public.memberships m where m.company_id = $1 and m.user_id = $2`,
    [companyA, U.frank, plantA1],
  );

  const deliveryA1 = await id(
    db,
    `insert into public.deliveries (company_id, plant_id, customer_id, project_id, delivery_no, delivered_at, concrete_class, quantity_m3)
     values ($1, $2, $3, $4, 'IRS-0001', now(), 'C30/37', 8) returning id`,
    [companyA, plantA1, customerA1, projectA1],
  );
  const deliveryA2 = await id(
    db,
    `insert into public.deliveries (company_id, plant_id, customer_id, project_id, delivery_no, delivered_at, concrete_class, quantity_m3)
     values ($1, $2, $3, $4, 'IRS-0002', now(), 'C25/30', 10) returning id`,
    [companyA, plantA2, customerA2, projectA2],
  );

  const sampleA1 = await id(
    db,
    `insert into public.samples (company_id, plant_id, customer_id, project_id, delivery_id, concrete_class, sampled_at)
     values ($1, $2, $3, $4, $5, 'C30/37', now()) returning id`,
    [companyA, plantA1, customerA1, projectA1, deliveryA1],
  );
  const sampleA2 = await id(
    db,
    `insert into public.samples (company_id, plant_id, customer_id, project_id, delivery_id, concrete_class, sampled_at)
     values ($1, $2, $3, $4, $5, 'C25/30', now()) returning id`,
    [companyA, plantA2, customerA2, projectA2, deliveryA2],
  );
  const sampleB1 = await id(
    db,
    `insert into public.samples (company_id, plant_id, customer_id, project_id, source_type, external_source_name, sampled_at)
     values ($1, $2, $3, $4, 'external', 'Deniz Konut şantiye şefliği', now()) returning id`,
    [companyB, plantB1, customerB1, projectB1],
  );

  const methodCompressive = await id(db, `select id from public.test_methods where company_id is null and code = 'CONC_COMPRESSIVE'`, []);

  return {
    companyA,
    companyB,
    plantA1,
    plantA2,
    plantB1,
    customerA1,
    customerA2,
    customerB1,
    projectA1,
    projectA2,
    projectB1,
    deliveryA1,
    deliveryA2,
    sampleA1,
    sampleA2,
    sampleB1,
    methodCompressive,
  };
}
