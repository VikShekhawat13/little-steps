// Little Steps: whether a family has bought the Family plan (see supabase/migrations/20261218000002_purchases.sql).
//
// A phone calls this right after a purchase or a restore ({ "mine": true }), and when a bought plan is close to its
// end date, to pick up the renewal. The function asks RevenueCat with the secret key, saves the end date, and
// answers with the plan, like my_plan(). The phone is never trusted about a purchase.
//
// Deploy: Supabase dashboard → Edge Functions → Deploy a new function → name "plan-check", paste this file, turn
// "Verify JWT" off (the function checks the sign-in itself). Add the secret REVENUECAT_SECRET_KEY under
// Edge Functions → Secrets: RevenueCat → Project settings → API keys → a secret key (starts with sk_).

import { createClient } from 'npm:@supabase/supabase-js@2';

/** The RevenueCat entitlement that means "Family plan". Keep in step with src/features/plan/billing.ts. */
const ENTITLEMENT = 'family';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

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

type Entitlement = { expires_date: string | null; grace_period_expires_date?: string | null; product_identifier: string };
type Subscriber = {
  entitlements?: Record<string, Entitlement>;
  subscriptions?: Record<string, { unsubscribe_detected_at?: string | null }>;
};

/** What RevenueCat knows about one person's Family plan. Null when RevenueCat couldn't be asked. */
async function askRevenueCat(userId: string, secret: string) {
  const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { authorization: `Bearer ${secret}`, accept: 'application/json' },
  });
  if (!res.ok) return null;
  const { subscriber } = (await res.json()) as { subscriber?: Subscriber };
  const e = subscriber?.entitlements?.[ENTITLEMENT];
  if (!e) return { active: false, expires: null, product: null, renews: false };
  // Google gives a few days to fix a failed payment; the plan stays open meanwhile.
  const ends = [e.expires_date, e.grace_period_expires_date].filter((d): d is string => !!d).sort().pop() ?? null;
  const active = ends === null || Date.parse(ends) > Date.now();
  const sub = subscriber?.subscriptions?.[e.product_identifier];
  return { active, expires: ends, product: e.product_identifier, renews: !sub?.unsubscribe_detected_at };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt) return json({ error: 'Not signed in' }, 401);
  const secret = Deno.env.get('REVENUECAT_SECRET_KEY');
  if (!secret) return json({ error: 'Payments aren’t set up yet' }, 503);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: who, error: authError } = await admin.auth.getUser(jwt);
  if (authError || !who.user) return json({ error: 'Not signed in' }, 401);
  const me = who.user.id;

  const body = (await req.json().catch(() => ({}))) as { mine?: boolean };
  const { data: due } = await admin.rpc('purchases_to_check', { p_user: me });
  const people = new Set<string>((due as string[] | null) ?? []);
  if (body.mine) people.add(me);

  for (const id of people) {
    const found = await askRevenueCat(id, secret).catch(() => null);
    if (!found) continue; // RevenueCat is down: keep what we had.
    await admin.rpc('save_purchase', {
      p_user: id,
      p_active: found.active,
      p_expires: found.expires,
      p_product: found.product,
      p_will_renew: found.renews,
    });
  }

  const { data: plan, error } = await admin.rpc('plan_of', { p_user: me });
  if (error) return json({ error: 'Could not read the plan' }, 500);
  return json(plan);
});
