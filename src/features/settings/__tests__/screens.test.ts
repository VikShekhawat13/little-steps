import { SCREENS, styleOf } from '../screens';

it('shows the standard style unless the other one was chosen', () => {
  expect(styleOf({}, 'kicks')).toBe('standard');
  expect(styleOf(null, 'mood')).toBe('standard');
  expect(styleOf({ baby: 'other' }, 'baby')).toBe('other');
  expect(styleOf({ baby: 'other' }, 'kicks')).toBe('standard');
});

it('falls back to the standard style for a value from a newer version', () => {
  expect(styleOf({ kicks: 'sparkly' as never }, 'kicks')).toBe('standard');
});

it('names both styles of every screen', () => {
  expect(SCREENS.map((s) => s.key).sort()).toEqual(['baby', 'contractions', 'kicks', 'mood']);
  for (const s of SCREENS) expect(s.standard.name).not.toBe(s.other.name);
});
