import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { semantic } from '@betoniq/shared';
import { useFonts } from 'expo-font';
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
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });
  // Keep the splash screen until the brand fonts are ready (fall back to system fonts on error).
  if (!fontsLoaded && !fontError) return null;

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
