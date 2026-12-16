import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Icons } from '@/components/icons';
import { ListFilter } from '@/components/list-filter';
import { Alert, Card, CardHeader, PageBand, PageSkeleton } from '@/components/ui';
import { requireActiveCompany } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { listCustomers } from '@/lib/production';

import { CustomerActiveForm, NewCustomerForm, NewSiteForm } from './customer-forms';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('production.customersTitle') };
}

async function CustomersContent() {
  const [{ company, permissions }, t] = await Promise.all([requireActiveCompany(), getT()]);
  const all = await listCustomers(company.company_id);
  if (!all) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const customers = all.filter((c) => c.is_active);
  const finished = all.filter((c) => !c.is_active);
  const sites = customers.reduce((n, c) => n + c.projects.length, 0);
  const canSite = permissions.has('projects.write');
  const canCustomer = permissions.has('customers.write');

  return (
    <>
      <PageBand
        image="/img/musteri-donati.webp"
        imagePosition="object-[center_60%]"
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
            <p className="text-sm text-ink-soft">{t('production.noCustomers')}</p>
          ) : (
            <ListFilter placeholder={t('production.searchCustomers')} noMatch={t('production.searchNoMatch')}>
            <ul className="divide-y divide-line">
              {customers.map((c) => (
                <li
                  key={c.id}
                  className="py-4"
                  data-search={[c.name, c.contact_name, c.phone, ...c.projects.flatMap((p) => [p.name, p.address, p.building_inspection_firm])].filter(Boolean).join(' ')}
                >
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-3 marker:hidden">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-graphite-900 text-accent-400" aria-hidden="true">
                        <Icons.team />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink">{c.name}</span>
                        <span className="block text-xs text-ink-soft">
                          {t('production.sitesCount', { count: c.projects.length })}
                          {c.contact_name ? ` · ${c.contact_name}` : ''}
                          {c.phone ? ` · ${c.phone}` : ''}
                        </span>
                      </span>
                      <Icons.arrowRight width={16} height={16} className="text-ink-muted transition-transform group-open:rotate-90" />
                    </summary>
                    <div className="mt-3 pl-13">
                      {c.projects.length ? (
                        <ul className="space-y-1">
                          {c.projects.map((p) => (
                            <li key={p.id} className="text-sm text-ink">
                              <span className="font-semibold">{p.name}</span>
                              <span className="text-ink-soft">{[p.address, p.building_inspection_firm].filter(Boolean).map((x) => ` · ${x}`).join('')}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-ink-soft">{t('production.noSites')}</p>
                      )}
                      {canSite ? <NewSiteForm customerId={c.id} /> : null}
                      {canCustomer ? <CustomerActiveForm customerId={c.id} active /> : null}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
            </ListFilter>
          )}
          {finished.length ? (
            <details className="mt-6 border-t border-line pt-4">
              <summary className="cursor-pointer text-sm font-semibold text-ink-soft">
                {t('production.finishedCustomers')} ({finished.length})
              </summary>
              <p className="mt-2 text-xs text-ink-soft">{t('production.finishedHint')}</p>
              <ul className="mt-2 divide-y divide-line">
                {finished.map((c) => (
                  <li key={c.id} className="py-3">
                    <span className="font-semibold text-ink">{c.name}</span>
                    <span className="ml-2 text-xs text-ink-soft">{t('production.sitesCount', { count: c.projects.length })}</span>
                    {canCustomer ? <CustomerActiveForm customerId={c.id} active={false} /> : null}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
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
    <Suspense fallback={<PageSkeleton />}>
      <CustomersContent />
    </Suspense>
  );
}
