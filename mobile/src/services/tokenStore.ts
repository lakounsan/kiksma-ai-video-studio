/** Access-token storage on the device secure keychain/keystore. */
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'kiksma.access_token.v1';

export async function saveToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function readToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function clearToken(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // already cleared
  }
}
