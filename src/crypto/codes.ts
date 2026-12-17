/**
 * Human-friendly encodings of secrets.
 * - Recovery code: the family key as 13 groups of 4 letters/digits plus a 2-character check,
 *   e.g. "K7QD-…-AB". Written down once; restores access on a new phone.
 * - Invite: what the partner's phone scans as a QR code (family id, one-time token, key).
 */
import { base32, base64urlnopad } from '@scure/base';

import { KEY_BYTES } from './box';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function checksum(bytes: Uint8Array): string {
  let a = 1;
  let b = 0;
  for (const x of bytes) {
    a = (a + x) % 1021;
    b = (b + a) % 1021;
  }
  const v = (a * 31 + b) % 1024;
  return ALPHABET[v >> 5] + ALPHABET[v & 31];
}

export function formatRecoveryCode(key: Uint8Array): string {
  if (key.length !== KEY_BYTES) throw new Error('Bad key length');
  const body = base32.encode(key).replace(/=+$/, '') + checksum(key);
  return body.match(/.{1,4}/g)!.join('-');
}

/** Accepts any spacing, dashes or case, and common look-alikes (0→O, 1→I, 8→B). Returns null if invalid. */
export function parseRecoveryCode(input: string): Uint8Array | null {
  const clean = input
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/0/g, 'O')
    .replace(/1/g, 'I')
    .replace(/8/g, 'B');
  if (clean.length !== 54 || /[^A-Z2-7]/.test(clean)) return null;
  const body = clean.slice(0, 52);
  try {
    const key = base32.decode(body + '====');
    if (key.length !== KEY_BYTES) return null;
    return checksum(key) === clean.slice(52) ? key : null;
  } catch {
    return null;
  }
}

export type Invite = { householdId: string; token: string; key: Uint8Array };

const INVITE_PREFIX = 'littlesteps-invite:1:';

export function encodeInvite(inv: Invite): string {
  return INVITE_PREFIX + [inv.householdId, inv.token, base64urlnopad.encode(inv.key)].join('.');
}

export function decodeInvite(text: string): Invite | null {
  if (!text.startsWith(INVITE_PREFIX)) return null;
  const [householdId, token, k] = text.slice(INVITE_PREFIX.length).split('.');
  if (!householdId || !token || !k) return null;
  if (!/^[0-9a-f-]{36}$/i.test(householdId)) return null;
  try {
    const key = base64urlnopad.decode(k);
    return key.length === KEY_BYTES ? { householdId, token, key } : null;
  } catch {
    return null;
  }
}

/** What a relative's phone scans in person: a one-time token, and the circle key with its version. Never the family key. */
export type CircleInvite = { token: string; version: number; key: Uint8Array };

const CIRCLE_PREFIX = 'littlesteps-circle:1:';

export function encodeCircleInvite(inv: CircleInvite): string {
  return CIRCLE_PREFIX + [inv.token, String(inv.version), base64urlnopad.encode(inv.key)].join('.');
}

export function decodeCircleInvite(text: string): CircleInvite | null {
  if (!text.startsWith(CIRCLE_PREFIX)) return null;
  const [token, v, k] = text.slice(CIRCLE_PREFIX.length).split('.');
  const version = Number(v);
  if (!token || token.length < 32 || !Number.isInteger(version) || version < 1 || !k) return null;
  try {
    const key = base64urlnopad.decode(k);
    return key.length === KEY_BYTES ? { token, version, key } : null;
  } catch {
    return null;
  }
}

/**
 * The link a parent shares by message. It carries only the one-time token, after "#", so it never reaches
 * a web server, and it can only be used to ask to join.
 */
export const CIRCLE_LINK_BASE = 'https://vikshekhawat13.github.io/little-steps/join/';

export function circleLink(token: string): string {
  return `${CIRCLE_LINK_BASE}#c1.${token}`;
}

/** Accepts the link as shared, or just the part after "#". Returns the token, or null. */
export function tokenFromCircleLink(text: string): string | null {
  const m = /(?:^|#)c1\.([A-Za-z0-9_-]{32,})\s*$/.exec(text.trim());
  return m ? m[1] : null;
}
