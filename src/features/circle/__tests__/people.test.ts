import { circleLink, decodeCircleInvite, decodeInvite, encodeCircleInvite, tokenFromCircleLink } from '@/crypto/codes';
import { personLabel, readProfile } from '../people';

const key = Uint8Array.from({ length: 32 }, (_, i) => i);
const token = 'T'.repeat(43);

describe('circle invite codes', () => {
  it('round-trips, and is never mistaken for a partner invite', () => {
    const text = encodeCircleInvite({ token, version: 3, key });
    expect(decodeCircleInvite(text)).toEqual({ token, version: 3, key });
    expect(decodeInvite(text)).toBeNull();
    expect(decodeCircleInvite('littlesteps-invite:1:abc.def.ghi')).toBeNull();
    expect(decodeCircleInvite(text.replace('.3.', '.0.'))).toBeNull();
  });

  it('the link carries only the token, after #', () => {
    const url = circleLink(token);
    expect(url.startsWith('https://')).toBe(true);
    expect(url.split('#')[0]).not.toContain(token);
    expect(tokenFromCircleLink(url)).toBe(token);
    expect(tokenFromCircleLink(`  c1.${token} `)).toBe(token);
    expect(tokenFromCircleLink('https://example.com/#c1.short')).toBeNull();
  });
});

describe('who someone is', () => {
  it('labels people kindly', () => {
    expect(personLabel({ relation: 'nani', name: 'Sushila' })).toBe('Nani (Sushila)');
    expect(personLabel({ relation: 'dada', name: null })).toBe('Dada');
    expect(personLabel({ relation: 'other', name: 'Meera' })).toBe('Meera');
    expect(personLabel(null)).toBe('Someone from your family');
  });

  it('checks what another phone sent', () => {
    expect(readProfile({ relation: 'boss', name: '  ' })).toEqual({ relation: null, name: null });
    expect(readProfile({ relation: 'bua', name: 'x'.repeat(80) }).name).toHaveLength(40);
    expect(readProfile('nonsense')).toEqual({ relation: null, name: null });
  });
});
