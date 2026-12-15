/**
 * The complete list of what optional usage statistics can contain. If it isn't here, it can't be sent.
 *
 * Never add: names, dates, notes, counts, email or account ids, anything a parent typed, whether the
 * family is expecting or has a baby, and anything from the kick counter, contraction timer, baby logs,
 * vaccines, mood journal, baby names, letters, roles or contacts. Using a pregnancy app is sensitive in itself. Keep in step with
 * docs/PRIVACY.md §3 and the notice in src/features/privacy/notice.ts.
 */
export type UsageEvents = {
  app_opened: null;
  setup_finished: null;
  screen_viewed: { screen: 'today' | 'calendar' | 'lists' | 'more' };
  visit_saved: null;
  list_opened: null;
  look_changed: { look: 'classic' | 'jungle' | 'crayon' };
  screen_style_changed: { screen: 'kicks' | 'contractions' | 'baby' | 'mood'; style: 'standard' | 'other' };
  setting_changed: { setting: 'app_lock' | 'reminders'; on: boolean };
  sync_turned_on: null;
  partner_joined: null;
  export_made: null;
  tips_replayed: null;
};
export type UsageEvent = keyof UsageEvents;

const SHAPE: { [E in UsageEvent]: readonly string[] } = {
  app_opened: [],
  setup_finished: [],
  screen_viewed: ['screen'],
  visit_saved: [],
  list_opened: [],
  look_changed: ['look'],
  screen_style_changed: ['screen', 'style'],
  setting_changed: ['setting', 'on'],
  sync_turned_on: [],
  partner_joined: [],
  export_made: [],
  tips_replayed: [],
};

/** Drops anything that isn't on the list, so a mistake elsewhere can't leak data. Null: not an allowed event. */
export function allowedProps(event: string, props: Record<string, unknown> | null): Record<string, string | boolean> | null {
  if (!Object.hasOwn(SHAPE, event)) return null;
  const out: Record<string, string | boolean> = {};
  for (const key of SHAPE[event as UsageEvent]) {
    const v = props?.[key];
    if (typeof v === 'boolean' || (typeof v === 'string' && /^[a-z_]{1,20}$/.test(v))) out[key] = v;
  }
  return out;
}

export const USAGE_TABS = ['today', 'calendar', 'lists', 'more'] as const;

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
