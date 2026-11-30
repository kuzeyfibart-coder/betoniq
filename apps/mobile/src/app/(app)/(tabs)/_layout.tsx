import { colors } from '@betoniq/shared';
import { NativeTabs } from 'expo-router/native-tabs';

import { useT } from '@/providers/i18n-provider';

export default function TabsLayout() {
  const t = useT();
  return (
    <NativeTabs
      backgroundColor={colors.white}
      indicatorColor={colors.amber100}
      labelStyle={{ selected: { color: colors.graphite900 } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>{t('mobile.tabDashboard')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="square.grid.2x2" md="dashboard" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="sample">
        <NativeTabs.Trigger.Label>{t('mobile.sampleTab')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="cube.box" md="science" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="lab">
        <NativeTabs.Trigger.Label>{t('mobile.labTab')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="hammer" md="construction" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>{t('mobile.tabProfile')}</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
