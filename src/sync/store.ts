import { base64urlnopad } from '@scure/base';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { getRandomBytes } from 'expo-crypto';
import * as Linking from 'expo-linking';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { decodeInvite, encodeInvite, parseRecoveryCode } from '@/crypto/codes';
import { forgetFamilyKey, getFamilyKey, getOrCreateFamilyKey, setFamilyKey } from '@/crypto/familyKey';
import { dbEvents } from '@/db/events';
import { forgetRole } from '@/features/people/repo';
import { clearSyncedData, enqueueAllRows, SYNCED_TABLES } from '@/db/write';
import { markActive } from '@/features/account/activity';
import { getHousehold } from '@/features/household/repo';
import { forgetPlan, refreshPlan, startTrialIfNew } from '@/features/plan/store';
import { getOptionalConsent, grantOptionalConsent, withdrawOptionalConsent } from '@/features/privacy/repo';
import { useSettings } from '@/features/settings/store';
import { SYNC_NOTICE_VERSION } from '@/features/sync/notice';
import { forgetPushToken } from '@/features/notify/alerts';
import { keyOpensHousehold, pendingCount, pull, readSyncState, syncOnce, writeSyncState } from './engine';
import { friendlyError, supabase, syncConfigured } from './supabase';

export type SyncStatus = 'unconfigured' | 'signed_out' | 'signed_in' | 'on';

type SyncStore = {
  status: SyncStatus;
  /** The saved sign-in has been looked up, so `signed_out` is certain. */
  checked: boolean;
  email: string | null;
  householdId: string | null;
  lastSyncedAt: string | null;
  pending: number;
  syncing: boolean;
  error: string | null;
  /** The family circle's shared copy couldn't be updated. The family's own sync still worked. */
  circleError: string | null;
  init: () => Promise<void>;
  /** Emails a sign-in link that opens this app (littlesteps://auth-callback). */
  sendLink: (email: string) => Promise<void>;
  /** Finishes sign-in with the one-time code from the link. */
  completeLink: (code: string) => Promise<void>;
  /** Finishes sign-in with the number in the email, for when the link can't be opened on this phone. */
  verifyCode: (email: string, code: string) => Promise<void>;
  /** For the few accounts that were given a password in Supabase, such as the one for store reviewers. */
  signInWithPassword: (email: string, password: string) => Promise<void>;
  /** First phone: register the family, create the key and upload everything. */
  turnOn: () => Promise<void>;
  syncNow: () => Promise<void>;
  createInvite: () => Promise<{ text: string; expiresAt: string }>;
  /** Partner's phone: join with the scanned QR. Replaces this phone's family data. */
  joinWithInvite: (scanned: string) => Promise<void>;
  /** New phone, same person: restore with email sign-in + recovery code. */
  restoreWithCode: (code: string) => Promise<void>;
  /** Stops syncing on this phone and signs out. Keeps the data on the phone and the cloud copy. */
  signOut: () => Promise<void>;
  /** Deletes the family's cloud copy (for everyone). Keeps the data on this phone. */
  deleteCloudCopy: () => Promise<void>;
  /** Deletes this person's account. Keeps the data on the phone, and the family's cloud copy if a partner still uses it. */
  deleteAccount: () => Promise<void>;
  /** Part of "Delete everything": cloud copy, sign-in account and key. Throws if offline. */
  eraseCloud: () => Promise<void>;
};

let started = false;
let listening = false;
let applyingRemote = false;
let debounce: ReturnType<typeof setTimeout> | null = null;

export const useSync = create<SyncStore>((set, get) => {
  async function refresh() {
    const state = await readSyncState();
    set({ householdId: state.householdId, lastSyncedAt: state.lastSyncedAt, pending: await pendingCount() });
  }

  const signedIn = () => get().status === 'on' || get().status === 'signed_in';

  async function welcome(email: string | null) {
    const { householdId } = await readSyncState();
    set({ email, status: householdId ? 'on' : 'signed_in', checked: true, error: null });
    startAutoSync();
    void markActive();
    // A new family's account starts its 30 days of Family; Today says so.
    void startTrialIfNew().then((started) => (started ? undefined : refreshPlan(true)));
  }

  /** Keeps up with a sign-in that ends or is renewed by itself. Only notes it: calling Supabase in here would wait forever. */
  function listen() {
    if (listening) return;
    listening = true;
    supabase().auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') set({ status: 'signed_out', email: null, checked: true });
      else if (session?.user.email) set({ email: session.user.email });
    });
  }

  async function forgetAccount() {
    // This phone stops getting the family's alerts. Then local sign-out: works offline too, and leaves this person's other phone signed in.
    await forgetPushToken();
    await supabase().auth.signOut({ scope: 'local' }).catch(() => undefined);
    await writeSyncState({ remote_household: null, pull_cursor: null, last_synced_at: null });
    await useSettings.getState().set('activeMark', null);
    await forgetPlan();
    set({ status: 'signed_out', email: null, householdId: null, error: null, checked: true });
  }

  function startAutoSync() {
    if (started) return;
    started = true;
    // Upload a few seconds after the last local change.
    dbEvents.subscribe((tables) => {
      if (applyingRemote || get().status !== 'on') return;
      if (![...tables].some((t) => (SYNCED_TABLES as readonly string[]).includes(t))) return;
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(() => void get().syncNow(), 3000);
    });
    // Catch up whenever the app comes to the front, and every 2 minutes while open.
    AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      void get().syncNow();
      if (!signedIn()) return;
      void markActive();
      void refreshPlan();
    });
    setInterval(() => {
      if (AppState.currentState === 'active') void get().syncNow();
    }, 120_000);
  }

  async function adopt(householdId: string) {
    const key = await getFamilyKey();
    if (!key) throw new Error('Missing family key');
    applyingRemote = true;
    try {
      await clearSyncedData();
      await forgetRole();
      await writeSyncState({ remote_household: householdId, pull_cursor: '0', last_synced_at: null });
      const { cursor } = await pull(householdId, key, 0);
      await writeSyncState({ pull_cursor: String(cursor), last_synced_at: new Date().toISOString() });
    } finally {
      applyingRemote = false;
    }
    if (!(await getOptionalConsent(SYNC_NOTICE_VERSION))) await grantOptionalConsent(SYNC_NOTICE_VERSION);
    set({ status: 'on', error: null });
    // The family joined here may have another plan.
    void refreshPlan(true);
    await refresh();
  }

  return {
    status: syncConfigured ? 'signed_out' : 'unconfigured',
    checked: false,
    email: null,
    householdId: null,
    lastSyncedAt: null,
    pending: 0,
    syncing: false,
    error: null,
    circleError: null,

    async init() {
      if (!syncConfigured) return set({ status: 'unconfigured' });
      await refresh();
      try {
        listen();
        const { data, error } = await supabase().auth.getSession();
        const user = data.session?.user ?? null;
        // Offline, an old sign-in can't be renewed. That person is still signed in.
        const known = !!user || (!!error && isAuthRetryableFetchError(error));
        const { householdId } = await readSyncState();
        set({
          email: user?.email ?? null,
          status: !known ? 'signed_out' : householdId ? 'on' : 'signed_in',
          checked: true,
        });
        if (user) {
          void markActive();
          void refreshPlan();
        }
      } catch (e) {
        set({ error: friendlyError(e) });
      }
      startAutoSync();
      if (get().status === 'on') void get().syncNow();
    },

    async sendLink(email) {
      const { error } = await supabase().auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { shouldCreateUser: true, emailRedirectTo: Linking.createURL('auth-callback') },
      });
      if (error) throw new Error(friendlyError(error));
    },

    async completeLink(code) {
      const { data, error } = await supabase().auth.exchangeCodeForSession(code);
      if (error) throw new Error(friendlyError(error));
      await welcome(data.user?.email ?? null);
    },

    async verifyCode(email, code) {
      const { data, error } = await supabase().auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code.replace(/\D/g, ''),
        type: 'email',
      });
      if (error) throw new Error(friendlyError(error));
      await welcome(data.user?.email ?? null);
    },

    async signInWithPassword(email, password) {
      const { data, error } = await supabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) throw new Error(/credentials/i.test(error.message) ? 'That email and password don’t match.' : friendlyError(error));
      await welcome(data.user?.email ?? null);
    },

    async turnOn() {
      const household = await getHousehold();
      if (!household) throw new Error('Set up your family first.');
      if (!(await getOptionalConsent(SYNC_NOTICE_VERSION))) await grantOptionalConsent(SYNC_NOTICE_VERSION);
      await getOrCreateFamilyKey();
      const { error } = await supabase().rpc('create_household', { p_id: household.id });
      if (error) throw new Error(friendlyError(error));
      await writeSyncState({ remote_household: household.id, pull_cursor: '0' });
      await enqueueAllRows();
      set({ status: 'on', error: null });
      await get().syncNow();
      if (get().error) throw new Error(get().error!);
    },

    async syncNow() {
      if (get().status !== 'on' || get().syncing) return;
      const key = await getFamilyKey();
      if (!key) return set({ error: 'This phone is missing the family key. Use your recovery code to restore it.' });
      set({ syncing: true });
      applyingRemote = true;
      try {
        const result = await syncOnce(key);
        set({
          circleError: result.circleError,
          error: result.unreadable
            ? `${result.unreadable} item(s) couldn’t be decrypted on this phone. Check you’re in the right family.`
            : null,
        });
      } catch (e) {
        const msg = friendlyError(e);
        set({
          error: /not a member/i.test(msg)
            ? 'The cloud copy of this family was deleted. Your data is still on this phone. Turn sync on again to upload a fresh copy.'
            : msg,
        });
        if (/not a member/i.test(msg)) {
          await writeSyncState({ remote_household: null, pull_cursor: null });
          set({ status: 'signed_in' });
        }
      } finally {
        applyingRemote = false;
        set({ syncing: false });
        await refresh();
      }
      // Changes made while this round was running go up in the next one.
      if (get().status === 'on' && get().pending > 0 && !get().error) {
        if (debounce) clearTimeout(debounce);
        debounce = setTimeout(() => void get().syncNow(), 3000);
      }
    },

    async createInvite() {
      const { householdId } = await readSyncState();
      const key = await getFamilyKey();
      if (!householdId || !key) throw new Error('Turn on sync first.');
      const token = base64urlnopad.encode(getRandomBytes(32));
      const { data, error } = await supabase().rpc('create_invite', { p_household: householdId, p_token: token });
      if (error) throw new Error(friendlyError(error));
      return { text: encodeInvite({ householdId, token, key }), expiresAt: String(data) };
    },

    async joinWithInvite(scanned) {
      const invite = decodeInvite(scanned.trim());
      if (!invite) throw new Error('That isn’t a Little Steps invite. Ask your partner to open Invite partner and try again.');
      const { data, error } = await supabase().rpc('join_household', { p_token: invite.token });
      if (error) throw new Error(friendlyError(error));
      const householdId = String(data);
      if (householdId !== invite.householdId || !(await keyOpensHousehold(householdId, invite.key))) {
        throw new Error('This invite doesn’t match the family on the server. Ask your partner for a new one.');
      }
      await setFamilyKey(invite.key);
      await adopt(householdId);
    },

    async restoreWithCode(code) {
      const key = parseRecoveryCode(code);
      if (!key) throw new Error('That recovery code doesn’t look right. Check each group of letters and try again.');
      const { data: auth } = await supabase().auth.getUser();
      if (!auth.user) throw new Error('Sign in first.');
      const { data, error } = await supabase().from('household_members').select('household_id').eq('user_id', auth.user.id);
      if (error) throw new Error(friendlyError(error));
      const ids = (data ?? []).map((r) => String((r as { household_id: string }).household_id));
      if (ids.length === 0) throw new Error('This email isn’t part of a family yet. Ask your partner for an invite QR code.');
      for (const id of ids) {
        if (await keyOpensHousehold(id, key)) {
          await setFamilyKey(key);
          return adopt(id);
        }
      }
      throw new Error('This recovery code doesn’t match your family. Check it and try again.');
    },

    async signOut() {
      await forgetAccount();
      await refresh();
    },

    async deleteAccount() {
      const { error } = await supabase().rpc('delete_my_account');
      if (error) throw new Error(friendlyError(error));
      await withdrawOptionalConsent(SYNC_NOTICE_VERSION);
      await forgetFamilyKey();
      await forgetAccount();
      await refresh();
    },

    async deleteCloudCopy() {
      const { householdId } = await readSyncState();
      if (householdId) {
        const { error } = await supabase().rpc('delete_household', { p_household: householdId });
        if (error) throw new Error(friendlyError(error));
      }
      await writeSyncState({ remote_household: null, pull_cursor: null, last_synced_at: null });
      await withdrawOptionalConsent(SYNC_NOTICE_VERSION);
      set({ status: 'signed_in', error: null });
      await refresh();
    },

    async eraseCloud() {
      if (get().status === 'unconfigured' || get().status === 'signed_out') {
        await forgetFamilyKey();
        return;
      }
      const { householdId } = await readSyncState();
      if (householdId) {
        const { error } = await supabase().rpc('delete_household', { p_household: householdId });
        if (error) throw new Error(friendlyError(error));
      }
      const { error } = await supabase().rpc('delete_my_account');
      if (error) throw new Error(friendlyError(error));
      await supabase().auth.signOut({ scope: 'local' }).catch(() => undefined);
      await forgetFamilyKey();
      set({ status: 'signed_out', email: null, householdId: null, error: null });
    },
  };
});
