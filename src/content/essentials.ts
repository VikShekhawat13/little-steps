/**
 * What to look for when buying each thing on the baby arrival list, with a few brands to compare.
 *
 * Rules (checked by content.test.ts):
 * - Never a single brand. At least three, in alphabetical order, or none at all.
 * - No brands for feeding items. India's Infant Milk Substitutes Act bars promoting feeding bottles,
 *   infant milk substitutes and infant foods.
 * - Nothing is sponsored, and nothing links to a shop.
 * - Brands are only listed if they were found on sale in India for that kind of product (Dec 2026).
 */
export const essentialsSections = [
  'Nappies & changing',
  'Bath & skin',
  'Clothes & wraps',
  'Sleep',
  'Feeding',
  'Out & about',
  'Health & home',
] as const;

export type EssentialsSection = (typeof essentialsSections)[number];

export type BuyingGuide = { section: EssentialsSection; tip: string; brands?: string[] };

export const buyingDisclaimer =
  'These are only suggestions to start from, not advice on what is right for your baby. Please do your own research, read the label, and ask your baby’s doctor before you decide.';

export const brandsDisclaimer = 'Listed A to Z, not ranked. No brand pays to be here, and there are many other good ones.';

export const feedingNote =
  'We don’t name brands here. Indian law restricts promoting feeding bottles and formula. Your doctor or a lactation consultant can help you choose.';

export const canSkip =
  'Many families skip baby powder (it can be breathed in, and isn’t advised as a routine), and pillows, cot bumpers and soft toys in the cot (not safe for sleep).';

export const essentialsSources =
  'Tips are based on the Indian Academy of Pediatrics skin care guidelines (2021), the American Academy of Pediatrics safe sleep advice, and the NHS list of what you’ll need. Checked December 2026.';

/** Keyed by the item's text in the ready-made list. */
export const buyingGuides: Record<string, BuyingGuide> = {
  'Newborn nappies / diapers (pack)': {
    section: 'Nappies & changing',
    tip: 'Go by baby’s weight, not age. Start with one or two small packs, because newborns outgrow the first size quickly.',
    brands: ['Huggies', 'MamyPoko', 'Pampers'],
  },
  'Cloth nappies or langots': {
    section: 'Nappies & changing',
    tip: 'Look for soft cotton next to the skin and a newborn size. Wash before first use and dry in the sun.',
    brands: ['Bumberry', 'Bumpadum', 'SuperBottoms'],
  },
  'Baby wipes (pack)': {
    section: 'Nappies & changing',
    tip: 'Choose fragrance-free and alcohol-free. At home, cotton and lukewarm water works just as well.',
    brands: ['Himalaya', 'Mother Sparsh', 'WaterWipes'],
  },
  'Cotton balls or soft cloths': {
    section: 'Nappies & changing',
    tip: 'For cleaning with lukewarm water. Plain cotton, nothing added.',
  },
  'Changing mat': {
    section: 'Nappies & changing',
    tip: 'Waterproof and easy to wipe. Use it on the floor or bed, and keep one hand on baby.',
  },
  'Diaper rash cream': {
    section: 'Nappies & changing',
    tip: 'Usually zinc oxide or petrolatum based. One small tube is enough to have at home. See the doctor if a rash doesn’t clear.',
    brands: ['Cetaphil Baby', 'Chicco', 'Himalaya', 'Sebamed Baby', 'The Moms Co.'],
  },
  'Baby bathtub': {
    section: 'Bath & skin',
    tip: 'A non-slip base and a newborn support or sling help. Never leave baby alone in it, not even for a second.',
    brands: ['LuvLap', 'R for Rabbit', 'Sunbaby'],
  },
  'Hooded towels': { section: 'Bath & skin', tip: 'Soft cotton that soaks up water quickly. Pat dry, don’t rub.' },
  Washcloths: { section: 'Bath & skin', tip: 'Very soft cotton or muslin. Keep a separate one for the nappy area.' },
  'Baby wash': {
    section: 'Bath & skin',
    tip: 'A mild, soap-free, fragrance-free liquid. A very small amount is enough. “Natural” or “herbal” on the label doesn’t mean gentler.',
    brands: ['Cetaphil Baby', 'Himalaya', 'Sebamed Baby'],
  },
  'Baby shampoo': {
    section: 'Bath & skin',
    tip: 'Mild, fragrance-free and made not to sting the eyes. Not needed until the cord has fallen off, then once or twice a week.',
    brands: ['Himalaya', 'Johnson’s Baby', 'Sebamed Baby'],
  },
  'Baby moisturiser': {
    section: 'Bath & skin',
    tip: 'Plain and free of perfume and dye. Most useful in winter or for dry skin. Ask the doctor first if eczema runs in the family.',
    brands: ['Aveeno Baby', 'Cetaphil Baby', 'Sebamed Baby'],
  },
  'Massage oil': {
    section: 'Bath & skin',
    tip: 'Coconut, sunflower or mineral oil are the usual choices. The Indian Academy of Pediatrics suggests avoiding mustard and olive oil, so read the ingredients of blends.',
    brands: ['Himalaya', 'Johnson’s Baby', 'Parachute Advansed'],
  },
  'Onesies or jablas': {
    section: 'Clothes & wraps',
    tip: 'Soft cotton with front or side openings. Buy a mix of newborn and 0 to 3 months, and wash before wearing.',
  },
  Sleepsuits: { section: 'Clothes & wraps', tip: 'Front zips or snaps make night changes easier. Check there are no loose buttons or threads.' },
  'Swaddles or muslin cloths': {
    section: 'Clothes & wraps',
    tip: 'Breathable muslin. Keep it loose around the hips, always on the back, and stop once baby tries to roll.',
  },
  'Caps, mittens and booties sets': { section: 'Clothes & wraps', tip: 'For going out in the cold. Take the cap off indoors so baby doesn’t get too hot.' },
  'Light cardigans or jackets': { section: 'Clothes & wraps', tip: 'For winter babies. Thin layers are easier to adjust than one thick one.' },
  'Cot or bassinet': {
    section: 'Sleep',
    tip: 'Steady, with a flat base and close bars. A cot next to your bed makes night feeds easier. Nothing in it except a fitted sheet.',
    brands: ['Babyhug', 'IKEA', 'LuvLap'],
  },
  'Firm mattress with fitted sheets': {
    section: 'Sleep',
    tip: 'Firm, flat and snug in the cot with no gaps. Press it: it should spring back, not keep the shape of your hand.',
    brands: ['Centuary', 'Mothercare', 'SleepyCat'],
  },
  'Waterproof bed protector': { section: 'Sleep', tip: 'Thin and fitted, under the sheet. Have a spare for night changes.' },
  'Mosquito net': {
    section: 'Sleep',
    tip: 'Fine mesh that closes all round, hung or standing well clear of baby. Ask the doctor before using any repellent.',
  },
  'Night light': { section: 'Sleep', tip: 'Dim and warm, just enough to see by during feeds.' },
  'Burp cloths': { section: 'Feeding', tip: 'Any soft, washable cotton. Old muslin cloths work well.' },
  Bibs: { section: 'Feeding', tip: 'Soft cotton with a snap or velcro. Take it off before sleep.' },
  'Nursing pillow': { section: 'Feeding', tip: 'Try one before buying if you can. An ordinary firm pillow may do. Never for baby to sleep on.' },
  'Feeding bottles (if you need them)': { section: 'Feeding', tip: 'Wait and see before buying. Not every baby needs one.' },
  'Bottle brush and steriliser (if using bottles)': { section: 'Feeding', tip: 'Only if you end up using bottles or a pump.' },
  'Breast pump (if you need one)': { section: 'Feeding', tip: 'Wait until after the birth. Many hospitals can advise on the type, and some places rent them.' },
  'Baby car seat': {
    section: 'Out & about',
    tip: 'Buy new if you can. Look for the ECE R44/04 or R129 (i-Size) mark and a seat that takes newborns, faces the rear and fits your car. Never in front of an active airbag.',
    brands: ['Chicco', 'Graco', 'Joie', 'LuvLap', 'R for Rabbit'],
  },
  'Pram or stroller': {
    section: 'Out & about',
    tip: 'For a newborn it must lie fully flat. Some sold “from birth” don’t, so check the seat itself, the brakes and the fold.',
    brands: ['Babyhug', 'Chicco', 'LuvLap', 'R for Rabbit'],
  },
  'Baby carrier': {
    section: 'Out & about',
    tip: 'Check the lowest weight and age, and that it supports the head and hips. Baby’s face should always be visible and clear. This one can wait.',
    brands: ['Babyhug', 'Chicco', 'Mee Mee'],
  },
  'Nappy bag': { section: 'Out & about', tip: 'Any roomy bag that wipes clean, with a pocket for wet clothes.' },
  'Digital thermometer': {
    section: 'Health & home',
    tip: 'A simple digital one with a soft tip. Ask the doctor how to use it for a newborn, and at what reading you should call.',
    brands: ['Beurer', 'Dr Trust', 'Omron'],
  },
  'Baby nail clippers': {
    section: 'Health & home',
    tip: 'Round-tipped baby scissors or a soft file are easiest at first. Try it while baby sleeps.',
    brands: ['LuvLap', 'Mee Mee', 'Pigeon'],
  },
  'Nasal aspirator': { section: 'Health & home', tip: 'Good to have for a blocked nose. Ask the doctor to show you how before using it.' },
  'Laundry detergent for baby clothes': {
    section: 'Health & home',
    tip: 'Mild and fragrance-free, and rinse well. Wash everything new before baby wears it.',
    brands: ['Chicco', 'Himalaya', 'Mamaearth', 'Mother Sparsh'],
  },
};
