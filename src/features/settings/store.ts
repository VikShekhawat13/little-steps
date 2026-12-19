import { create } from 'zustand';

import { getDatabase } from '@/db/client';
import type { Role } from '@/features/people/roles';
import type { OnboardingPath } from '@/features/app/onboardingPath';
import type { ShareKind } from '@/features/me/kinds';
import type { GroupId } from '@/features/notify/kinds';
import type { PlanInfo } from '@/features/plan/plan';
import type { ScreenStyles } from './screens';
import type { Look } from '@/theme/tokens';

export type ThemePref = 'system' | 'light' | 'dark';

export type SettingsValues = {
  theme: ThemePref;
  look: Look;
  /** Kick counter, contractions, baby's day and mood journal: the standard or the other style. See ./screens. */
  screenStyles: ScreenStyles;
  /** Crayon Box: which crayon each drawing was coloured with. */
  crayonPicks: Record<string, number>;
  appLock: boolean;
  /** Seconds in background before the app locks again. */
  lockAfterSec: number;
  remindersEnabled: boolean;
  /** A note when a week with baby is complete. Only sent while reminders are on. */
  weeklyHighlights: boolean;
  /** Baby reminders on this phone. Minutes after the start of the last feed; null is off. */
  feedReminderMin: number | null;
  /** Medicine entries with a reminder: entry id and hours. */
  medicineReminders: Record<string, number>;
  /** Kind notes to add details later. Null until the parent was asked. See src/features/reminders/details.ts. */
  detailNotes: boolean | null;
  detailDelayMin: number;
  quietFrom: number;
  quietTo: number;
  /** What was planned last, which notes came, and how many in a row were left alone. */
  detailPlan: { at: string; ids: string[] } | null;
  detailSent: string[];
  detailIgnored: number;
  seenTips: string[];
  /** Which parent uses this phone. The id marks who suggested a name or wrote a letter. See src/features/people. */
  personId: string | null;
  role: Role | null;
  /** True once the parent chose a role or skipped the question. */
  roleAsked: boolean;
  /** What this parent is called, for the greeting on Today. Only on this phone, never synced. */
  myName: string | null;
  /** True once the parent gave a name or skipped the question. */
  nameAsked: boolean;
  /** Joined a family but hasn't answered "About you" yet: setup isn't finished on this phone. */
  aboutPending: boolean;
  /** Agreed names that were already celebrated on this phone. */
  namesSeen: string[];
  /** Optional anonymous usage statistics, and the random id they carry. See src/features/analytics. */
  usageStats: boolean;
  usageId: string | null;
  /** When the days without an account began, and one more day when signing in failed. See src/features/account. */
  trialStartedAt: string | null;
  trialExtraUntil: string | null;
  /** The last week (and version) the server was told this account is in use. */
  activeMark: string | null;
  /** Free or Family, as the server said last. See src/features/plan. */
  plan: PlanInfo | null;
  /** On a relative's phone: who they are to the family (see src/features/circle/people.ts). Their name is myName. */
  circleRelation: string | null;
  /** On a relative's phone: a request to join sent from a link, waiting for a parent. */
  circlePending: { requestId: string; token: string } | null;
  /** An invite link that opened the app, waiting to be used on the family circle join screen. */
  circleInviteLink: string | null;
  /** On a parent's phone: how far blessings from the family circle were read (see src/features/circle/blessings.ts). */
  blessingCursor: { householdId: string; seq: number } | null;
  /** On a parent's phone: the newest blessing already seen on Today. */
  blessingsSeenAt: string | null;
  /** First run: new family, joining a partner, or a new phone. Brings the email link back to the right step. */
  onboardingPath: OnboardingPath | null;
  /** The first time this version or later was opened. Gentle questions on Today wait a few days from here. */
  firstUsedAt: string | null;
  /** Gentle questions on Today: asked again after `later`, never again once `never`. See src/features/today/nudgeRules.ts. */
  nudges: Partial<Record<'sync' | 'usage' | 'suggest', { later?: string; never?: boolean }>>;
  /** Notification groups turned off in Profile → Notifications. See src/features/notify. */
  notifyOff: GroupId[];
  /** The new reminders of 0.16.0 wait until the parent chose: the suggested set, or their own. Null on phones set up before. */
  notifyChoice: 'suggested' | 'custom' | null;
  /** Night diary: minutes after midnight, or null when off. */
  diaryAt: number | null;
  /** When the planned diary notes come, and when one was last answered. Three left alone in a row pause it. */
  diarySent: string[];
  diaryAnswered: string | null;
  /** The diary paused itself after being left alone; Today offers to turn it back on. */
  diaryPaused: boolean;
  /** Daily kick count from week 28: minutes after midnight, or null when off. */
  kickAt: number | null;
  letterMonthly: boolean;
  firstsMonthly: boolean;
  /** A monthly reminder to export, only while sync is off. */
  backupMonthly: boolean;
  /** "Needs you" items marked done on this phone. See src/features/today/attention.ts. */
  attentionDone: string[];
  /** This person is signing up for a new family: their new account starts the 30-day Family trial. See src/features/plan/store.ts. */
  trialOnSignUp: boolean;
  /** This phone's push address as last sent to the server, with what was turned off and when. See src/features/notify/push.ts. */
  pushSent: { token: string; off: string[]; at: string } | null;
  /** Paid in Google Play, but the server couldn't confirm it yet: ask again. See src/features/plan/billing.ts. */
  purchaseToCheck: boolean;
  /** The end of the family's last trial as this phone saw it, and the trial the comparison already opened for. */
  trialSeenUntil: string | null;
  trialEndShownFor: string | null;
  /** The shared family ended for this phone while it wasn't looking: this parent still decides about the copy here. See src/features/account/FamilyEnded.tsx. */
  familyEnded: 'deleted' | 'removed' | 'gone' | null;
  /** Profile picture, only on this phone: an emoji, or a small photo kept inside the encrypted database. */
  avatar: { emoji: string } | { photo: string } | null;
  /** Which of this parent's own entries the other parent can see. Empty: none. See src/features/me. */
  meShare: ShareKind[];
  /** Little Sky: morning once baby is here, night before. Kept so the colours are right from the first moment. */
  skyMorning: boolean;
  /** The sunrise when baby arrives plays once. */
  sunriseSeen: boolean;
};

const defaults: SettingsValues = {
  theme: 'system',
  look: 'classic',
  screenStyles: {},
  crayonPicks: {},
  appLock: false,
  lockAfterSec: 30,
  remindersEnabled: false,
  weeklyHighlights: false,
  feedReminderMin: null,
  medicineReminders: {},
  detailNotes: null,
  detailDelayMin: 45,
  quietFrom: 21,
  quietTo: 8,
  detailPlan: null,
  detailSent: [],
  detailIgnored: 0,
  seenTips: [],
  personId: null,
  role: null,
  roleAsked: false,
  myName: null,
  nameAsked: false,
  aboutPending: false,
  namesSeen: [],
  usageStats: false,
  usageId: null,
  trialStartedAt: null,
  trialExtraUntil: null,
  activeMark: null,
  plan: null,
  circleRelation: null,
  circlePending: null,
  circleInviteLink: null,
  blessingCursor: null,
  blessingsSeenAt: null,
  onboardingPath: null,
  firstUsedAt: null,
  nudges: {},
  notifyOff: [],
  notifyChoice: null,
  diaryAt: 20 * 60 + 30,
  diarySent: [],
  diaryAnswered: null,
  diaryPaused: false,
  kickAt: null,
  letterMonthly: false,
  firstsMonthly: true,
  backupMonthly: true,
  attentionDone: [],
  trialOnSignUp: false,
  pushSent: null,
  purchaseToCheck: false,
  trialSeenUntil: null,
  trialEndShownFor: null,
  familyEnded: null,
  avatar: null,
  meShare: [],
  skyMorning: false,
  sunriseSeen: false,
};

type SettingsStore = SettingsValues & {
  load: () => Promise<void>;
  set: <K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) => Promise<void>;
  markTipSeen: (tourId: string) => Promise<void>;
  resetTips: () => Promise<void>;
  resetToDefaults: () => void;
};

/** Phone-only preferences (not synced). Stored in the encrypted database's app_setting table. */
export const useSettings = create<SettingsStore>((setState, getState) => ({
  ...defaults,

  async load() {
    const { db } = getDatabase();
    const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM app_setting');
    const loaded: Partial<SettingsValues> = {};
    for (const r of rows) {
      if (r.key in defaults) {
        try {
          (loaded as Record<string, unknown>)[r.key] = JSON.parse(r.value);
        } catch {
          // ignore a corrupt value; the default is used
        }
      }
    }
    setState({ ...defaults, ...loaded });
  },

  async set(key, value) {
    setState({ [key]: value } as Partial<SettingsValues>);
    const { db } = getDatabase();
    await db.runAsync(
      'INSERT INTO app_setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, JSON.stringify(value)]
    );
  },

  async markTipSeen(tourId) {
    const seen = getState().seenTips;
    if (seen.includes(tourId)) return;
    await getState().set('seenTips', [...seen, tourId]);
  },

  async resetTips() {
    await getState().set('seenTips', []);
  },

  resetToDefaults() {
    setState(defaults);
  },
}));
