/**
 * Encryption for the family circle: relatives who follow a family, read-only.
 *
 * - The circle key is a second key, separate from the family key. Parents' phones encrypt the shared copy
 *   with it. Relatives only ever get this key, so they can never open the family's own records.
 * - Each relative's phone has its own key pair (X25519). A parent's phone locks the circle key for that
 *   phone's public key ("sealing"), so only that phone can open it. The server only passes the sealed key on.
 * - A shared invite link carries a one-time token. A relative's request to join is encrypted with a key made
 *   from that token, so the server can't read who is asking. Both phones show the same 4-digit check number.
 *
 * Every function here is plain: randomness comes in as an argument, so it can be tested.
 */
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { utf8ToBytes } from '@noble/ciphers/utils.js';
import { x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { base64 } from '@scure/base';

import { KEY_BYTES, NONCE_BYTES, open, seal } from './box';

export type Random = (bytes: number) => Uint8Array;

const SEALED_PREFIX = 'k1.';
const PUBLIC_BYTES = 32;

const join = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

const readPublicKey = (publicKey: string) => {
  const bytes = base64.decode(publicKey);
  if (bytes.length !== PUBLIC_BYTES) throw new Error('Bad public key');
  return bytes;
};

/** A relative's phone makes this once. The secret stays on the phone; the public half goes to the server. */
export function makeViewerKeys(random: Random): { secretKey: Uint8Array; publicKey: string } {
  const secretKey = random(32);
  return { secretKey, publicKey: base64.encode(x25519.getPublicKey(secretKey)) };
}

export function publicKeyOf(secretKey: Uint8Array): string {
  return base64.encode(x25519.getPublicKey(secretKey));
}

/** The key that locks one sealed circle key: from a fresh key pair and the relative's public key. */
function sealingKey(shared: Uint8Array, ephemeralPublic: Uint8Array, viewerPublic: Uint8Array) {
  return hkdf(sha256, shared, join(ephemeralPublic, viewerPublic), utf8ToBytes('littlesteps circle key v1'), KEY_BYTES);
}

const sealedAad = (version: number) => utf8ToBytes(`littlesteps:circlekey:${version}`);

/** Locks the circle key so that only the phone with `viewerPublicKey` can open it. */
export function sealCircleKey(circleKey: Uint8Array, version: number, viewerPublicKey: string, random: Random): string {
  if (circleKey.length !== KEY_BYTES) throw new Error('Bad key length');
  const viewerPublic = readPublicKey(viewerPublicKey);
  const ephemeral = random(32);
  const ephemeralPublic = x25519.getPublicKey(ephemeral);
  const key = sealingKey(x25519.getSharedSecret(ephemeral, viewerPublic), ephemeralPublic, viewerPublic);
  const nonce = random(NONCE_BYTES);
  const ct = xchacha20poly1305(key, nonce, sealedAad(version)).encrypt(circleKey);
  return SEALED_PREFIX + base64.encode(join(ephemeralPublic, nonce, ct));
}

/** On the relative's phone. Throws if it wasn't sealed for this phone, or for another key version. */
export function openCircleKey(sealed: string, version: number, secretKey: Uint8Array): Uint8Array {
  if (!sealed.startsWith(SEALED_PREFIX)) throw new Error('Unknown key format');
  const raw = base64.decode(sealed.slice(SEALED_PREFIX.length));
  if (raw.length !== PUBLIC_BYTES + NONCE_BYTES + KEY_BYTES + 16) throw new Error('Bad sealed key');
  const ephemeralPublic = raw.subarray(0, PUBLIC_BYTES);
  const nonce = raw.subarray(PUBLIC_BYTES, PUBLIC_BYTES + NONCE_BYTES);
  const ownPublic = x25519.getPublicKey(secretKey);
  const key = sealingKey(x25519.getSharedSecret(secretKey, ephemeralPublic), ephemeralPublic, ownPublic);
  return xchacha20poly1305(key, nonce, sealedAad(version)).decrypt(raw.subarray(PUBLIC_BYTES + NONCE_BYTES));
}

/** Four digits both phones show, so a parent can check on a call that the request came from the right person. */
export function checkNumber(token: string, publicKey: string): string {
  const h = sha256(utf8ToBytes(`littlesteps:check:${token}:${publicKey}`));
  const n = ((h[0] << 24) | (h[1] << 16) | (h[2] << 8) | h[3]) >>> 0;
  return String(n % 10000).padStart(4, '0');
}

const requestKey = (token: string) =>
  hkdf(sha256, utf8ToBytes(token), undefined, utf8ToBytes('littlesteps circle request v1'), KEY_BYTES);
const REQUEST_AAD = 'littlesteps:circle-request';

/** Who is asking to join (for example "Nani", "Sushila"): readable only by phones that know the invite link. */
export function sealRequestDetails(token: string, details: unknown, random: Random): string {
  return seal(requestKey(token), REQUEST_AAD, details, random(NONCE_BYTES));
}

export function openRequestDetails<T = unknown>(token: string, sealed: string): T {
  return open<T>(requestKey(token), REQUEST_AAD, sealed);
}

/** One item of the shared copy. Its kind and id are bound in, so it can't be moved to another item. */
const itemAad = (kind: string, id: string) => `littlesteps:circle:${kind}:${id}`;

export function sealCircleItem(circleKey: Uint8Array, kind: string, id: string, data: unknown, random: Random): string {
  return seal(circleKey, itemAad(kind, id), data, random(NONCE_BYTES));
}

export function openCircleItem<T = unknown>(circleKey: Uint8Array, kind: string, id: string, sealed: string): T {
  return open<T>(circleKey, itemAad(kind, id), sealed);
}

/** A fixed id for items a family has only one of (the summary, the next visit…), in UUID form. */
export function circleItemId(householdId: string, kind: string): string {
  const h = sha256(utf8ToBytes(`littlesteps:circle-item:${householdId}:${kind}`)).slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x80; // version 8: made by the app
  h[8] = (h[8] & 0x3f) | 0x80;
  const hex = Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Short and stable: tells whether the circle key changed, without keeping the key itself anywhere else. */
export function keyFingerprint(circleKey: Uint8Array): string {
  return base64.encode(sha256(join(utf8ToBytes('littlesteps:circle-fingerprint:'), circleKey)).slice(0, 12));
}

export function contentHash(text: string): string {
  return base64.encode(sha256(utf8ToBytes(text)).slice(0, 18));
}
