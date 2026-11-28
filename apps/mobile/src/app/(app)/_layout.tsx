import { semantic } from '@betoniq/shared';
import { Stack } from 'expo-router';

import { LoadingView } from '@/components/ui';
import { useCompany } from '@/providers/company-provider';

/** Signed-in area: a company must be selected before the main tabs open. */
export default function AppLayout() {
  const { activeCompany, loading, companies } = useCompany();

  if (loading && companies.length === 0) return <LoadingView label="Şirketleriniz yükleniyor…" />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: semantic.background } }}>
      <Stack.Protected guard={!activeCompany}>
        <Stack.Screen name="select-company" />
        <Stack.Screen name="create-company" />
      </Stack.Protected>
      <Stack.Protected guard={!!activeCompany}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="subscription" options={{ headerShown: true, title: 'Abonelik', headerBackTitle: 'Geri' }} />
      </Stack.Protected>
    </Stack>
  );
}
