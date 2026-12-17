import { afterSignInRoute, nextStepRoute, resumeRoute } from '../onboardingPath';

it('brings a joining partner back to the join step after the email link', () => {
  expect(afterSignInRoute(false, 'join')).toBe('/onboarding/join');
  expect(afterSignInRoute(false, 'restore')).toBe('/onboarding/join');
});

it('brings someone starting a new family back to the account step', () => {
  expect(afterSignInRoute(false, 'new')).toBe('/onboarding/account');
  expect(afterSignInRoute(false, null)).toBe('/onboarding/account');
});

it('sends someone already set up to their account page', () => {
  expect(afterSignInRoute(true, 'join')).toBe('/settings/account');
});

it('skips the trial and family questions when joining', () => {
  expect(nextStepRoute('new', true)).toBe('/onboarding/account');
  expect(nextStepRoute('join', true)).toBe('/onboarding/join');
  expect(nextStepRoute('restore', true)).toBe('/onboarding/join');
});

it('has no fork without a server', () => {
  expect(nextStepRoute('join', false)).toBe('/onboarding/family');
  expect(resumeRoute(false)).toBe('/onboarding/family');
  expect(resumeRoute(true)).toBe('/onboarding/start');
});

test('a relative goes to the family circle step, and to their family once they follow one', () => {
  expect(nextStepRoute('circle', true)).toBe('/onboarding/circle');
  expect(afterSignInRoute(false, 'circle')).toBe('/onboarding/circle');
  expect(afterSignInRoute(false, 'circle', true)).toBe('/family');
  expect(resumeRoute(true, 'circle')).toBe('/onboarding/circle');
  expect(resumeRoute(false, 'circle')).toBe('/onboarding/family');
});
