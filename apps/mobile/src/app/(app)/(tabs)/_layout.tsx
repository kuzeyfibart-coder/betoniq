import { semantic } from '@betoniq/shared';
import { Tabs } from 'expo-router/js-tabs';

import { AppTabBar } from '@/components/tab-bar';
import { useT } from '@/providers/i18n-provider';

export default function TabsLayout() {
  const t = useT();
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: semantic.background } }}
    >
      <Tabs.Screen name="index" options={{ title: t('mobile.tabDashboard') }} />
      <Tabs.Screen name="sample" options={{ title: t('mobile.sampleTab') }} />
      <Tabs.Screen name="lab" options={{ title: t('mobile.labTab') }} />
      <Tabs.Screen name="profile" options={{ title: t('mobile.tabProfile') }} />
    </Tabs>
  );
}
