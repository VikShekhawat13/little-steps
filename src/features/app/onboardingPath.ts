/**
 * The first fork in onboarding: start a new family on this phone, join a partner's family,
 * or bring your own family back to a new phone. Pure rules; the choice is kept in settings,
 * so the sign-in email can bring the parent back to the right step.
 */
export type OnboardingPath = 'new' | 'join' | 'restore';

/** Where the app goes once the email link has signed someone in. */
export function afterSignInRoute(onboarded: boolean, path: OnboardingPath | null): string {
  if (onboarded) return '/settings/account';
  return path === 'join' || path === 'restore' ? '/onboarding/join' : '/onboarding/account';
}

/** The step after "new family or join". Without a server there are no accounts and nothing to join. */
export function nextStepRoute(path: OnboardingPath, syncConfigured: boolean): string {
  if (!syncConfigured) return '/onboarding/family';
  return path === 'new' ? '/onboarding/account' : '/onboarding/join';
}

/** Where someone who already agreed to the privacy notice, but has no family yet, starts again. */
export const resumeRoute = (syncConfigured: boolean) => (syncConfigured ? '/onboarding/start' : '/onboarding/family');
