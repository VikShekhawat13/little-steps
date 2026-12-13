/**
 * One small idea a week while expecting: something practical, or a memory to keep. Never health advice
 * (no doctor reviews these), nothing about how the baby develops, and nothing about boy or girl.
 * It is an idea and not a task, so it can't be ticked off or missed.
 */
export type IdeaLink = 'letters' | 'names' | 'bag' | 'ready' | 'journal' | 'visit' | 'lists';
export type Idea = { text: string; go?: IdeaLink };

const FIRST_WEEK = 5;

const both = (text: string, go?: IdeaLink): readonly [Idea, Idea] => [{ text, go }, { text, go }];

/** [for the mom-to-be, for the dad-to-be], starting at week 5. The last pair stays until the birth. */
const IDEAS: readonly (readonly [Idea, Idea])[] = [
  [
    { text: 'Write down where you were when you found out.', go: 'letters' },
    { text: 'Write down what you said when you heard the news.', go: 'letters' },
  ],
  [{ text: 'Pick a nickname for your little one.' }, { text: 'Start a shared photo album, just for the two of you.' }],
  [
    { text: 'Note down one question for your next visit.', go: 'visit' },
    { text: 'Put the next visit in your own calendar, and keep that hour free.', go: 'visit' },
  ],
  [
    { text: 'Keep one small thing from this week: a ticket, a note, a photo.' },
    { text: 'Surprise your partner with their favourite film tonight.' },
  ],
  [{ text: 'Write two lines about how this week felt.', go: 'journal' }, { text: 'Take over one chore for the whole week.' }],
  [{ text: 'Think of two people you want to tell first.' }, { text: 'Plan together how you will tell your parents.' }],
  [{ text: 'Choose a box or drawer for baby memories.' }, { text: 'Find a box for baby memories, and put the first thing in it.' }],
  [
    { text: 'Write down one thing you want to remember.', go: 'letters' },
    { text: 'Ask your family for a story from when you were born.' },
  ],
  [{ text: 'Take a photo in the same spot every month.' }, { text: 'Be the photographer: one photo a month, same spot.' }],
  both('Suggest a first name you love.', 'names'),
  [{ text: 'Find a lullaby your family used to sing.' }, { text: 'Pick a song you want to sing to your baby.' }],
  [
    { text: 'Look up how long your leave is, and who needs to know.' },
    { text: 'Find out how much leave you can take, and how to ask for it.' },
  ],
  [{ text: 'Talk about one family tradition you want to keep.' }, { text: 'Think of one tradition you want to start.' }],
  both('Write your baby a first short letter.', 'letters'),
  [{ text: 'Choose a picture for baby’s corner.' }, { text: 'Measure the corner where baby will sleep.' }],
  [{ text: 'Halfway! Do something nice together to mark it.' }, { text: 'Halfway! Book a table, or cook something special.' }],
  [
    { text: 'Ask a friend which baby things they really used.', go: 'lists' },
    { text: 'Ask another dad which baby things they really used.', go: 'lists' },
  ],
  [{ text: 'Note what makes you laugh this week.', go: 'journal' }, { text: 'Read something aloud to the bump. The cricket score counts.' }],
  [
    { text: 'Choose one thing to borrow instead of buying.', go: 'lists' },
    { text: 'Compare prices for one big thing on the list.', go: 'lists' },
  ],
  both('Write down a wish for your baby.', 'letters'),
  both('Plan one day that is only for the two of you.'),
  [
    { text: 'Talk about who you would like near you at the birth.' },
    { text: 'Ask your partner what would help most on the day, and write it down.' },
  ],
  both('Save the hospital’s number, so it is one tap away.', 'ready'),
  [{ text: 'Choose the first outfit baby will wear home.' }, { text: 'Look at the road to the hospital, and find a second way.' }],
  [{ text: 'Ask someone to look after pets or plants on the day.' }, { text: 'Find out where to park at the hospital, also at night.' }],
  [
    { text: 'Start the hospital bag with just three things.', go: 'bag' },
    { text: 'Put the hospital bag somewhere you can both find it.', go: 'bag' },
  ],
  both('Write down who should get the first call.', 'ready'),
  [
    { text: 'Put a kind note to yourself in the hospital bag.', go: 'bag' },
    { text: 'Drive to the hospital once, at the time of day with most traffic.' },
  ],
  [{ text: 'Choose a few songs for the big day.' }, { text: 'Pack your own things too: charger, snacks, a clean shirt.', go: 'bag' }],
  [{ text: 'Take one more photo of home as it is now.' }, { text: 'Try folding the pram, and fitting the car seat.' }],
  both('Write a letter to open on baby’s first birthday.', 'letters'),
  both('Look through your list of names together once more.', 'names'),
  [
    { text: 'Keep your papers in one folder by the door.', go: 'bag' },
    { text: 'Keep the phone charged and the tank full from now on.', go: 'ready' },
  ],
  [{ text: 'Write two lines about the waiting.', go: 'journal' }, { text: 'Cook a big pot of something, enough for two days.' }],
  [{ text: 'Do one slow, lovely thing today, just because.' }, { text: 'Leave a small note where your partner will find it.' }],
  both('Write down what you are looking forward to most.', 'letters'),
];

/** The first text also suits a parent who chose no role: it never assumes who carries the baby. */
export function ideaFor(week: number, role: 'mom' | 'dad' | 'parent' | null): Idea {
  const i = Math.min(Math.max(week - FIRST_WEEK, 0), IDEAS.length - 1);
  return IDEAS[i][role === 'dad' ? 1 : 0];
}

export const allIdeas = () => IDEAS.flat();
