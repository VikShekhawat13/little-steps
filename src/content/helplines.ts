/** National numbers in India. Checked against the sources named here on 2026-12-12. */
export const helplines: { number: string; name: string; about: string; source: string; urgent?: boolean }[] = [
  {
    number: '112',
    name: 'Emergency',
    about: 'One number for ambulance, police and fire.',
    source: 'Ministry of Home Affairs, Emergency Response Support System',
    urgent: true,
  },
  {
    number: '108',
    name: 'Ambulance',
    about: 'For medical emergencies. Runs in most states.',
    source: 'National Health Mission ambulance services',
    urgent: true,
  },
  {
    number: '102',
    name: 'Ambulance for mothers and babies',
    about: 'Free ride to and from a government hospital for pregnant women and newborns, in many states.',
    source: 'National Health Mission ambulance services',
  },
  {
    number: '14416',
    name: 'Tele MANAS: someone to talk to',
    about: 'Free mental health support, day and night, in many languages. For either parent.',
    source: 'Ministry of Health and Family Welfare',
  },
];
