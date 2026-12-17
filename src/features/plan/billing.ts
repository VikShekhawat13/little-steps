/**
 * Buying the Family plan in Google Play, through RevenueCat. Android only, and only when this build has
 * RevenueCat's public Google key. The phone never decides the plan: after buying or restoring, the server checks
 * with RevenueCat (checkPurchase) and answers.
 *
 * RevenueCat knows this person by their account id (a random UUID), never by email.
 */
import { Platform } from 'react-native';
import type { PurchasesPackage } from 'react-native-purchases';

import { useSettings } from '@/features/settings/store';
import { supabase, syncConfigured } from '@/sync/supabase';

import { checkPurchase } from './store';

/** The RevenueCat entitlement that means "Family plan". Keep in step with supabase/functions/plan-check. */
export const ENTITLEMENT = 'family';

const KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '';

/** Can the Family plan be bought in this build, on this phone? */
export const canBuy = Platform.OS === 'android' && syncConfigured && KEY.startsWith('goog_');

type Purchases = typeof import('react-native-purchases').default;
// Loaded only where it can run: the web build and the tests never touch the native module.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const sdk = (): Purchases => require('react-native-purchases').default as Purchases;

let configuredFor: string | null = null;

/** Starts RevenueCat for the signed-in person, or switches to them. */
async function ready(): Promise<Purchases> {
  if (!canBuy) throw new Error('The Family plan can’t be bought in this version of the app.');
  const { data } = await supabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Please sign in first.');
  const P = sdk();
  if (configuredFor === null) P.configure({ apiKey: KEY, appUserID: id });
  else if (configuredFor !== id) await P.logIn(id);
  configuredFor = id;
  return P;
}

export type FamilyOffer = {
  pkg: PurchasesPackage;
  /** The yearly price, as Google Play shows it in the phone's currency, for example "₹999.00". */
  price: string;
  /** The first-year price, when this person can have the launch offer. */
  firstYear: string | null;
};

/** The Family plan as Google Play sells it to this person. Null when there is none to show. */
export async function familyOffer(): Promise<FamilyOffer | null> {
  const P = await ready();
  const offerings = await P.getOfferings();
  const current = offerings.current;
  const pkg = current?.annual ?? current?.availablePackages[0];
  if (!pkg) return null;
  const option = pkg.product.defaultOption;
  const price = option?.fullPricePhase?.price.formatted ?? pkg.product.priceString;
  const intro = option?.introPhase;
  const firstYear = intro && intro.price.formatted !== price ? intro.price.formatted : null;
  return { pkg, price, firstYear };
}

/** Opens Google Play's payment sheet. 'cancelled' when the person closed it; otherwise the server checked it. */
export async function buyFamily(offer: FamilyOffer): Promise<'bought' | 'cancelled' | 'pending'> {
  const P = await ready();
  try {
    await P.purchasePackage(offer.pkg);
  } catch (e) {
    if ((e as { userCancelled?: boolean | null }).userCancelled) return 'cancelled';
    throw new Error('Google Play couldn’t finish the payment. Nothing was charged. Please try again.');
  }
  // Paid. The server confirms with RevenueCat; if that fails for now, it is asked again at the next start.
  if (await checkPurchase(true)) return 'bought';
  await useSettings.getState().set('purchaseToCheck', true);
  return 'pending';
}

/** A new phone, or the plan didn't show up: asks Google Play for this account's purchase again. */
export async function restoreFamily(): Promise<boolean> {
  const P = await ready();
  await P.restorePurchases();
  return checkPurchase(true);
}

/** Google Play's own page to change or cancel the subscription. */
export async function manageFamily(): Promise<void> {
  const P = await ready();
  await P.showManageSubscriptions();
}
