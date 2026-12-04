import { semantic } from '@betoniq/shared';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { LoadingView } from '@/components/ui';
import { useCompany } from '@/providers/company-provider';
import { useT } from '@/providers/i18n-provider';

/** Signed-in area: a company must be selected before the main tabs open. */
export default function AppLayout() {
  const { activeCompany, loading, companies } = useCompany();
  const t = useT();

  if (loading && companies.length === 0) return <LoadingView label={t('mobile.loadingCompanies')} />;

  return (
    <>
      {/* The signed-in screens are light: dark clock, battery and signal icons stay readable. */}
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: semantic.background } }}>
        <Stack.Protected guard={!activeCompany}>
          <Stack.Screen name="select-company" />
          <Stack.Screen name="create-company" />
        </Stack.Protected>
        <Stack.Protected guard={!!activeCompany}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="samples" options={{ headerShown: true, title: t('mobile.historyTitle'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="sample-detail" options={{ headerShown: true, title: t('samples.detailTitle'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="quality" options={{ headerShown: true, title: t('quality.title'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="quality-new" options={{ headerShown: true, title: t('quality.newTitle'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="quality-detail" options={{ headerShown: true, title: t('quality.title'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="conformity" options={{ headerShown: true, title: t('mobile.confTitle'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="aggregate" options={{ headerShown: true, title: t('mobile.aggTitle'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="aggregate-sieve" options={{ headerShown: true, title: t('aggregate.sieveTitle'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="aggregate-mb" options={{ headerShown: true, title: t('aggregate.mbTitle'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="reports" options={{ headerShown: true, title: t('reports.title'), headerBackTitle: t('common.back') }} />
          <Stack.Screen name="subscription" options={{ headerShown: true, title: t('mobile.subscriptionTitle'), headerBackTitle: t('common.back') }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}
