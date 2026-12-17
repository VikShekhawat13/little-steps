import { redirectSystemPath } from '../../app/+native-intent';

const r = (path: string) => redirectSystemPath({ path, initial: true });

describe('sign-in link routing', () => {
  it('routes the callback with its code', () => {
    expect(r('littlesteps://auth-callback?code=abc-123')).toBe('/auth-callback?code=abc-123');
    expect(r('/auth-callback?code=abc')).toBe('/auth-callback?code=abc');
    expect(r('/?code=abc')).toBe('/auth-callback?code=abc');
  });

  it('passes errors through', () => {
    expect(r('littlesteps://auth-callback#error=access_denied&error_description=Email+link+is+invalid')).toBe(
      '/auth-callback?error=access_denied&error_description=Email+link+is+invalid'
    );
  });

  it('leaves other links alone', () => {
    expect(r('/kick/session')).toBe('/kick/session');
    expect(r('/')).toBe('/');
  });
});

test('family circle invites go to the join-circle screen', () => {
  const t = 'c1.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  expect(redirectSystemPath({ path: `littlesteps://join?c=${t}`, initial: true })).toBe(`/join-circle?c=${t}`);
  expect(redirectSystemPath({ path: `/join?c=${t}`, initial: false })).toBe(`/join-circle?c=${t}`);
  expect(redirectSystemPath({ path: 'littlesteps://join?c=c1.short', initial: true })).toBe('littlesteps://join?c=c1.short');
});
