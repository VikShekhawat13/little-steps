import type { DrawingId } from './art';

/**
 * Little notes for the two people using the app. Rules: for adults, about the parents rather than the baby's
 * health, no advice, nothing that assumes who does what, and no jokes at either parent's expense.
 */
export const jungleLines = [
  'Two grown-ups, one tiny boss on the way.',
  'Assembling a cot counts as cardio. And couples therapy.',
  'You’re already someone’s favourite people.',
  'Tonight’s plan: snacks, sofa, zero opinions from relatives.',
  'Elephants wait 22 months for this. Just putting that out there.',
  'Name shortlist getting longer? Normal herd behaviour.',
  'Go on a date while you can both finish a sentence.',
  'Nobody in this jungle knows what they’re doing. It works out.',
  'One of you should do a silly dance right now. You know who.',
  'Remember today. You’ll tell this story one day.',
  'You two make a good herd.',
  'Take a photo together this week. Both of you in it.',
];

export const skyLines = [
  'Two people, one very small moonbeam on the way.',
  'The moon has the night shift too. You’re in good company.',
  'Make a wish. Snacks count as a wish.',
  'Somewhere up there is the star for your very first “we did it”.',
  'Stay up late and talk about nothing. It’s a fine plan.',
  'Even the moon only shows up fully now and then.',
  'You’re somebody’s whole sky.',
  'Pick a star each. Yours is the slightly sleepy one.',
  'Good things grow quietly, a little every night.',
  'Whoever laughs first makes the tea.',
];

/** Sketchbook drawings are little scenes from the parents' life, each with its own lines. */
export const crayonLines: Record<DrawingId, string[]> = {
  sun: ['Good days ahead. Early mornings too.', 'You’ll both know exactly what sunrise looks like soon.'],
  mug: ['Finish it while it’s hot. Cherish this skill.', 'Coffee: a love story in several reheats.'],
  house: ['Same house, about to get a lot more socks.', 'Soon the smallest person here gets the most space.'],
  tree: ['Family tree: new branch in progress.', 'Some trees grow slower than laundry piles. Most do.'],
  books: ['Page 1 of 400. Page 2 tomorrow, maybe.', 'Ask each other: what was your favourite bedtime story?'],
  car: ['Everyone drives like a saint on that first trip home.', 'Your playlist now. Nursery rhymes later.'],
  pram: ['Folding it one-handed is the final exam.', 'It has better suspension than the car.'],
  balloon: ['Nearly party time. Guest of honour keeps their own schedule.', 'You made it this far, together.'],
};

/** A different line each day, the same one all day. */
export function lineOfTheDay(lines: readonly string[], isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000) % lines.length;
}
