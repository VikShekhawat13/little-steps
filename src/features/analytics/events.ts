/**
 * The complete list of what optional usage statistics can contain. If it isn't here, it can't be sent:
 * every detail has a fixed list of values, so nothing a parent typed can ever pass.
 *
 * Since notice usage-2026-12-16 the parent agrees to share which screens and features they use, and for
 * how long, which can show whether the family is expecting or has a baby. Still never: names, dates,
 * notes, counts, amounts, email or account ids, or anything a parent typed or recorded.
 * Keep in step with docs/PRIVACY.md §3a and the notice in src/features/privacy/notice.ts.
 */

/** Screens by name. A path that isn't here is sent as "other". */
export const SCREENS = {
  '/': 'today',
  '/kicks': 'kicks_tab',
  '/calendar': 'calendar',
  '/lists': 'lists',
  '/me': 'me_tab',
  '/more': 'more',
  '/kick/session': 'kick_counter',
  '/kick/history': 'kick_history',
  '/kick/log': 'kick_log',
  '/kick/past': 'kick_past',
  '/care/contractions': 'contractions',
  '/care/journal': 'journal',
  '/care/me-log': 'me_log',
  '/care/my-trends': 'my_trends',
  '/care/my-sharing': 'my_sharing',
  '/care/journey': 'journey',
  '/care/pregnancy-trends': 'pregnancy_trends',
  '/care/names': 'names',
  '/care/name': 'name',
  '/care/letters': 'letters',
  '/care/ready': 'ready_for_day',
  '/care/contact': 'contact_edit',
  '/care/doctor': 'doctor',
  '/care/visit': 'visit',
  '/care/visit-edit': 'visit_edit',
  '/care/vaccine': 'vaccine',
  '/care/list': 'list',
  '/care/list-item': 'list_item',
  '/care/list-ready': 'list_ready',
  '/care/baby': 'baby_day',
  '/care/baby-log': 'baby_log',
  '/care/baby-history': 'baby_history',
  '/care/baby-note': 'baby_note',
  '/care/baby-notes': 'baby_notes',
  '/care/baby-reminders': 'baby_reminders',
  '/care/details': 'details_later',
  '/care/growth': 'growth',
  '/care/growth-edit': 'growth_edit',
  '/care/firsts': 'firsts',
  '/care/first-edit': 'first_edit',
  '/care/highlights': 'highlights',
  '/care/help': 'help',
  '/settings': 'profile',
  '/settings/picture': 'picture',
  '/settings/look': 'look',
  '/settings/partner': 'partner',
  '/settings/account': 'account',
  '/settings/family': 'family',
  '/settings/invite': 'invite',
  '/settings/join': 'join',
  '/settings/plan': 'plan',
  '/plans': 'plans',
  '/settings/privacy': 'privacy',
  '/settings/role': 'role',
  '/settings/sync': 'sync',
  '/settings/suggest': 'suggest',
  '/onboarding/start': 'onboarding_start',
  '/onboarding/account': 'onboarding_account',
  '/onboarding/family': 'onboarding_family',
  '/onboarding/join': 'onboarding_join',
  '/onboarding/finish': 'onboarding_finish',
} as const;
export type ScreenName = (typeof SCREENS)[keyof typeof SCREENS] | 'kick_session' | 'other';

/** "/kick/0193…" is a past session: the id is dropped. */
export function screenName(path: string): ScreenName {
  const p = path.replace(/\/+$/, '') || '/';
  if (/^\/kick\/[^/]+$/.test(p) && !(p in SCREENS)) return 'kick_session';
  return (SCREENS as Record<string, ScreenName>)[p] ?? 'other';
}

/** Rough bands only: exact times aren't needed to see where people spend their time. */
export const TIME_BANDS = ['under_10s', 's10_30', 's30_2m', 'm2_10', 'over_10m'] as const;
export type TimeBand = (typeof TIME_BANDS)[number];
export function timeBand(ms: number): TimeBand {
  if (ms < 10_000) return 'under_10s';
  if (ms < 30_000) return 's10_30';
  if (ms < 120_000) return 's30_2m';
  if (ms < 600_000) return 'm2_10';
  return 'over_10m';
}
export const COUNT_BANDS = ['one', 'two_five', 'six_fifteen', 'over_fifteen'] as const;
export type CountBand = (typeof COUNT_BANDS)[number];
export const countBand = (n: number): CountBand => (n <= 1 ? 'one' : n <= 5 ? 'two_five' : n <= 15 ? 'six_fifteen' : 'over_fifteen');

/** What was used, never what was in it. */
export const FEATURES = {
  kicks: ['started', 'finished', 'past_added'],
  contractions: ['timed'],
  // Only that something was logged: what and when would describe the baby's day (DPDPA s.9).
  baby: ['logged'],
  visit: ['saved', 'question_added'],
  calendar: ['item_added', 'pack_added'],
  lists: ['created', 'item_added', 'pack_added'],
  journal: ['saved'],
  names: ['suggested', 'answered'],
  letters: ['saved'],
} as const;
export type Feature = keyof typeof FEATURES;
export type FeatureAction<F extends Feature> = (typeof FEATURES)[F][number];

export const ACCOUNT = ['none', 'trial', 'signed_in', 'needed'] as const;
export const PLAN = ['free', 'family_trial', 'family_gift', 'family'] as const;
const NUDGES = ['sync', 'usage', 'suggest'] as const;

export type UsageEvents = {
  app_opened: null;
  session_ended: { time: TimeBand; screens: CountBand };
  setup_finished: null;
  onboarding_path: { path: 'new' | 'join' | 'restore' | 'circle' };
  screen_viewed: { screen: ScreenName };
  screen_left: { screen: ScreenName; time: TimeBand };
  feature_used: { [F in Feature]: { feature: F; action: FeatureAction<F> } }[Feature];
  visit_saved: null;
  list_opened: null;
  look_changed: { look: 'classic' | 'jungle' | 'crayon' | 'sky' };
  screen_style_changed: { screen: 'kicks' | 'contractions' | 'baby' | 'mood'; style: 'standard' | 'other' };
  setting_changed: { setting: 'app_lock' | 'reminders'; on: boolean };
  sync_turned_on: null;
  partner_joined: null;
  export_made: null;
  tips_replayed: null;
  nudge: { nudge: (typeof NUDGES)[number]; answer: 'shown' | 'yes' | 'later' | 'never' };
  suggestion_sent: { kind: 'idea' | 'problem' | 'love' };
};
export type UsageEvent = keyof UsageEvents;

type Allowed = readonly string[] | 'boolean';
const screenValues = [...new Set(Object.values(SCREENS)), 'kick_session', 'other'];
const allFeatureActions = [...new Set(Object.values(FEATURES).flat())];

const SHAPE: { [E in UsageEvent]: Record<string, Allowed> } = {
  app_opened: {},
  session_ended: { time: TIME_BANDS, screens: COUNT_BANDS },
  setup_finished: {},
  onboarding_path: { path: ['new', 'join', 'restore', 'circle'] },
  screen_viewed: { screen: screenValues },
  screen_left: { screen: screenValues, time: TIME_BANDS },
  feature_used: { feature: Object.keys(FEATURES), action: allFeatureActions },
  visit_saved: {},
  list_opened: {},
  look_changed: { look: ['classic', 'jungle', 'crayon', 'sky'] },
  screen_style_changed: { screen: ['kicks', 'contractions', 'baby', 'mood'], style: ['standard', 'other'] },
  setting_changed: { setting: ['app_lock', 'reminders'], on: 'boolean' },
  sync_turned_on: {},
  partner_joined: {},
  export_made: {},
  tips_replayed: {},
  nudge: { nudge: NUDGES, answer: ['shown', 'yes', 'later', 'never'] },
  suggestion_sent: { kind: ['idea', 'problem', 'love'] },
};

/** Sent with every event: where this phone stands, so trial and signed-up use can be told apart. */
export type CommonProps = { account: (typeof ACCOUNT)[number]; plan: (typeof PLAN)[number]; trial_day?: string };
const COMMON: Record<string, Allowed> = { account: ACCOUNT, plan: PLAN, trial_day: ['1', '2', '3', '4', '5'] };

function pick(shape: Record<string, Allowed>, props: Record<string, unknown> | null): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (const [key, allowed] of Object.entries(shape)) {
    const v = props?.[key];
    if (allowed === 'boolean' ? typeof v === 'boolean' : typeof v === 'string' && allowed.includes(v)) out[key] = v as string | boolean;
  }
  return out;
}

/** Drops anything that isn't on the list, so a mistake elsewhere can't leak data. Null: not an allowed event. */
export function allowedProps(event: string, props: Record<string, unknown> | null): Record<string, string | boolean> | null {
  if (!Object.hasOwn(SHAPE, event)) return null;
  // A feature's action must belong to that feature.
  if (event === 'feature_used') {
    const f = props?.feature;
    const ok = typeof f === 'string' && Object.hasOwn(FEATURES, f) && (FEATURES[f as Feature] as readonly string[]).includes(props?.action as string);
    if (!ok) return {};
  }
  return pick(SHAPE[event as UsageEvent], props);
}

export const commonProps = (props: Record<string, unknown>) => pick(COMMON, props);

/** Body for PostHog's batch endpoint. Anonymous: a random id per install, no profile, no location lookup. */
export function buildBatch(
  rows: { name: string; props_json: string; at: string }[],
  ctx: { key: string; installId: string; version: string; platform: string }
) {
  return {
    api_key: ctx.key,
    batch: rows.map((r) => ({
      event: r.name,
      distinct_id: ctx.installId,
      timestamp: r.at,
      properties: {
        ...(JSON.parse(r.props_json) as Record<string, unknown>),
        distinct_id: ctx.installId,
        app_version: ctx.version,
        platform: ctx.platform,
        $process_person_profile: false,
        $geoip_disable: true,
      },
    })),
  };
}
