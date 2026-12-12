/**
 * Ready-made lists. Practical things to do or pack, written for either parent. No medical advice.
 * Copied into the family's own lists, where everything can be edited. Never change an item's position:
 * add new ones at the end, because the position is part of its id on both phones.
 */
export type ChecklistKind = 'birth_plan' | 'hospital_bag' | 'baby_essentials' | 'paperwork' | 'recovery' | 'custom';

export type ChecklistPack = {
  kind: Exclude<ChecklistKind, 'custom'>;
  title: string;
  about: string;
  icon: 'map' | 'bag-handle' | 'cart' | 'document-text' | 'heart';
  /** Shopping lists also track quantity, price and what has been bought. */
  shopping?: boolean;
  items: (string | [text: string, quantity: number])[];
};

export const checklistPacks: ChecklistPack[] = [
  {
    kind: 'birth_plan',
    title: 'Ready for the big day',
    about: 'Who, where and how, sorted in advance',
    icon: 'map',
    items: [
      'Choose the hospital and save its number on both phones',
      'Do a practice drive, and one at rush hour',
      'Pick a backup ride in case the car is away',
      'Decide who will be there for the birth',
      'Ask the hospital what to do if labour starts at night',
      'Ask the hospital about blood donors',
      'Talk through your birth wishes together',
      'Register at the hospital ahead of time',
      'Arrange someone for pets, plants or older children',
      'Fit the baby car seat and try it once',
      'Agree who gets the first phone call (and who waits)',
      'Cook and freeze a few meals',
    ],
  },
  {
    kind: 'hospital_bag',
    title: 'Hospital bag',
    about: 'For mum, baby and the one sleeping on the chair',
    icon: 'bag-handle',
    items: [
      'Hospital file and ID cards',
      'Insurance card and papers',
      'Cash and cards',
      'Phone chargers with a long cable',
      'Comfortable front-open nightwear',
      'Going-home clothes for mum',
      'Maternity pads',
      'Nursing bras and breast pads',
      'Slippers and warm socks',
      'Toiletries and lip balm',
      'Baby clothes, 3 or 4 sets',
      'Newborn nappies',
      'Soft swaddles or wraps',
      'Baby cap, mittens and booties',
      'Gentle baby wipes',
      'Baby blanket for the ride home',
      'Partner’s change of clothes',
      'Snacks and a water bottle',
      'Pillow from home',
      'Plastic bags for laundry',
    ],
  },
  {
    kind: 'baby_essentials',
    title: 'Baby essentials',
    about: 'What to buy, how many, and what it adds up to',
    icon: 'cart',
    shopping: true,
    items: [
      ['Onesies or jablas', 8],
      ['Sleepsuits', 4],
      ['Swaddles or muslin cloths', 6],
      ['Caps, mittens and booties sets', 3],
      ['Newborn nappies (pack)', 2],
      ['Cloth nappies or langots', 10],
      ['Baby wipes (pack)', 3],
      ['Changing mat', 1],
      ['Cot or bassinet', 1],
      ['Firm mattress with fitted sheets', 1],
      ['Baby car seat', 1],
      ['Pram or stroller', 1],
      ['Baby carrier', 1],
      ['Baby bathtub', 1],
      ['Hooded towels', 2],
      ['Baby wash', 1],
      ['Baby nail clippers', 1],
      ['Digital thermometer', 1],
      ['Nappy bag', 1],
      ['Burp cloths', 6],
      ['Feeding bottles (if you need them)', 2],
      ['Night light', 1],
    ],
  },
  {
    kind: 'paperwork',
    title: 'Paperwork',
    about: 'Leave, insurance and baby’s first documents',
    icon: 'document-text',
    items: [
      'Tell work and apply for maternity leave',
      'Apply for paternity or partner leave',
      'Check what your insurance covers for the birth',
      'Ask how to add baby to the insurance, and by when',
      'Get the birth details form from the hospital',
      'Register the birth within 21 days',
      'Collect the birth certificate',
      'Add baby’s name to the birth certificate',
      'Get baby’s vaccination card',
      'Apply for baby’s Aadhaar',
      'Apply for a passport, if you plan to travel',
      'Update nominees and family records',
    ],
  },
  {
    kind: 'recovery',
    title: 'Home after birth',
    about: 'Looking after the new parents too',
    icon: 'heart',
    items: [
      'Book mum’s check-up after birth',
      'Book baby’s first check-up',
      'Save the hospital’s out-of-hours number',
      'Write down questions for the next visit',
      'Set up a feeding corner: water, snacks, charger',
      'Plan who takes which part of the night',
      'Accept one offer of help this week',
      'Keep visitors short, or say not yet',
      'Each of you: one hour off, guilt-free',
      'Ask for feeding help early if you want it',
      'Take a photo with all of you in it',
      'Ask each other: how are you, really?',
    ],
  },
];
