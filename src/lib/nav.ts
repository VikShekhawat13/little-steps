import { router, type Href } from 'expo-router';

/** Go back, or open `fallback` when there is nothing to go back to (e.g. opened from a link). */
export function goBackOr(fallback: Href) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
