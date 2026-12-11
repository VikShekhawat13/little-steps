/**
 * Feature switches. A feature is built behind its switch and turned on when it is ready,
 * so half-finished work never shows up in a build. Later this is also where a paid
 * "Pro" check would live (always free today).
 */
export type FeatureId =
  | 'kicks'
  | 'contractions'
  | 'appointments'
  | 'checklists'
  | 'schedules'
  | 'baby_logs'
  | 'sync';

const ENABLED: Record<FeatureId, boolean> = {
  kicks: true,
  contractions: false,
  appointments: false,
  checklists: false,
  schedules: false,
  baby_logs: false,
  sync: true, // shown only in builds with Supabase settings (see src/sync/supabase.ts)
};

export function isEnabled(id: FeatureId): boolean {
  return ENABLED[id];
}
