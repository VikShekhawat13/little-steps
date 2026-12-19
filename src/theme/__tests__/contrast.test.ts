import { groupColors, palettes, skyMorning, type ColorScheme, type Look } from '../tokens';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// WCAG AA for normal text. Classic predates this check and is left as it was.
describe.each<[Look | 'morning', ColorScheme]>([
  ['jungle', 'light'],
  ['jungle', 'dark'],
  ['crayon', 'light'],
  ['crayon', 'dark'],
  ['sky', 'light'],
  ['sky', 'dark'],
  ['morning', 'light'],
])('%s %s is readable', (look, scheme) => {
  const c = look === 'morning' ? skyMorning : palettes[look][scheme];
  const pairs: [string, string, string][] = [
    ['text on bg', c.text, c.bg],
    ['muted on bg', c.textMuted, c.bg],
    ['muted on surface', c.textMuted, c.surface],
    ['muted on surfaceAlt', c.textMuted, c.surfaceAlt],
    ['muted on primarySoft', c.textMuted, c.primarySoft],
    ['muted on accentSoft', c.textMuted, c.accentSoft],
    ['label on primary', c.textOnPrimary, c.primary],
    ['primary on surface', c.primary, c.surface],
    ['primary on bg', c.primary, c.bg],
    ['primary on primarySoft', c.primary, c.primarySoft],
    ['secondary on secondarySoft', c.secondary, c.secondarySoft],
    ['accent on accentSoft', c.accent, c.accentSoft],
    ['danger on dangerSoft', c.danger, c.dangerSoft],
    ['hero text', c.onHero, c.gradient[0]],
    ['hero text at the end', c.onHero, c.gradient[2]],
    ['hero button', c.heroInk, c.onHero],
    ...c.tiles.map(([bg, fg], i): [string, string, string] => [`tile ${i + 1}`, fg, bg]),
  ];
  it.each(pairs)('%s', (_name, fg, bg) => {
    expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe.each<[Look, ColorScheme]>((['classic', 'jungle', 'crayon', 'sky'] as const).flatMap((l): [Look, ColorScheme][] => [[l, 'light'], [l, 'dark']]))('baby groups on %s %s', (look, scheme) => {
  const c = palettes[look][scheme];
  it.each(Object.entries(groupColors[scheme]))('%s', (_group, g) => {
    expect(ratio(c.text, g.soft)).toBeGreaterThanOrEqual(4.5);
    // Shapes need 3:1 against what is around them.
    expect(ratio(g.strong, c.surfaceAlt)).toBeGreaterThanOrEqual(3);
    expect(ratio(g.strong, c.surface)).toBeGreaterThanOrEqual(3);
  });
});
