import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Session storage for Supabase Auth.
 *
 * Android/iOS: tokens are kept in the OS keystore (expo-secure-store), never
 * in plain AsyncStorage. SecureStore values should stay small, so long
 * values (the session JSON) are split into chunks.
 * Web (development preview only): falls back to localStorage.
 */
const CHUNK_SIZE = 1800;
const countKey = (key: string) => `${key}.chunks`;
const chunkKey = (key: string, i: number) => `${key}.${i}`;

const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

async function removeChunks(key: string): Promise<void> {
  const count = Number((await SecureStore.getItemAsync(countKey(key), options)) ?? '0');
  for (let i = 0; i < count; i += 1) {
    await SecureStore.deleteItemAsync(chunkKey(key, i), options);
  }
  await SecureStore.deleteItemAsync(countKey(key), options);
}

const nativeStorage = {
  async getItem(key: string): Promise<string | null> {
    const raw = await SecureStore.getItemAsync(countKey(key), options);
    if (!raw) return null;
    const count = Number(raw);
    const parts: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const part = await SecureStore.getItemAsync(chunkKey(key, i), options);
      if (part === null) return null; // corrupted / partially written -> treat as signed out
      parts.push(part);
    }
    return parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    await removeChunks(key);
    const count = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < count; i += 1) {
      await SecureStore.setItemAsync(chunkKey(key, i), value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE), options);
    }
    await SecureStore.setItemAsync(countKey(key), String(count), options);
  },
  async removeItem(key: string): Promise<void> {
    await removeChunks(key);
  },
};

const webStorage = {
  async getItem(key: string) {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(key);
  },
  async setItem(key: string, value: string) {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  },
  async removeItem(key: string) {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  },
};

export const authStorage = Platform.OS === 'web' ? webStorage : nativeStorage;
