import { colors } from '@betoniq/shared';
import { NativeTabs } from 'expo-router/native-tabs';

export default function TabsLayout() {
  return (
    <NativeTabs
      backgroundColor={colors.white}
      indicatorColor={colors.amber100}
      labelStyle={{ selected: { color: colors.graphite900 } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Panel</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="square.grid.2x2" md="dashboard" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profil</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
