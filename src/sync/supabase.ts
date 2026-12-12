import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { secureStore } from '@/lib/secureStore';

/**
 * Supabase connection. The URL and publishable key are build-time settings
 * (EXPO_PUBLIC_… in .env.local for development, EAS environment variables for builds).
 * They are not secrets: without a signed-in family member they can read nothing
 * (Row Level Security), and family data is end-to-end encrypted anyway.
 * The sign-in session is kept in Android Keystore / iOS Keychain, not in plain storage.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const syncConfigured = Boolean(url && publishableKey);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!syncConfigured) throw new Error('Sync is not set up in this build.');
  if (!client) {
    client = createClient(url!, publishableKey!, {
      auth: {
        storage: {
          getItem: (k) => secureStore.get(k),
          setItem: (k, v) => secureStore.set(k, v),
          removeItem: (k) => secureStore.remove(k),
        },
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        // Sign-in links carry a one-time code that only works together with a secret kept on
        // the phone that asked for the link, so a forwarded or intercepted link is useless.
        flowType: 'pkce',
      },
    });
    AppState.addEventListener('change', (state) => {
      if (state === 'active') client?.auth.startAutoRefresh();
      else client?.auth.stopAutoRefresh();
    });
  }
  return client;
}

/** Turns Supabase / network errors into a short sentence for people. */
export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  if (/network|fetch|Failed to fetch|timeout/i.test(msg)) return 'No internet connection. Try again when you’re online.';
  if (/signups? (are |is )?(not allowed|disabled)/i.test(msg)) return 'New accounts can’t be created at the moment.';
  if (/not authorized|error sending/i.test(msg)) return 'We couldn’t send an email to this address. This is a problem on our side, not yours.';
  if (/email rate limit/i.test(msg)) return 'A lot of sign-in emails were sent just now. Please try again in an hour.';
  if (/rate limit|too many/i.test(msg)) return 'Too many tries. Please wait a minute and try again.';
  if (/expired|invalid|otp|code verifier|flow state/i.test(msg)) return 'That link or code didn’t work or has expired. Ask for a new one and use it on this phone.';
  return msg;
}
