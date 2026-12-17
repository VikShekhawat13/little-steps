/**
 * Gentle questions on Today, one at a time: turn on backup, share usage statistics, suggest an idea.
 * Pure rules; the answers are kept in settings.nudges.
 */
export type NudgeId = 'sync' | 'usage' | 'suggest';
export type NudgeAnswers = Partial<Record<NudgeId, { later?: string; never?: boolean }>>;

const DAY = 86_400_000;
/** How long "Remind me later" waits. */
export const LATER_DAYS: Record<NudgeId, number> = { sync: 3, usage: 7, suggest: 30 };

export function pickNudge(x: {
  now: number;
  firstUsedAt: string | null;
  /** When this app session began. The statistics question waits for a later session than the first. */
  sessionStart: number;
  answers: NudgeAnswers;
  syncConfigured: boolean;
  syncOn: boolean;
  usageConfigured: boolean;
  usageOn: boolean;
}): NudgeId | null {
  const first = x.firstUsedAt ? Date.parse(x.firstUsedAt) : NaN;
  const days = Number.isNaN(first) ? 0 : (x.now - first) / DAY;
  const open = (id: NudgeId) => {
    const a = x.answers[id];
    if (a?.never) return false;
    const later = a?.later ? Date.parse(a.later) : NaN;
    return Number.isNaN(later) || later <= x.now;
  };
  // Backup from the second day: by then there is something worth keeping.
  if (x.syncConfigured && !x.syncOn && days >= 1 && open('sync')) return 'sync';
  // Statistics from the next time the app opens: right after setup the parent has just answered this on the privacy step.
  const laterSession = !Number.isNaN(first) && first < x.sessionStart;
  if (x.usageConfigured && !x.usageOn && laterSession && open('usage')) return 'usage';
  if (days >= 14 && open('suggest')) return 'suggest';
  return null;
}

export const laterFrom = (id: NudgeId, now: number) => new Date(now + LATER_DAYS[id] * DAY).toISOString();
