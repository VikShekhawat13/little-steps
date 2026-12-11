import { getRandomBytes } from 'expo-crypto';
import { base64 } from '@scure/base';

import { secureStore } from '@/lib/secureStore';
import { KEY_BYTES, NONCE_BYTES, open, rowAad, seal } from './box';

/** The family's sync key. Created on the first phone; shared with the partner by QR code. */
const KEY_NAME = 'littlesteps.familykey.v1';
let cached: Uint8Array | null = null;

export async function getFamilyKey(): Promise<Uint8Array | null> {
  if (cached) return cached;
  const stored = await secureStore.get(KEY_NAME);
  cached = stored ? base64.decode(stored) : null;
  return cached;
}

export async function setFamilyKey(key: Uint8Array): Promise<void> {
  if (key.length !== KEY_BYTES) throw new Error('Bad key length');
  await secureStore.set(KEY_NAME, base64.encode(key));
  cached = key;
}

export async function getOrCreateFamilyKey(): Promise<Uint8Array> {
  const existing = await getFamilyKey();
  if (existing) return existing;
  const key = getRandomBytes(KEY_BYTES);
  await setFamilyKey(key);
  return key;
}

export async function forgetFamilyKey(): Promise<void> {
  cached = null;
  await secureStore.remove(KEY_NAME);
}

export function sealRow(key: Uint8Array, table: string, id: string, row: unknown): string {
  return seal(key, rowAad(table, id), row, getRandomBytes(NONCE_BYTES));
}

export function openRow<T = Record<string, unknown>>(key: Uint8Array, table: string, id: string, payload: string): T {
  return open<T>(key, rowAad(table, id), payload);
}
