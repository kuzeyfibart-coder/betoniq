import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { semantic } from '@betoniq/shared';
import { useFonts } from 'expo-font';
import { NavigationBar } from 'expo-navigation-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { Text } from 'react-native';

import { BrandLoader } from '@/components/brand-cube';
import { Brand, Notice, Screen } from '@/components/ui';
import { envResult } from '@/lib/env';
import { wrapRoot } from '@/lib/sentry';
import { AuthProvider, useAuth } from '@/providers/auth-provider';
import { CompanyProvider, useCompany } from '@/providers/company-provider';
import { I18nProvider, useT } from '@/providers/i18n-provider';

void SplashScreen.preventAutoHideAsync();

const MIN_SPLASH_MS = 3000; // a bit over one full turn of the cube

/**
 * Branded start-up: the spinning cube and a progress bar stay up until the session and the
 * company list are loaded (and for a minimum time so the animation always plays), then the app opens.
 */
function BootGate({ children }: { children: ReactNode }) {
  const { session, initializing } = useAuth();
  const { loading } = useCompany();
  const [elapsed, setElapsed] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    void SplashScreen.hideAsync(); // fonts are ready: swap the native splash for the animated one
    const start = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - start), 60);
    return () => clearInterval(id);
  }, []);

  const dataReady = !initializing && (!session || !loading);
  const timeReady = elapsed >= MIN_SPLASH_MS;
  const stage = initializing ? 0.35 : session && loading ? 0.75 : 1;
  const ramp = Math.min(1, elapsed / MIN_SPLASH_MS);
  const progress = dataReady && timeReady ? 1 : Math.min(stage, 0.06 + ramp * 0.9);

  useEffect(() => {
    if (!dataReady || !timeReady) return;
    const id = setTimeout(() => setOpen(true), 450); // let the bar finish filling
    return () => clearTimeout(id);
  }, [dataReady, timeReady]);

  return open ? <>{children}</> : <BrandLoader progress={progress} />;
}
function RootNavigator() {
  const { session } = useAuth();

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
  const t = useT();
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <Screen dark center>
      <Brand subtitle={t('mobile.configError')} />
      <Notice tone="error">{message}</Notice>
      <Text style={{ color: semantic.onChrome }}>
        {t('mobile.configErrorHelp')}
      </Text>
    </Screen>
  );
}

function RootLayout() {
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
    return (
      <I18nProvider>
        <ConfigErrorScreen message={envResult.error} />
      </I18nProvider>
    );
  }
  return (
    <I18nProvider>
      <AuthProvider>
        <CompanyProvider>
          <StatusBar style="light" />
          {/* Full screen: the phone's 3-button bar is hidden; swiping up from the bottom brings it back. */}
          <NavigationBar hidden style="light" />
          <BootGate>
            <RootNavigator />
          </BootGate>
        </CompanyProvider>
      </AuthProvider>
    </I18nProvider>
  );
}

export default wrapRoot(RootLayout);
