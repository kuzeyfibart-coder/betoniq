import { semantic } from '@betoniq/shared';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Text } from 'react-native';

import { Brand, Notice, Screen } from '@/components/ui';
import { envResult } from '@/lib/env';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { CompanyProvider } from '@/providers/company-provider';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { session, initializing } = useAuth();

  useEffect(() => {
    if (!initializing) void SplashScreen.hideAsync();
  }, [initializing]);

  if (initializing) return null; // splash stays visible while the session is restored

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: semantic.background } }}>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

function ConfigErrorScreen({ message }: { message: string }) {
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <Screen dark center>
      <Brand subtitle="Yapılandırma hatası" />
      <Notice tone="error">{message}</Notice>
      <Text style={{ color: semantic.onChrome }}>
        apps/mobile/.env dosyasını .env.example dosyasına göre oluşturun ve uygulamayı yeniden başlatın.
      </Text>
    </Screen>
  );
}

export default function RootLayout() {
  if (!envResult.ok) {
    return <ConfigErrorScreen message={envResult.error} />;
  }
  return (
    <AuthProvider>
      <CompanyProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </CompanyProvider>
    </AuthProvider>
  );
}
