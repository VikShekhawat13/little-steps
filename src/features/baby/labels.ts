import type { ChipOption } from '@/components/ui';

export type LogKind = 'feed' | 'nappy' | 'sleep' | 'medicine';
export type FeedMethod = 'breast_left' | 'breast_right' | 'bottle' | 'pump' | 'solids';
export type NappyMethod = 'wet' | 'dirty' | 'both';

export const FEED_OPTIONS: readonly ChipOption<FeedMethod>[] = [
  { value: 'breast_left', label: 'Left' },
  { value: 'breast_right', label: 'Right' },
  { value: 'bottle', label: 'Bottle' },
  { value: 'pump', label: 'Pumped' },
  { value: 'solids', label: 'Solids' },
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
};

const FEED_LABEL: Record<FeedMethod, string> = {
  breast_left: 'Left breast',
  breast_right: 'Right breast',
  bottle: 'Bottle',
  pump: 'Pumped milk',
  solids: 'Solids',
};

export const methodLabel = (m: string | null) =>
  m ? (FEED_LABEL[m as FeedMethod] ?? NAPPY_OPTIONS.find((o) => o.value === m)?.label ?? null) : null;
