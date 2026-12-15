import { canSend, isFinal, MAX_BODY, tidyBody } from '../rules';

it('needs a few words and keeps at most 1000 characters', () => {
  expect(canSend('  ok ')).toBe(false);
  expect(canSend('Dark mode for night feeds')).toBe(true);
  expect(tidyBody('a'.repeat(1500))).toHaveLength(MAX_BODY);
  expect(tidyBody('one\n\n\n\n\ntwo')).toBe('one\n\ntwo');
});

it('tries again later after network trouble, but not after a broken rule', () => {
  expect(isFinal('TypeError: Network request failed')).toBe(false);
  expect(isFinal('new row violates check constraint "suggestions_body_check"')).toBe(true);
  expect(isFinal('That’s a lot of ideas for one day. Thank you!')).toBe(true);
});
