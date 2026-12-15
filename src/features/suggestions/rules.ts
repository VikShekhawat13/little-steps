/** Suggestions: what can be sent. Pure, so it can be tested without the app. */
export type SuggestionKind = 'idea' | 'problem' | 'love';
export const MAX_BODY = 1000;
export const MIN_BODY = 3;

export const KINDS: { value: SuggestionKind; label: string; placeholder: string }[] = [
  { value: 'idea', label: 'An idea', placeholder: 'What would make Little Steps more useful for you?' },
  { value: 'problem', label: 'Not working', placeholder: 'What happened, and on which screen?' },
  { value: 'love', label: 'I love…', placeholder: 'What do you like? We’ll keep doing more of it.' },
];

export const tidyBody = (s: string) => s.trim().replace(/\n{3,}/g, '\n\n').slice(0, MAX_BODY);
export const canSend = (s: string) => tidyBody(s).length >= MIN_BODY;

/** A server answer that will never change by trying again (a rule was broken). Anything else waits for later. */
export const isFinal = (message: string) => /violates check constraint|too many|a lot of ideas|invalid input/i.test(message);
