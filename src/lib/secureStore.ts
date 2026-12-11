import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Small values in Android Keystore / iOS Keychain. The browser preview (development only)
 * has no secure store, so there values live in memory and vanish on reload.
 */
const memory = new Map<string, string>();
const web = Platform.OS === 'web';
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const secureStore = {
  async get(key: string): Promise<string | null> {
    return web ? (memory.get(key) ?? null) : SecureStore.getItemAsync(key, options);
  },
  async set(key: string, value: string): Promise<void> {
    if (web) memory.set(key, value);
    else await SecureStore.setItemAsync(key, value, options);
  },
  async remove(key: string): Promise<void> {
    if (web) memory.delete(key);
    else await SecureStore.deleteItemAsync(key, options);
  },
};
