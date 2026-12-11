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
  if (/rate limit|too many/i.test(msg)) return 'Too many tries. Please wait a minute and try again.';
  if (/expired|invalid.*(otp|token)|otp/i.test(msg)) return 'That code didn’t work or has expired. Ask for a new one.';
  return msg;
}
