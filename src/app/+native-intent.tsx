/**
 * Sends links that open the app to the right screen, however the system hands over the URL:
 * - sign-in links (littlesteps://auth-callback?code=…) to the callback screen;
 * - family circle invites (littlesteps://join?c=c1.…, from the website's join page) to /join-circle.
 * Everything else is routed as usual.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    const text = String(path ?? '');
    const invite = /[?&#]c=(c1\.[A-Za-z0-9_-]{32,})/.exec(text);
    if (invite && /join/.test(text)) return `/join-circle?c=${invite[1]}`;
    if (!/auth-callback|[?&#](code|error_description)=/.test(text)) return text;
    const query = text.includes('?') ? text.slice(text.indexOf('?')) : text.includes('#') ? '?' + text.slice(text.indexOf('#') + 1) : '';
    return `/auth-callback${query}`;
  } catch {
    return '/';
  }
}
