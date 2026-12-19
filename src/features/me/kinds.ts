/**
 * What a parent can note about themself. Plain numbers as typed: no targets, no "normal" ranges, no scores.
 * Values are whole numbers: weight in grams, activity and sleep in minutes, water in glasses.
 */
import type { Ionicons } from '@expo/vector-icons';

export type MeKind = 'weight' | 'activity' | 'sleep' | 'water';
/** Moods live in the mood journal, but can be shared and shown in trends like the rest. */
export type ShareKind = MeKind | 'mood';

type IconName = keyof typeof Ionicons.glyphMap;

export const ME_KINDS: readonly { value: ShareKind; label: string; icon: IconName; about: string }[] = [
  { value: 'mood', label: 'Mood', icon: 'happy', about: 'Only the face you pick, never the words' },
  { value: 'weight', label: 'Weight', icon: 'scale', about: 'The numbers and their dates' },
  { value: 'activity', label: 'Activity', icon: 'walk', about: 'What you did and for how long' },
  { value: 'sleep', label: 'Sleep', icon: 'moon', about: 'How long you slept' },
  { value: 'water', label: 'Water', icon: 'water', about: 'Glasses a day' },
];
export const meKind = (k: ShareKind) => ME_KINDS.find((x) => x.value === k)!;
export const isMeKind = (x: unknown): x is MeKind => x === 'weight' || x === 'activity' || x === 'sleep' || x === 'water';

export const ACTIVITIES = [
  { value: 'walk', label: 'Walk', emoji: '🚶' },
  { value: 'yoga', label: 'Yoga', emoji: '🧘' },
  { value: 'stretch', label: 'Stretching', emoji: '🤸' },
  { value: 'swim', label: 'Swimming', emoji: '🏊' },
  { value: 'gym', label: 'Workout', emoji: '💪' },
  { value: 'other', label: 'Something else', emoji: '✨' },
] as const;
export type ActivityType = (typeof ACTIVITIES)[number]['value'];
/** A type from a newer version of the app reads as "Something else". */
export const activityOf = (detail: string | null) => ACTIVITIES.find((a) => a.value === detail) ?? ACTIVITIES[ACTIVITIES.length - 1];

/** Only catches a wrong unit or a slipped decimal point. It says nothing about the person. */
const PLAUSIBLE: Record<MeKind, [number, number]> = { weight: [25_000, 350_000], activity: [1, 1440], sleep: [1, 1440], water: [1, 50] };
export const meLooksTyped = (kind: MeKind, value: number) => value >= PLAUSIBLE[kind][0] && value <= PLAUSIBLE[kind][1];

/** "1 h 20 min", for minutes. */
export function minutesText(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}

export function valueText(kind: MeKind, value: number): string {
  if (kind === 'weight') return `${Math.round(value / 100) / 10} kg`;
  if (kind === 'water') return `${value} ${value === 1 ? 'glass' : 'glasses'}`;
  return minutesText(value);
}
