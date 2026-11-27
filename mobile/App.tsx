/**
 * KIKSMA AI Video Studio — entry point.
 * Loads brand fonts (Inter + Noto Sans Khmer), bootstraps providers and mounts
 * the root navigator. AI provider keys are never stored in the app.
 */
import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import {
  useFonts as useKhmerFonts,
  NotoSansKhmer_400Regular,
  NotoSansKhmer_600SemiBold,
  NotoSansKhmer_700Bold,
} from '@expo-google-fonts/noto-sans-khmer';

import { AuthProvider } from './src/context/AuthContext';
import { SettingsProvider } from './src/context/SettingsContext';
import RootNavigator from './src/navigation/RootNavigator';
import { colors } from './src/config/theme';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.bg,
    card: colors.bgSoft,
    text: colors.text,
    border: colors.border,
    notification: colors.accent2,
  },
  fonts: DarkTheme.fonts,
};

export default function App() {
  const [latinLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });
  const [khmerLoaded] = useKhmerFonts({
    NotoSansKhmer_400Regular,
    NotoSansKhmer_600SemiBold,
    NotoSansKhmer_700Bold,
  });

  const ready = latinLoaded && khmerLoaded;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [ready]);

  if (!ready) {
    // Native splash is still covering the screen.
    return null;
  }

  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <AuthProvider>
          <NavigationContainer theme={navTheme}>
            <StatusBar style="light" />
            <RootNavigator />
          </NavigationContainer>
        </AuthProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}
