import { base64 } from '@scure/base';
import {
  checkNumber,
  circleItemId,
  keyFingerprint,
  makeViewerKeys,
  openCircleItem,
  openCircleKey,
  openRequestDetails,
  publicKeyOf,
  sealCircleItem,
  sealCircleKey,
  sealRequestDetails,
} from '../circle';

// Deterministic "randomness" for tests: different bytes on every call.
let counter = 0;
const random = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + ++counter * 17) & 0xff);

const circleKey = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
const token = 'a'.repeat(43);

describe('sealing the circle key for one phone', () => {
  const nani = makeViewerKeys(random);
  const aunt = makeViewerKeys(random);

  it('opens on that phone only', () => {
    const sealed = sealCircleKey(circleKey, 1, nani.publicKey, random);
    expect(sealed.startsWith('k1.')).toBe(true);
    expect(sealed.length).toBeLessThanOrEqual(512);
    expect(openCircleKey(sealed, 1, nani.secretKey)).toEqual(circleKey);
    expect(() => openCircleKey(sealed, 1, aunt.secretKey)).toThrow();
  });

  it('is bound to the key version', () => {
    const sealed = sealCircleKey(circleKey, 2, nani.publicKey, random);
    expect(() => openCircleKey(sealed, 3, nani.secretKey)).toThrow();
  });

  it('refuses a changed sealed key', () => {
    const sealed = sealCircleKey(circleKey, 1, nani.publicKey, random);
    const raw = base64.decode(sealed.slice(3));
    raw[raw.length - 1] ^= 1;
    expect(() => openCircleKey('k1.' + base64.encode(raw), 1, nani.secretKey)).toThrow();
  });

  it('never seals the same way twice', () => {
    expect(sealCircleKey(circleKey, 1, nani.publicKey, random)).not.toBe(sealCircleKey(circleKey, 1, nani.publicKey, random));
  });

  it('gives a public key the server accepts', () => {
    expect(nani.publicKey.length).toBeGreaterThanOrEqual(40);
    expect(nani.publicKey.length).toBeLessThanOrEqual(64);
    expect(publicKeyOf(nani.secretKey)).toBe(nani.publicKey);
    expect(() => sealCircleKey(circleKey, 1, 'not a key', random)).toThrow();
  });
});

describe('asking to join by link', () => {
  it('only phones with the link can read who is asking', () => {
    const sealed = sealRequestDetails(token, { relation: 'nani', name: 'Sushila' }, random);
    expect(sealed).not.toContain('Sushila');
    expect(openRequestDetails(token, sealed)).toEqual({ relation: 'nani', name: 'Sushila' });
    expect(() => openRequestDetails('b'.repeat(43), sealed)).toThrow();
  });

  it('shows the same 4 digits on both phones, and different ones for someone else', () => {
    const { publicKey } = makeViewerKeys(random);
    const other = makeViewerKeys(random).publicKey;
    expect(checkNumber(token, publicKey)).toMatch(/^\d{4}$/);
    expect(checkNumber(token, publicKey)).toBe(checkNumber(token, publicKey));
    expect(checkNumber(token, publicKey)).not.toBe(checkNumber(token, other));
  });
});

describe('shared items', () => {
  it('round-trip, and can not be moved to another item', () => {
    const sealed = sealCircleItem(circleKey, 'first', 'id-1', { title: 'First smile' }, random);
    expect(sealed).not.toContain('smile');
    expect(openCircleItem(circleKey, 'first', 'id-1', sealed)).toEqual({ title: 'First smile' });
    expect(() => openCircleItem(circleKey, 'first', 'id-2', sealed)).toThrow();
    expect(() => openCircleItem(circleKey, 'letter', 'id-1', sealed)).toThrow();
  });

  it('fixed ids are stable UUIDs, different per family and kind', () => {
    const a = circleItemId('family-1', 'summary');
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(circleItemId('family-1', 'summary')).toBe(a);
    expect(circleItemId('family-2', 'summary')).not.toBe(a);
    expect(circleItemId('family-1', 'bag')).not.toBe(a);
  });

  it('fingerprints tell keys apart without showing them', () => {
    const other = Uint8Array.from({ length: 32 }, (_, i) => 200 - i);
    expect(keyFingerprint(circleKey)).toBe(keyFingerprint(circleKey));
    expect(keyFingerprint(circleKey)).not.toBe(keyFingerprint(other));
    expect(keyFingerprint(circleKey)).not.toContain(base64.encode(circleKey).slice(0, 8));
  });
});
