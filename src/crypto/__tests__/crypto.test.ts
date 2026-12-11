import { open, rowAad, seal } from '../box';
import { decodeInvite, encodeInvite, formatRecoveryCode, parseRecoveryCode } from '../codes';

const key = Uint8Array.from({ length: 32 }, (_, i) => i * 7 + 1);
const otherKey = Uint8Array.from({ length: 32 }, (_, i) => 255 - i);
const nonce = Uint8Array.from({ length: 24 }, (_, i) => i);

describe('seal / open', () => {
  const row = { id: 'abc', at: '2030-01-01T10:00:00.000Z', type: 'kick', note: 'after lunch 🍲' };
  const aad = rowAad('movement_event', 'abc');

  it('round-trips a row', () => {
    const sealed = seal(key, aad, row, nonce);
    expect(sealed.startsWith('v1.')).toBe(true);
    expect(sealed).not.toContain('kick');
    expect(open(key, aad, sealed)).toEqual(row);
  });

  it('refuses the wrong key', () => {
    expect(() => open(otherKey, aad, seal(key, aad, row, nonce))).toThrow();
  });

  it('refuses data moved to another row', () => {
    const sealed = seal(key, aad, row, nonce);
    expect(() => open(key, rowAad('movement_event', 'xyz'), sealed)).toThrow();
  });

  it('refuses tampered data', () => {
    const sealed = seal(key, aad, row, nonce);
    const i = sealed.length - 5;
    const tampered = sealed.slice(0, i) + (sealed[i] === 'A' ? 'B' : 'A') + sealed.slice(i + 1);
    expect(() => open(key, aad, tampered)).toThrow();
  });
});

describe('recovery code', () => {
  it('round-trips and tolerates formatting', () => {
    const code = formatRecoveryCode(key);
    expect(code.split('-')).toHaveLength(14);
    expect(parseRecoveryCode(code)).toEqual(key);
    expect(parseRecoveryCode(code.toLowerCase().replace(/-/g, ' '))).toEqual(key);
  });

  it('catches a typo', () => {
    const code = formatRecoveryCode(key);
    const typo = (code[0] === 'A' ? 'B' : 'A') + code.slice(1);
    expect(parseRecoveryCode(typo)).toBeNull();
    expect(parseRecoveryCode('too-short')).toBeNull();
  });
});

describe('invite', () => {
  it('round-trips', () => {
    const inv = { householdId: '01a26499-e129-7b12-9fdb-be650d0c4b4a', token: 'tok_abcdefghijklmnopqrstuvwxyz0123456789', key };
    const decoded = decodeInvite(encodeInvite(inv));
    expect(decoded).toEqual(inv);
  });

  it('rejects other QR codes', () => {
    expect(decodeInvite('https://example.com')).toBeNull();
    expect(decodeInvite('littlesteps-invite:1:not-a-uuid.t.k')).toBeNull();
  });
});
