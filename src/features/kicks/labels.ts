import type { ChipOption } from '@/components/ui';

export type MovementType = 'kick' | 'roll' | 'flutter' | 'hiccups';
export type Intensity = 'gentle' | 'moderate' | 'strong';
export type Position = 'left_side' | 'right_side' | 'back' | 'sitting' | 'standing' | 'after_meal' | 'other';

export const TYPE_OPTIONS: readonly ChipOption<MovementType>[] = [
  { value: 'kick', label: 'Kick', emoji: '🦶' },
  { value: 'roll', label: 'Roll', emoji: '🌀' },
  { value: 'flutter', label: 'Flutter', emoji: '🦋' },
  { value: 'hiccups', label: 'Hiccups', emoji: '🫧' },
];

export const INTENSITY_OPTIONS: readonly ChipOption<Intensity>[] = [
  { value: 'gentle', label: 'Gentle' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'strong', label: 'Strong' },
];

export const POSITION_OPTIONS: readonly ChipOption<Position>[] = [
  { value: 'left_side', label: 'Lying on my left side' },
  { value: 'right_side', label: 'Lying on my right side' },
  { value: 'back', label: 'Lying on my back' },
  { value: 'sitting', label: 'Sitting' },
  { value: 'standing', label: 'Standing' },
  { value: 'after_meal', label: 'After a meal' },
  { value: 'other', label: 'Other' },
];

const lookup = <T extends string>(options: readonly ChipOption<T>[]) =>
  (value: string | null | undefined): string | null =>
    options.find((o) => o.value === value)?.label ?? null;

export const typeLabel = lookup(TYPE_OPTIONS);
export const intensityLabel = lookup(INTENSITY_OPTIONS);
export const positionLabel = lookup(POSITION_OPTIONS);

export function typeEmoji(value: string | null | undefined): string {
  return TYPE_OPTIONS.find((o) => o.value === value)?.emoji ?? '•';
}

/** A familiar milestone many parents count to. Shown as a goal ring, never as a pass/fail line. */
export const SESSION_GOAL = 10;

export const SAFETY_LINE =
  'If you notice a change in your baby’s movements, contact your doctor or maternity unit straight away. Don’t wait for the next appointment.';
