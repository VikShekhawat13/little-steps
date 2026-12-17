// Little Steps: sends the alerts waiting for a family (see supabase/migrations/20261218000001_push.sql).
//
// A phone calls this after it uploaded something. The function asks the database what is waiting for the
// families of the person who called, and sends it through Expo's push service, which hands it to Google (FCM).
// The text is always one of the fixed lines below: the server can't read what a family wrote, and never sends it.
//
// Deploy: Supabase dashboard → Edge Functions → Deploy a new function → name "family-alerts", paste this file.
// Turn "Verify JWT" off: this function checks the sign-in itself, which works with every kind of Supabase key.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set by Supabase. EXPO_ACCESS_TOKEN is optional (Expo's
// "enhanced push security"); add it under Edge Functions → Secrets only if you turned that on.

import { createClient } from 'npm:@supabase/supabase-js@2';

type Kind = 'name' | 'letter' | 'visit' | 'love' | 'request' | 'update';

const TEXT: Record<Kind, { title: string; body: string; url: string; group: 'partner' | 'circle' }> = {
  name: { title: 'A new name idea', body: 'Your partner added a name idea. Tap to see it.', url: '/care/names', group: 'partner' },
  letter: { title: 'A new letter', body: 'Your partner wrote a letter to your baby.', url: '/care/letters', group: 'partner' },
  visit: { title: 'A new visit', body: 'Your partner added a visit to the calendar.', url: '/calendar', group: 'partner' },
  love: { title: 'Love from your family', body: 'Someone in your family circle sent you love.', url: '/settings/circle', group: 'circle' },
  request: { title: 'Someone asked to join', body: 'A relative asked to join your family circle.', url: '/settings/circle', group: 'circle' },
  update: { title: 'News from the family', body: 'There’s something new to see.', url: '/', group: 'circle' },
};

const SEND = 'https://exp.host/--/api/v2/push/send';

/** The legacy service key, or the first of the new secret keys on projects that turned legacy keys off. */
function serverKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>;
    return keys.default ?? Object.values(keys)[0] ?? '';
  } catch {
    return '';
  }
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt) return json({ error: 'Not signed in' }, 401);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: who, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !who.user) return json({ error: 'Not signed in' }, 401);

  const { data, error } = await admin.rpc('claim_alerts', { p_user: who.user.id });
  if (error) return json({ error: 'Could not read alerts' }, 500);
  const rows = (data ?? []) as { token: string; kind: Kind }[];
  if (!rows.length) return json({ sent: 0 });

  const messages = rows
    .filter((r) => r.kind in TEXT)
    .map((r) => {
      const t = TEXT[r.kind];
      return {
        to: r.token,
        title: t.title,
        body: t.body,
        channelId: `group_${t.group}`,
        data: { url: t.url, group: t.group, kind: `push-${r.kind}` },
        priority: 'default',
        // A newer alert of the same kind replaces the older one on the phone.
        collapseId: `push-${r.kind}`,
        ttl: 2 * 24 * 3600,
      };
    });

  const headers: Record<string, string> = { accept: 'application/json', 'content-type': 'application/json' };
  const token = Deno.env.get('EXPO_ACCESS_TOKEN');
  if (token) headers.authorization = `Bearer ${token}`;

  const gone: string[] = [];
  let sent = 0;
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    try {
      const res = await fetch(SEND, { method: 'POST', headers, body: JSON.stringify(batch) });
      if (!res.ok) continue;
      const out = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
      (out.data ?? []).forEach((ticket, n) => {
        if (ticket.status === 'ok') sent++;
        else if (ticket.details?.error === 'DeviceNotRegistered') gone.push(batch[n].to);
      });
    } catch {
      // The push service is down. These are lost: alerts are a nicety, the data itself syncs anyway.
    }
  }
  if (gone.length) await admin.rpc('forget_push_tokens', { p_tokens: gone });
  return json({ sent });
});
