import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { Alert, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { listCustomers } from '@/lib/production';

import { NewCustomerForm, NewSiteForm } from './customer-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('production.customersTitle') };
}

async function CustomersContent() {
  const [{ company, permissions }, t] = await Promise.all([requireActiveCompany(), getT()]);
  const customers = await listCustomers(company.company_id);
  if (!customers) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const sites = customers.reduce((n, c) => n + c.projects.length, 0);
  const canSite = permissions.has('projects.write');

  return (
    <>
      <PageBand
        image="/img/mikser-santiye.jpg"
        imagePosition="object-[center_45%]"
        title={t('production.customersTitle')}
        description={t('production.customersIntro')}
        stats={[
          { label: t('production.statCustomers'), value: customers.length },
          { label: t('production.statSites'), value: sites },
        ]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('production.customerList')} />
          {customers.length === 0 ? (
            <p className="text-sm text-concrete-500">{t('production.noCustomers')}</p>
          ) : (
            <ul className="divide-y divide-concrete-200">
              {customers.map((c) => (
                <li key={c.id} className="py-4">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-3 marker:hidden">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-graphite-900 text-accent-400" aria-hidden="true">
                        <Icons.team />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-graphite-900">{c.name}</span>
                        <span className="block text-xs text-concrete-500">
                          {t('production.sitesCount', { count: c.projects.length })}
                          {c.contact_name ? ` · ${c.contact_name}` : ''}
                          {c.phone ? ` · ${c.phone}` : ''}
                        </span>
                      </span>
                      <Icons.arrowRight width={16} height={16} className="text-concrete-400 transition-transform group-open:rotate-90" />
                    </summary>
                    <div className="mt-3 pl-13">
                      {c.projects.length ? (
                        <ul className="space-y-1">
                          {c.projects.map((p) => (
                            <li key={p.id} className="text-sm text-graphite-800">
                              <span className="font-semibold">{p.name}</span>
                              <span className="text-concrete-500">{[p.address, p.building_inspection_firm].filter(Boolean).map((x) => ` · ${x}`).join('')}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-concrete-500">{t('production.noSites')}</p>
                      )}
                      {canSite ? <NewSiteForm customerId={c.id} /> : null}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="xl:sticky xl:top-24">
          <CardHeader title={t('production.newCustomer')} />
          {permissions.has('customers.write') ? <NewCustomerForm /> : <Alert tone="info">{t('production.customerWriter')}</Alert>}
        </Card>
      </div>
    </>
  );
}

export default function CustomersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <CustomersContent />
    </Suspense>
  );
}
