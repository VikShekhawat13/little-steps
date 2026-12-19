/**
 * Every notification Little Steps sends, the group it belongs to and the buttons it carries.
 * Pure: no Expo imports, so the rules can be tested. See docs/ARCHITECTURE.md, "Notifications".
 *
 * Rules for the words: a lock screen can be read by anyone, so a notification never names a person,
 * a baby, a medicine, a visit kind or what was logged. Gentle ones never say forgot, missing or overdue.
 */

/** The six groups: each is an Android channel the parent can turn off, and a switch in Profile → Notifications. */
export type GroupId = 'visits' | 'baby' | 'diary' | 'partner' | 'circle' | 'app';

export const GROUPS: readonly { id: GroupId; name: string; about: string }[] = [
  { id: 'visits', name: 'Visits & schedule', about: 'Visits, questions to ask, vaccines and tests, the new week' },
  { id: 'baby', name: 'Baby care', about: 'Feeds, medicine, sleep and details to add' },
  { id: 'diary', name: 'Daily diary', about: 'The night diary, kick counts, letters and firsts' },
  { id: 'partner', name: 'Partner', about: 'Names, letters and visits from your partner' },
  { id: 'circle', name: 'Family circle', about: 'Love from family, and requests to join' },
  { id: 'app', name: 'App & account', about: 'Your plan, backup and sync' },
];

export type NoteKind =
  | 'pregnancy-week'
  | 'planned'
  | 'visit-ask'
  | 'visit-after'
  | 'due-today'
  | 'week-ready'
  | 'baby-set'
  | 'baby-details'
  | 'baby-visit'
  | 'sleep-long'
  | 'diary'
  | 'kicks'
  | 'letter'
  | 'firsts'
  | 'bag'
  | 'backup'
  | 'trial'
  | 'snooze';

export const GROUP_OF: Record<NoteKind, GroupId> = {
  'pregnancy-week': 'visits',
  planned: 'visits',
  'visit-ask': 'visits',
  'visit-after': 'visits',
  'due-today': 'visits',
  bag: 'visits',
  'week-ready': 'baby',
  'baby-set': 'baby',
  'baby-details': 'baby',
  'baby-visit': 'baby',
  'sleep-long': 'baby',
  diary: 'diary',
  kicks: 'diary',
  letter: 'diary',
  firsts: 'diary',
  backup: 'app',
  trial: 'app',
  // A snoozed note keeps the group of the one it came from (in its data).
  snooze: 'app',
};

/** Gentle notes: at most three a day, never in quiet hours. The others come at a time the parent chose or set up. */
export const GENTLE: ReadonlySet<NoteKind> = new Set(['visit-ask', 'visit-after', 'bag', 'diary', 'letter', 'firsts', 'backup', 'week-ready']);
export const MAX_GENTLE_A_DAY = 3;

/** Button ids. Kept short: they come back in the response. */
export type ActionId =
  | 'question'
  | 'note'
  | 'done'
  | 'tomorrow'
  | 'feed'
  | 'snooze30'
  | 'given'
  | 'snooze15'
  | 'woke'
  | 'sleeping'
  | 'write'
  | 'first'
  | 'later'
  | 'nothing';

export type Button = { id: ActionId; title: string; text?: string };

/** A category is a set of buttons. Ids have no ':' or '-' (Expo's rule). */
export const CATEGORIES = {
  visitsoon: [{ id: 'question', title: 'Add a question', text: 'A question for the visit' }],
  visitask: [
    { id: 'question', title: 'Add a question', text: 'A question for the visit' },
    { id: 'nothing', title: 'Nothing for now' },
  ],
  visitafter: [
    { id: 'note', title: 'Add a note', text: 'How did it go?' },
    { id: 'later', title: 'Later' },
  ],
  duetoday: [
    { id: 'done', title: 'Mark as done' },
    { id: 'tomorrow', title: 'Remind me tomorrow' },
  ],
  dueweek: [{ id: 'tomorrow', title: 'Remind me tomorrow' }],
  feed: [
    { id: 'feed', title: 'Log feed now' },
    { id: 'snooze30', title: 'In 30 min' },
  ],
  medicine: [
    { id: 'given', title: 'Given' },
    { id: 'snooze15', title: 'In 15 min' },
  ],
  sleeplong: [
    { id: 'woke', title: 'Woke up' },
    { id: 'sleeping', title: 'Still sleeping' },
  ],
  diary: [
    { id: 'write', title: 'Write a line', text: 'A line for tonight' },
    { id: 'later', title: 'Not tonight' },
  ],
  letter: [
    { id: 'write', title: 'Write', text: 'A few words for your little one' },
    { id: 'later', title: 'Later' },
  ],
  firsts: [
    { id: 'first', title: 'Add a first', text: 'Something new' },
    { id: 'later', title: 'Later' },
  ],
  later: [{ id: 'later', title: 'Later' }],
} as const satisfies Record<string, readonly Button[]>;

export type CategoryId = keyof typeof CATEGORIES;

/** With app lock on, nothing is written without unlocking: no buttons at all, a tap opens the app. */
export const categoryFor = (category: CategoryId | undefined, appLock: boolean): CategoryId | undefined =>
  appLock ? undefined : category;

/** Text typed into a notification is kept as short as the app's own boxes allow. */
export const TEXT_MAX = 280;
export const cleanText = (s: string | null | undefined) => (s ?? '').trim().slice(0, TEXT_MAX);
