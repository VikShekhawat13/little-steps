/**
 * Four screens come in two styles. The standard style is for everyone; the other one is part of the Family plan.
 * Both keep exactly the same entries: only the look and the motion differ.
 */
export type ScreenKey = 'kicks' | 'contractions' | 'baby' | 'mood';
export type ScreenStyle = 'standard' | 'other';
export type ScreenStyles = Partial<Record<ScreenKey, ScreenStyle>>;

type Choice = { name: string; about: string };

export const SCREENS: { key: ScreenKey; title: string; standard: Choice; other: Choice }[] = [
  {
    key: 'kicks',
    title: 'Kick counter',
    standard: { name: 'Little steps', about: 'Each movement leaves a footprint on a path to a star' },
    other: { name: 'Still water', about: 'A calm circle, with soft rings on every tap' },
  },
  {
    key: 'contractions',
    title: 'Contraction timer',
    standard: { name: 'Breathe with it', about: 'A circle to breathe with while you time' },
    other: { name: 'See the rhythm', about: 'Bars as long as each one, and a big button below' },
  },
  {
    key: 'baby',
    title: 'Baby’s day',
    standard: { name: 'Living tiles', about: 'Big tiles for sleep, feeds and nappies' },
    other: { name: 'The day as a clock', about: 'The whole day on one ring' },
  },
  {
    key: 'mood',
    title: 'Mood journal',
    standard: { name: 'Inner weather', about: 'From sun to storm' },
    other: { name: 'A soft shape', about: 'One slider and a shape that changes' },
  },
];

/** The saved style. A value from a newer version of the app falls back to the standard style. */
export const styleOf = (saved: ScreenStyles | null | undefined, key: ScreenKey): ScreenStyle => (saved?.[key] === 'other' ? 'other' : 'standard');
