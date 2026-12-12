/**
 * Ready-made vaccine and test lists for India. Checked line by line against the sources named below
 * on 2026-12-12. To update: change the items, the source and the version together. Never change a `ref`.
 *
 * `after` is the earliest age or week as an ISO period: from birth for a child, from the first day of the
 * last period for a pregnancy. `when` is the wording shown to parents. No doses or advice: dates to ask about.
 */
export type ScheduleCategory = 'national_uip' | 'recommended_iap' | 'recommended_fogsi' | 'test' | 'custom';
export type ScheduleKind = 'vaccine' | 'test';

export type PackItem = { ref: string; name: string; when: string; after: string | null; hint?: string };
export type SchedulePack = {
  id: 'preg-vaccines' | 'preg-tests' | 'child-uip' | 'child-iap';
  title: string;
  about: string;
  subject: 'pregnancy' | 'child';
  kind: ScheduleKind;
  source: string;
  version: string;
  items: (PackItem & { category: ScheduleCategory })[];
};

const as = (category: ScheduleCategory, items: PackItem[]) => items.map((i) => ({ ...i, category }));

const group = (when: string, after: string, items: [ref: string, name: string, hint?: string][]): PackItem[] =>
  items.map(([ref, name, hint]) => ({ ref, name, when, after, hint }));

export const schedulePacks: SchedulePack[] = [
  {
    id: 'preg-vaccines',
    title: 'Pregnancy vaccines',
    about: 'Td from the national programme, plus two that obstetricians in India recommend',
    subject: 'pregnancy',
    kind: 'vaccine',
    source: 'National Immunisation Schedule (Govt of India, March 2026); FOGSI vaccination in pregnancy (2026)',
    version: '2026.12',
    items: [
      ...as('national_uip', [
        { ref: 'td1', name: 'Td, first dose', when: 'Early in pregnancy', after: 'P12W', hint: 'Tetanus and diphtheria' },
        {
          ref: 'td2',
          name: 'Td, second dose or booster',
          when: 'At least 4 weeks after the first',
          after: 'P16W',
          hint: 'One booster can be enough if you had Td in the last 3 years. Ask your doctor.',
        },
      ]),
      ...as('recommended_fogsi', [
        { ref: 'flu', name: 'Influenza (flu) injection', when: 'Ask your doctor when', after: null },
        {
          ref: 'tdap',
          name: 'Tdap',
          when: '27 to 36 weeks',
          after: 'P27W',
          hint: 'Tetanus, diphtheria and whooping cough. Some doctors give it in place of the second Td.',
        },
      ]),
    ],
  },
  {
    id: 'preg-tests',
    title: 'Pregnancy tests and scans',
    about: 'The usual ones. Your doctor may add or skip some',
    subject: 'pregnancy',
    kind: 'test',
    source: 'ICMR Standard Treatment Workflow, antenatal care (December 2025)',
    version: '2026.12',
    items: as('test', [
      { ref: 'first-blood', name: 'First blood tests', when: 'First visit', after: 'P6W', hint: 'Haemoglobin, blood group and others your doctor orders' },
      { ref: 'first-urine', name: 'First urine test', when: 'First visit', after: 'P6W' },
      { ref: 'first-screen', name: 'First-trimester scan and double marker', when: '11 to 13 weeks', after: 'P11W', hint: 'Optional. Ask your doctor.' },
      { ref: 'anomaly', name: 'Detailed scan (level 2)', when: '18 to 20 weeks', after: 'P18W' },
      { ref: 'second-blood', name: 'Haemoglobin and urine', when: 'Second trimester', after: 'P20W' },
      { ref: 'sugar', name: 'Pregnancy sugar test (DIPSI)', when: 'After 24 weeks', after: 'P24W' },
      { ref: 'third-blood', name: 'Haemoglobin and urine', when: '28 to 34 weeks', after: 'P28W' },
      { ref: 'growth', name: 'Growth scan', when: '28 to 34 weeks', after: 'P28W', hint: 'Optional. Ask your doctor.' },
      { ref: 'last-blood', name: 'Haemoglobin and urine', when: '36 to 40 weeks', after: 'P36W' },
    ]),
  },
  {
    id: 'child-uip',
    title: 'National (UIP)',
    about: 'The government schedule. Free at government centres',
    subject: 'child',
    kind: 'vaccine',
    source: 'National Immunisation Schedule (Govt of India, March 2026); MoHFW notice on the third fIPV dose (January 2023)',
    version: '2026.12',
    items: as('national_uip', [
      ...group('At birth', 'P0D', [
        ['bcg', 'BCG', 'Tuberculosis'],
        ['opv0', 'OPV, birth dose', 'Polio drops'],
        ['hepb0', 'Hepatitis B, birth dose'],
      ]),
      ...group('6 weeks', 'P6W', [
        ['opv1', 'OPV 1'],
        ['penta1', 'Pentavalent 1', 'Diphtheria, whooping cough, tetanus, hepatitis B and Hib'],
        ['rvv1', 'Rotavirus 1'],
        ['fipv1', 'fIPV 1', 'Polio injection'],
        ['pcv1', 'PCV 1', 'Pneumococcal'],
      ]),
      ...group('10 weeks', 'P10W', [
        ['opv2', 'OPV 2'],
        ['penta2', 'Pentavalent 2'],
        ['rvv2', 'Rotavirus 2'],
      ]),
      ...group('14 weeks', 'P14W', [
        ['opv3', 'OPV 3'],
        ['penta3', 'Pentavalent 3'],
        ['fipv2', 'fIPV 2'],
        ['rvv3', 'Rotavirus 3'],
        ['pcv2', 'PCV 2'],
      ]),
      ...group('9 to 12 months', 'P9M', [
        ['mr1', 'MR 1', 'Measles and rubella'],
        ['fipv3', 'fIPV 3'],
        ['pcvb', 'PCV booster'],
        ['je1', 'JE 1', 'Japanese encephalitis. Only in some districts.'],
      ]),
      ...group('16 to 24 months', 'P16M', [
        ['mr2', 'MR 2'],
        ['dptb1', 'DPT booster 1'],
        ['opvb', 'OPV booster'],
        ['je2', 'JE 2', 'Only in some districts.'],
      ]),
      ...group('5 to 6 years', 'P5Y', [['dptb2', 'DPT booster 2']]),
      ...group('10 years', 'P10Y', [['td10', 'Td']]),
      ...group('14 years', 'P14Y', [['hpv', 'HPV', 'For girls']]),
      ...group('16 years', 'P16Y', [['td16', 'Td']]),
    ]),
  },
  {
    id: 'child-iap',
    title: 'Recommended (IAP)',
    about: 'The schedule of India’s paediatricians. Usual at private clinics',
    subject: 'child',
    kind: 'vaccine',
    source: 'Indian Academy of Pediatrics, ACVIP schedule 2025 (Indian Pediatrics 2026;63:311–324)',
    version: '2026.12',
    items: as('recommended_iap', [
      ...group('At birth', 'P0D', [
        ['bcg', 'BCG', 'Tuberculosis'],
        ['opv0', 'OPV', 'Polio drops'],
        ['hepb1', 'Hepatitis B 1'],
      ]),
      ...group('6 weeks', 'P6W', [
        ['dtp1', 'DTP 1', 'Diphtheria, tetanus and whooping cough'],
        ['ipv1', 'IPV 1', 'Polio injection'],
        ['hib1', 'Hib 1'],
        ['hepb2', 'Hepatitis B 2'],
        ['rv1', 'Rotavirus 1'],
        ['pcv1', 'PCV 1', 'Pneumococcal'],
      ]),
      ...group('10 weeks', 'P10W', [
        ['dtp2', 'DTP 2'],
        ['ipv2', 'IPV 2'],
        ['hib2', 'Hib 2'],
        ['hepb3', 'Hepatitis B 3'],
        ['rv2', 'Rotavirus 2'],
        ['pcv2', 'PCV 2'],
      ]),
      ...group('14 weeks', 'P14W', [
        ['dtp3', 'DTP 3'],
        ['ipv3', 'IPV 3'],
        ['hib3', 'Hib 3'],
        ['hepb4', 'Hepatitis B 4', 'Comes with some combination vaccines'],
        ['rv3', 'Rotavirus 3', 'Not needed with every brand'],
        ['pcv3', 'PCV 3'],
      ]),
      ...group('6 months', 'P6M', [['flu1', 'Influenza 1']]),
      ...group('6 to 9 months', 'P6M', [['tcv', 'Typhoid conjugate']]),
      ...group('7 months', 'P7M', [['flu2', 'Influenza 2']]),
      ...group('9 months', 'P9M', [['mmr1', 'MMR 1', 'Measles, mumps and rubella']]),
      ...group('12 months', 'P12M', [['hepa1', 'Hepatitis A 1']]),
      ...group('15 months', 'P15M', [
        ['mmr2', 'MMR 2'],
        ['var1', 'Varicella 1', 'Chickenpox'],
        ['pcvb', 'PCV booster'],
      ]),
      ...group('16 to 18 months', 'P16M', [
        ['dtpb1', 'DTP booster 1'],
        ['hibb1', 'Hib booster'],
        ['ipvb1', 'IPV booster 1'],
      ]),
      ...group('18 to 19 months', 'P18M', [
        ['hepa2', 'Hepatitis A 2', 'Not needed with the single-dose kind'],
        ['var2', 'Varicella 2'],
      ]),
      ...group('Every year until 5', 'P19M', [['flu-yearly', 'Influenza, yearly']]),
      ...group('4 to 6 years', 'P4Y', [
        ['dtpb2', 'DTP booster 2'],
        ['ipvb2', 'IPV booster 2'],
        ['mmr3', 'MMR 3'],
      ]),
      ...group('9 to 14 years', 'P9Y', [['hpv', 'HPV']]),
      ...group('10 years', 'P10Y', [['tdap', 'Tdap']]),
      ...group('16 to 18 years', 'P16Y', [['td', 'Td or Tdap']]),
    ]),
  },
];

const hints = new Map<string, string | null>(schedulePacks.flatMap((p) => p.items.map((i) => [`${p.id}:${i.ref}`, i.hint ?? null] as const)));
/** The explanation for a ready-made item. Read from the pack, so it is never stored with the family's data. */
export const hintFor = (templateRef: string | null) => (templateRef ? (hints.get(templateRef) ?? null) : null);

export const CATEGORY_LABEL: Record<ScheduleCategory, string> = {
  national_uip: 'National (UIP)',
  recommended_iap: 'Recommended (IAP)',
  recommended_fogsi: 'Recommended (FOGSI)',
  test: 'Test or scan',
  custom: 'Added by you',
};
