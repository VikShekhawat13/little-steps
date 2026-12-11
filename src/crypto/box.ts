/**
 * End-to-end encryption for synced rows (XChaCha20-Poly1305, audited @noble/ciphers).
 * The family key never leaves the phones; the server only stores the output of `seal`.
 *
 * Format: "v1." + base64( nonce[24] || ciphertext+tag )
 * The row's table and id are bound in as associated data, so a ciphertext can't be
 * moved to another row or table without failing to open.
 */
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import { base64 } from '@scure/base';

export const KEY_BYTES = 32;
export const NONCE_BYTES = 24;
const PREFIX = 'v1.';

export function seal(key: Uint8Array, aad: string, data: unknown, nonce: Uint8Array): string {
  if (key.length !== KEY_BYTES) throw new Error('Bad key length');
  if (nonce.length !== NONCE_BYTES) throw new Error('Bad nonce length');
  const ct = xchacha20poly1305(key, nonce, utf8ToBytes(aad)).encrypt(utf8ToBytes(JSON.stringify(data)));
  const out = new Uint8Array(NONCE_BYTES + ct.length);
  out.set(nonce, 0);
  out.set(ct, NONCE_BYTES);
  return PREFIX + base64.encode(out);
}

/** Throws if the key is wrong or the data was changed. */
export function open<T = unknown>(key: Uint8Array, aad: string, sealed: string): T {
  if (!sealed.startsWith(PREFIX)) throw new Error('Unknown encryption format');
  const raw = base64.decode(sealed.slice(PREFIX.length));
  if (raw.length <= NONCE_BYTES) throw new Error('Encrypted data is too short');
  const nonce = raw.subarray(0, NONCE_BYTES);
  const pt = xchacha20poly1305(key, nonce, utf8ToBytes(aad)).decrypt(raw.subarray(NONCE_BYTES));
  return JSON.parse(bytesToUtf8(pt)) as T;
}

/** Associated data for a synced row. */
export const rowAad = (table: string, id: string) => `littlesteps:${table}:${id}`;
