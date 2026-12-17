/**
 * Alerts from the partner and the family circle, the server side of it. No notification code here, so the sync
 * engine and the sign-out can use it (and their tests can load it).
 *
 * The server only learns which table a new row went to, so an alert says "Your partner added a name idea", never
 * the name. See supabase/migrations/20261218000001_push.sql and supabase/functions/family-alerts.
 */
import { useSettings } from '@/features/settings/store';
import { supabase, syncConfigured } from '@/sync/supabase';

/** New rows in these tables tell the other parent. Keep in step with the trigger alert_on_record. */
export const PARTNER_TABLES = ['baby_name', 'letter', 'appointment'] as const;

/** Push groups the server knows about. The others are planned on the phone. */
export const PUSH_GROUPS = ['partner', 'circle'] as const;

/** Did this upload have anything the other parent hears about? */
export const tellsPartner = (records: Record<string, unknown>[]) =>
  records.some((r) => r.deleted !== true && (PARTNER_TABLES as readonly string[]).includes(String(r.table_name)));

const WAIT = 5_000;
let timer: ReturnType<typeof setTimeout> | null = null;

/**
 * Asks the server to send what is waiting, a few seconds after the last upload, so a burst of changes is one call.
 * Fails quietly: an alert is a nicety, the data itself syncs anyway.
 */
export function sendAlertsSoon(): void {
  if (!syncConfigured) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void supabase()
      .functions.invoke('family-alerts', { body: {} })
      .catch(() => undefined);
  }, WAIT);
}

/** What the server should know: this phone's push address, and which groups are off. */
export async function sendPushToken(token: string, off: string[]): Promise<boolean> {
  const { error } = await supabase().rpc('register_push_token', { p_token: token, p_off: off });
  if (error) return false;
  await useSettings.getState().set('pushSent', { token, off, at: new Date().toISOString() });
  return true;
}

/** Signing out: this phone stops getting alerts for this account. */
export async function forgetPushToken(): Promise<void> {
  const sent = useSettings.getState().pushSent;
  if (!sent || !syncConfigured) return;
  await supabase()
    .rpc('forget_push_token', { p_token: sent.token })
    .then(
      () => undefined,
      () => undefined,
    );
  await useSettings.getState().set('pushSent', null);
}
