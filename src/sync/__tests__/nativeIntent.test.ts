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
