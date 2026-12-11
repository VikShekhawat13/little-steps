/**
 * Sends sign-in links (littlesteps://auth-callback?code=…) to the callback screen, however the
 * system hands over the URL. Everything else is routed as usual.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const text = String(path ?? '');
    if (!/auth-callback|[?&#](code|error_description)=/.test(text)) return text;
    const query = text.includes('?') ? text.slice(text.indexOf('?')) : text.includes('#') ? '?' + text.slice(text.indexOf('#') + 1) : '';
    return `/auth-callback${query}`;
  } catch {
    return '/';
  }
}
