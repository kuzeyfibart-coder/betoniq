import { productionSeries, type Volume } from '@betoniq/calculations';
import type { MessageKey } from '@betoniq/shared';

import { formatNumber } from '@/components/aggregate-charts';
import { Badge, Card, CardHeader } from '@/components/ui';
import { getLocale, getT } from '@/lib/i18n';

/** TS EN 206 madde 8: sınıf bazlı üretim uygunluğu (yalnızca en206 profilindeki şirketler). */
export async function ProductionConformityCard({ list }: { list: Volume[] }) {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  const series = productionSeries(list);
  const f = (v: number | null | undefined) => (v == null ? '—' : formatNumber(v, locale, 1));

  return (
    <Card>
      <CardHeader title={t('conformity.prodTitle')} description={t('conformity.prodIntro')} />
      {series.length === 0 ? (
        <p className="text-sm text-ink-soft">{t('conformity.prodEmpty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="text-left text-xs text-ink-soft">
              <tr className="border-b border-line">
                <th className="py-2 pr-3 font-medium">{t('samples.f.concreteClass')}</th>
                <th className="py-2 pr-3 font-medium">{t('conformity.prodResults')}</th>
                <th className="py-2 pr-3 font-medium">{t('conformity.prodPhase')}</th>
                <th className="py-2 pr-3 font-medium">{t('conformity.fcm')}</th>
                <th className="py-2 pr-3 font-medium">{t('conformity.lowest')}</th>
                <th className="py-2 pr-3 font-medium">{t('conformity.decision')}</th>
              </tr>
            </thead>
            <tbody className="tabular divide-y divide-line">
              {series.map((s) => {
                const cont = s.continuous;
                const fcm = cont ? cont.fcm : s.initial.groups.length ? s.initial.groups.reduce((a, g) => a + g.fcm, 0) / s.initial.groups.length : null;
                const lowest = cont ? cont.lowest : s.initial.lowest;
                return (
                  <tr key={s.concreteClass} className="align-top">
                    <td className="py-2.5 pr-3 font-semibold text-ink">
                      {s.concreteClass}
                      <span className="block text-xs font-normal text-ink-soft">fck {s.fck} MPa</span>
                    </td>
                    <td className="py-2.5 pr-3">{s.results.length}</td>
                    <td className="py-2.5 pr-3">
                      {s.phase === 'initial' ? t('conformity.prodPhaseInitial') : t('conformity.prodPhaseContinuous')}
                      {s.phase === 'initial' ? (
                        <span className="block text-xs text-ink-soft">
                          {t('conformity.prodGroups')}: {s.initial.groups.filter((g) => g.ok).length}/{s.initial.groups.length}
                        </span>
                      ) : (
                        <span className="block text-xs text-ink-soft">
                          {t('conformity.prodSigma')}: {f(s.sigma)}
                          {s.sigmaCheck?.withinLimits != null ? ` · ${s.sigmaCheck.withinLimits ? t('conformity.prodSigmaOk') : t('conformity.prodSigmaChanged')}` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {f(fcm)}
                      {cont?.meanRequired != null ? (
                        <span className={`block text-xs ${cont.meanOk ? 'text-success' : 'text-danger'}`}>
                          {t('conformity.prodMeanNeeded')} ≥ {formatNumber(cont.meanRequired, locale, 2)}
                        </span>
                      ) : null}
                    </td>
                    <td className="py-2.5 pr-3">
                      {f(lowest)}
                      <span className="block text-xs text-ink-soft">≥ {formatNumber(s.fck - 4, locale, 1)}</span>
                    </td>
                    <td className="py-2.5 pr-3">
                      {s.conformity === 'no_data' ? (
                        <>
                          <Badge tone="neutral">{t('samples.conf.no_data')}</Badge>
                          <span className="mt-1 block text-[11px] text-ink-soft">{t('conformity.prodNeedMore')}</span>
                        </>
                      ) : (
                        <Badge tone={s.conformity === 'conforming' ? 'success' : 'danger'}>{t(`samples.conf.${s.conformity}` as MessageKey)}</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-ink-soft">{t('conformity.prodNote')}</p>
    </Card>
  );
}
