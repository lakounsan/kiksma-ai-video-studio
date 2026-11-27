/** Tiny typed AsyncStorage helpers for app-level settings. */
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'kiksma.setting.';

export async function getSetting<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw == null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  try {
    if (value == null) await AsyncStorage.removeItem(PREFIX + key);
    else await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // storage full/unavailable: settings are best-effort
  }
}
