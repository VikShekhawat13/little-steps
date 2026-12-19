/**
 * "Know more" for the ready-made lists (the shopping list has its own guides in essentials.ts).
 * Practical notes only, never medical advice: anything medical points to the hospital or doctor.
 * Keyed by the item's text in src/content/checklists.ts. Checked by content.test.ts.
 */
export const listNotes: Record<string, string> = {
  // Ready for the big day
  'Choose the hospital and save its number on both phones': 'Save the labour ward’s direct number too, not only the front desk. Ask which entrance to use at night.',
  'Do a practice drive, and one at rush hour': 'Note how long each one took, where you can park, and a second route in case of roadworks.',
  'Pick a backup ride in case the car is away': 'A neighbour, a relative close by, or a taxi number that answers at night. Ask them now, so it’s no surprise.',
  'Decide who will be there for the birth': 'Hospitals differ in how many people they allow, and when. Ask yours, then tell the family early.',
  'Ask the hospital what to do if labour starts at night': 'Ask which number to call, which door is open, and what to bring with you.',
  'Ask the hospital about blood donors': 'Some hospitals ask families to arrange donors in advance, others don’t. They will tell you what they need.',
  'Talk through your birth wishes together': 'Who should be in the room, what helps you stay calm, what matters most to you. Write it down and show it to your doctor: plans can change on the day.',
  'Register at the hospital ahead of time': 'Doing the forms early saves time at the door. Ask which ID, insurance papers and deposit they need.',
  'Arrange someone for pets, plants or older children': 'Plan for a few days, not one. Leave a key, food and a short note about routines.',
  'Fit the baby car seat and try it once': 'Read the manual for your car, and practise with a folded towel in place of baby. Never put it in front of an active airbag.',
  'Agree who gets the first phone call (and who waits)': 'One person can pass the news on, so you two don’t spend the first hours on the phone.',
  'Cook and freeze a few meals': 'Label each box with the name and date. Choose things you can eat with one hand.',

  // Hospital bag
  'Hospital file and ID cards': 'Keep everything in one folder at the top of the bag: the file, recent reports, and ID for both of you.',
  'Insurance card and papers': 'Add the policy number and the insurer’s helpline. Ask the hospital’s insurance desk which forms they need.',
  'Cash and cards': 'Small notes help with parking, tea and the pharmacy. Know your card limit before a large bill.',
  'Phone chargers with a long cable': 'Sockets are often far from the bed. An extension lead or power bank is handy for the one on the chair.',
  'Comfortable front-open nightwear': 'Front buttons make feeding and check-ups easier. Two or three sets, in dark colours if you like.',
  'Going-home clothes for mom': 'Loose and soft, about the size you wore in the middle of pregnancy.',
  'Maternity pads': 'Longer and softer than ordinary pads. Ask what the hospital provides before you buy many.',
  'Nursing bras and breast pads': 'Soft, without wires. Sizes change in the first days, so start with one or two.',
  'Slippers and warm socks': 'Slippers that don’t slip and are easy to step into. Hospital rooms can be cold.',
  'Toiletries and lip balm': 'Travel sizes are enough. Lips get dry in air-conditioned rooms.',
  'Baby clothes, 3 or 4 sets': 'Soft cotton that opens at the front, washed once. Take two sizes, as you can’t know baby’s size in advance.',
  'Newborn nappies': 'Ask if the hospital gives some. One small pack is usually plenty for the stay.',
  'Soft swaddles or wraps': 'Thin cotton or muslin. The nurse can show you how to wrap baby loosely.',
  'Baby cap, mittens and booties': 'For the trip home if it’s cold. Take the cap off again indoors.',
  'Gentle baby wipes': 'Fragrance-free. Cotton with lukewarm water works just as well.',
  'Baby blanket for the ride home': 'In a car seat, it goes over the straps, not under them.',
  'Partner’s change of clothes': 'Two sets, a toothbrush and something warm. Nights on a chair are long.',
  'Snacks and a water bottle': 'For both of you. Ask the staff what mom may eat and when.',
  'Pillow from home': 'A coloured pillowcase, so it doesn’t get mixed up with the hospital’s.',
  'Plastic bags for laundry': 'One for clothes to wash, one for anything wet.',

  // Paperwork
  'Tell work and apply for maternity leave': 'Ask HR what notice and which papers they need, and get the answer in writing.',
  'Apply for paternity or partner leave': 'Rules differ between employers. Ask how many days, and whether they can be split.',
  'Check what your insurance covers for the birth': 'Ask about the waiting period, the limit, room type, and whether baby is covered from the first day.',
  'Ask how to add baby to the insurance, and by when': 'Many insurers give only a short time after the birth. Note the date here as “Do it by”.',
  'Get the birth details form from the hospital': 'Check every spelling and date before you sign. Corrections later take longer.',
  'Register the birth within 21 days': 'In India, registering within 21 days is free and simplest. Many hospitals send the details for you: ask if yours does.',
  'Collect the birth certificate': 'Ask for a few copies, and keep a scan somewhere safe.',
  'Add baby’s name to the birth certificate': 'You can register first and add the name later. Ask your local registrar until when.',
  'Get baby’s vaccination card': 'Usually given before you go home. Bring it to every visit, and take a photo of it.',
  'Apply for baby’s Aadhaar': 'You can apply for a young child with the birth certificate and a parent’s Aadhaar. The official UIDAI site lists the centres.',
  'Apply for a passport, if you plan to travel': 'Baby needs their own. The Passport Seva site lists the papers and photo rules for minors.',
  'Update nominees and family records': 'Think of bank accounts, insurance, provident fund and the ration card.',

  // Home after birth
  'Book mom’s check-up after birth': 'Ask before you leave the hospital when they want to see you, and who to call before then.',
  'Book baby’s first check-up': 'The hospital tells you when. Bring the discharge papers and the vaccination card.',
  'Save the hospital’s out-of-hours number': 'Save it on both phones, under a name you would look for at 3 am.',
  'Write down questions for the next visit': 'Add them to the visit in Organise, so they’re there when you sit with the doctor.',
  'Set up a feeding corner: water, snacks, charger': 'A comfortable chair, a soft light, and everything within arm’s reach.',
  'Plan who takes which part of the night': 'Even one longer stretch of sleep each makes a difference. Change the plan when it stops working.',
  'Accept one offer of help this week': 'Keep a short list ready: a meal, the laundry, an hour with baby while you rest.',
  'Keep visitors short, or say not yet': 'One of you can be the one who says no. Asking people to wash their hands first is fine.',
  'Each of you: one hour off, guilt-free': 'A walk, a bath, a nap. Put it in the calendar so it really happens.',
  'Ask for feeding help early if you want it': 'Ask the hospital for a lactation consultant’s number, or ask your doctor. Asking early is easier than asking exhausted.',
  'Take a photo with all of you in it': 'Use the timer, or ask a visitor. The person behind the camera is often missing.',
  'Ask each other: how are you, really?': 'Then listen. If low feelings stay, talk to your doctor. Help numbers are under More.',
};

/** Items people usually count, so the list has a place for the number. No number is suggested. */
const COUNTED = new Set([
  'Comfortable front-open nightwear',
  'Maternity pads',
  'Nursing bras and breast pads',
  'Baby clothes, 3 or 4 sets',
  'Newborn nappies',
  'Soft swaddles or wraps',
  'Cook and freeze a few meals',
]);
export const isCounted = (text: string) => COUNTED.has(text);
