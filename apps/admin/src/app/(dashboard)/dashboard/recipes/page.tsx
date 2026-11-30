import type { Metadata } from 'next';
import { Suspense } from 'react';

import { formatNumber } from '@/components/aggregate-charts';
import { Alert, Badge, Card, CardHeader, PageBand, Skeleton } from '@/components/ui';
import { listAggregates, toAggregateOption } from '@/lib/aggregate';
import { requireActiveCompany } from '@/lib/auth';
import { getLocale, getT } from '@/lib/i18n';
import { listRecipes } from '@/lib/production';

import { RecipeActiveButton, RecipeForm } from './recipe-form';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())('production.recipesTitle') };
}

async function RecipesContent() {
  const [{ company, permissions }, t, locale] = await Promise.all([requireActiveCompany(), getT(), getLocale()]);
  const [recipes, aggregates] = await Promise.all([listRecipes(company.company_id), listAggregates(company.company_id)]);
  if (!recipes || !aggregates) return <Alert tone="error">{t('samples.loadError')}</Alert>;
  const options = aggregates.filter((a) => a.is_active).map((a) => ({ id: a.id, label: toAggregateOption(a).label }));
  const nameOf = new Map(aggregates.map((a) => [a.id, toAggregateOption(a).label]));
  const canWrite = permissions.has('quality.write');

  return (
    <>
      <PageBand
        image="/img/pompa-gunbatimi.webp"
        title={t('production.recipesTitle')}
        description={t('production.recipesIntro')}
        stats={[{ label: t('production.statRecipes'), value: recipes.filter((r) => r.is_active).length }]}
      />
      <div className="grid items-start gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title={t('production.recipeList')} />
          {recipes.length === 0 ? (
            <p className="text-sm text-concrete-500">{t('production.noRecipes')}</p>
          ) : (
            <ul className="divide-y divide-concrete-200">
              {recipes.map((r) => (
                <li key={r.id} className="py-4">
                  <details className="group">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 marker:hidden">
                      <span className="font-display w-28 font-bold text-accent-700">{r.code}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-graphite-900">
                          {r.concrete_class} {r.consistency_class ?? ''} {r.name ? `· ${r.name}` : ''}
                        </span>
                        <span className="block text-xs text-concrete-500">
                          {[
                            r.cement_kg != null ? `${t('production.f.cement')} ${formatNumber(r.cement_kg, locale, 0)} kg` : null,
                            r.water_kg != null ? `${t('production.f.water')} ${formatNumber(r.water_kg, locale, 0)} kg` : null,
                            r.cement_kg && r.water_kg != null ? `${t('production.wc')} ${formatNumber(r.water_kg / r.cement_kg, locale, 2)}` : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </span>
                      {!r.is_active ? <Badge tone="neutral">{t('aggregate.archived')}</Badge> : null}
                    </summary>
                    <div className="mt-3 space-y-3">
                      {r.aggregates.length ? (
                        <ul className="text-sm text-graphite-700">
                          {r.aggregates.map((a) => (
                            <li key={a.aggregate_id}>
                              {nameOf.get(a.aggregate_id) ?? '—'}: {formatNumber(a.kg, locale, 0)} kg
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {canWrite ? (
                        <>
                          <RecipeForm value={r} aggregates={options} />
                          <RecipeActiveButton id={r.id} active={r.is_active} />
                        </>
                      ) : null}
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title={t('production.newRecipe')} description={t('production.newRecipeIntro')} />
          {canWrite ? <RecipeForm aggregates={options} /> : <Alert tone="info">{t('production.recipeWriter')}</Alert>}
        </Card>
      </div>
    </>
  );
}

export default function RecipesPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-2xl" />}>
      <RecipesContent />
    </Suspense>
  );
}
