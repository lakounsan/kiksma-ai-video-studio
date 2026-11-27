/**
 * App configuration: the API base URL is configurable three ways —
 *   1. build time: EXPO_PUBLIC_API_URL (see .env.example)
 *   2. runtime:    Settings screen override (persisted on device)
 *   3. default:    emulator-friendly localhost
 *
 * AI provider keys are NEVER stored here; they live on the backend only.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000');

export const SETTINGS_KEY = 'kiksma.settings.v1';
export const ONBOARDING_KEY = 'kiksma.onboarding.done.v1';

export type InterfaceLanguage = 'en' | 'km';

export interface AppSettings {
  /** Empty string = use DEFAULT_API_URL */
  apiUrl: string;
  defaultResolution: '720p' | '1080p';
  burnSubtitles: boolean;
  autoTranslateAfterUpload: boolean;
  interfaceLanguage: InterfaceLanguage;
}

export const DEFAULT_SETTINGS: AppSettings = {
  apiUrl: '',
  defaultResolution: '720p',
  burnSubtitles: true,
  autoTranslateAfterUpload: true,
  interfaceLanguage: 'en',
};

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function persistSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function markOnboardingDone(): Promise<void> {
  return AsyncStorage.setItem(ONBOARDING_KEY, 'true');
}

export async function isOnboardingDone(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ONBOARDING_KEY)) === 'true';
  } catch {
    return false;
  }
}
