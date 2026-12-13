import type { ChipOption } from '@/components/ui';
import { formatDuration, formatAge } from '@/lib/dates';

/** "just now", "2 h 5 min ago" */
export const ago = (at: string, now: number) => {
  const ms = now - Date.parse(at);
  return ms < 60_000 ? 'just now' : `${formatDuration(Math.floor(ms / 60_000) * 60_000)} ago`;
};

export type LogKind = 'feed' | 'nappy' | 'sleep' | 'medicine' | 'activity';
export type FeedMethod = 'breast_left' | 'breast_right' | 'bottle' | 'pump' | 'solids' | 'water';
export type SleepMethod = 'nap' | 'night';
export type ActivityMethod = 'tummy' | 'story' | 'outdoors' | 'crawl' | 'own' | 'bath' | 'massage' | 'nails';
export type NappyMethod = 'wet' | 'dirty' | 'both';

export const FEED_OPTIONS: readonly ChipOption<FeedMethod>[] = [
  { value: 'breast_left', label: 'Left' },
  { value: 'breast_right', label: 'Right' },
  { value: 'bottle', label: 'Bottle' },
  { value: 'pump', label: 'Pumped' },
  { value: 'solids', label: 'Solids' },
  { value: 'water', label: 'Water' },
];
export const SLEEP_OPTIONS: readonly ChipOption<SleepMethod>[] = [
  { value: 'nap', label: 'Nap' },
  { value: 'night', label: 'Night sleep' },
];
export const NAPPY_OPTIONS: readonly ChipOption<NappyMethod>[] = [
  { value: 'wet', label: 'Wet' },
  { value: 'dirty', label: 'Dirty' },
  { value: 'both', label: 'Both' },
];

export const KIND: Record<LogKind, { label: string; emoji: string; title: string }> = {
  feed: { label: 'Feed', emoji: '🍼', title: 'Feeds' },
  nappy: { label: 'Nappy', emoji: '💧', title: 'Nappies' },
  sleep: { label: 'Sleep', emoji: '😴', title: 'Sleep' },
  medicine: { label: 'Medicine', emoji: '💊', title: 'Medicine' },
  activity: { label: 'Activity', emoji: '🤸', title: 'Play & care' },
};

const FEED_LABEL: Record<FeedMethod, string> = {
  breast_left: 'Left breast',
  breast_right: 'Right breast',
  bottle: 'Bottle',
  pump: 'Pumped milk',
  solids: 'Solids',
  water: 'Water',
};

/** Things you do together. Play ones run a timer; care ones are saved with one tap. */
export const ACTIVITY: Record<ActivityMethod, { label: string; emoji: string; group: 'play' | 'care' }> = {
  tummy: { label: 'Tummy time', emoji: '🐢', group: 'play' },
  story: { label: 'Story time', emoji: '📖', group: 'play' },
  outdoors: { label: 'Outdoors', emoji: '🌳', group: 'play' },
  crawl: { label: 'Crawling', emoji: '🐾', group: 'play' },
  own: { label: 'Your own', emoji: '✨', group: 'play' },
  bath: { label: 'Bath', emoji: '🛁', group: 'care' },
  massage: { label: 'Massage', emoji: '🤲', group: 'care' },
  nails: { label: 'Nails', emoji: '✂️', group: 'care' },
};
export const ACTIVITY_OPTIONS = (Object.keys(ACTIVITY) as ActivityMethod[]).map((value) => ({ value, label: ACTIVITY[value].label, emoji: ACTIVITY[value].emoji }));

/** The five groups on the Baby tab and the day strip. */
export type Group = 'eat' | 'sleep' | 'care' | 'play' | 'health';
export const GROUPS: readonly { value: Group; label: string; emoji: string }[] = [
  { value: 'eat', label: 'Eat', emoji: '🍼' },
  { value: 'sleep', label: 'Sleep', emoji: '😴' },
  { value: 'care', label: 'Care', emoji: '💧' },
  { value: 'play', label: 'Play', emoji: '🤸' },
  { value: 'health', label: 'Health', emoji: '🌡️' },
];
export function groupOf(x: { kind: LogKind; method: string | null }): Group {
  if (x.kind === 'feed') return 'eat';
  if (x.kind === 'sleep') return 'sleep';
  if (x.kind === 'nappy') return 'care';
  if (x.kind === 'medicine') return 'health';
  return ACTIVITY[x.method as ActivityMethod]?.group ?? 'play';
}

export const methodLabel = (m: string | null) =>
  m ? (FEED_LABEL[m as FeedMethod] ?? [...NAPPY_OPTIONS, ...SLEEP_OPTIONS].find((o) => o.value === m)?.label ?? ACTIVITY[m as ActivityMethod]?.label ?? null) : null;

/** What parents see, in plain words. Recorded as it is; the app never comments on a choice. */
export type StoolColor = 'yellow' | 'green' | 'brown' | 'black' | 'red' | 'pale';
export type StoolTexture = 'watery' | 'runny' | 'seedy' | 'soft' | 'thick' | 'hard' | 'slimy';
export type StoolSize = 'smear' | 'small' | 'medium' | 'large';

export const COLOR_OPTIONS: readonly ChipOption<StoolColor>[] = [
  { value: 'yellow', label: 'Yellow', emoji: '🟡' },
  { value: 'green', label: 'Green', emoji: '🟢' },
  { value: 'brown', label: 'Brown', emoji: '🟤' },
  { value: 'black', label: 'Black', emoji: '⚫' },
  { value: 'red', label: 'Red', emoji: '🔴' },
  { value: 'pale', label: 'White or grey', emoji: '⚪' },
];
export const TEXTURE_OPTIONS: readonly ChipOption<StoolTexture>[] = [
  { value: 'watery', label: 'Watery' },
  { value: 'runny', label: 'Runny' },
  { value: 'seedy', label: 'Seedy' },
  { value: 'soft', label: 'Soft' },
  { value: 'thick', label: 'Thick' },
  { value: 'hard', label: 'Hard' },
  { value: 'slimy', label: 'Slimy' },
];
export const SIZE_OPTIONS: readonly ChipOption<StoolSize>[] = [
  { value: 'smear', label: 'Just a smear' },
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

const labelIn = (options: readonly ChipOption<string>[], value: string | null) => options.find((o) => o.value === value)?.label ?? null;
export const stoolLabels = (x: { stool_color: string | null; stool_texture: string | null; stool_size: string | null }) =>
  [labelIn(COLOR_OPTIONS, x.stool_color), labelIn(TEXTURE_OPTIONS, x.stool_texture), labelIn(SIZE_OPTIONS, x.stool_size)].filter((s): s is string => !!s);

export type NoteKind = 'temperature' | 'spit_up' | 'crying' | 'skin' | 'cord' | 'movement' | 'other';
export const NOTE_KIND: Record<NoteKind, { label: string; emoji: string; minutes?: boolean; hint: string }> = {
  temperature: { label: 'Temperature', emoji: '🌡️', hint: 'e.g. measured under the arm' },
  spit_up: { label: 'Spit-up', emoji: '🤱', hint: 'e.g. a little, after the morning feed' },
  crying: { label: 'Crying', emoji: '😢', minutes: true, hint: 'e.g. settled when carried' },
  skin: { label: 'Skin', emoji: '🔎', hint: 'e.g. small red spots on the cheeks' },
  cord: { label: 'Cord stump', emoji: '🩹', hint: 'e.g. dry, fell off today' },
  movement: { label: 'Tummy time & moving', emoji: '🤸', minutes: true, hint: 'e.g. pushed up on both arms' },
  other: { label: 'Something else', emoji: '📝', hint: 'Anything you want to remember or ask about' },
};
export const NOTE_KINDS = Object.keys(NOTE_KIND) as NoteKind[];
export const noteKind = (k: string) => NOTE_KIND[k as NoteKind] ?? NOTE_KIND.other;

/** A diary of happy moments. No ages on purpose: every baby has their own order and pace. */
export const FIRSTS = [
  { ref: 'smile', label: 'First smile', emoji: '😊' },
  { ref: 'laugh', label: 'First laugh', emoji: '😄' },
  { ref: 'bath', label: 'First bath', emoji: '🛁' },
  { ref: 'outing', label: 'First outing', emoji: '🌳' },
  { ref: 'head', label: 'Held head up', emoji: '💪' },
  { ref: 'roll', label: 'Rolled over', emoji: '🔄' },
  { ref: 'sit', label: 'Sat up', emoji: '🪑' },
  { ref: 'crawl', label: 'Crawled', emoji: '🐾' },
  { ref: 'tooth', label: 'First tooth', emoji: '🦷' },
  { ref: 'solids', label: 'First solid food', emoji: '🥣' },
  { ref: 'stand', label: 'Stood up', emoji: '🧍' },
  { ref: 'steps', label: 'First steps', emoji: '👣' },
  { ref: 'word', label: 'First word', emoji: '💬' },
] as const;
export const firstEmoji = (ref: string | null) => FIRSTS.find((f) => f.ref === ref)?.emoji ?? '⭐';

/** Age on a past day, for growth and firsts. "Born today" would read oddly there. */
export const ageThen = (birthDate: string, day: string) => (day === birthDate ? 'Day of birth' : formatAge(birthDate, day));
