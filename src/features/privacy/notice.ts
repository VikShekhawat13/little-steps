/**
 * The privacy notice shown at first launch and in More → Privacy.
 * Bump NOTICE_VERSION whenever the meaning changes; users are asked to agree again.
 * Keep in step with docs/PRIVACY.md.
 */
export const NOTICE_VERSION = '2026-12-12';

/** What changed in this version, for people who agreed to an earlier one. */
export const noticeChanges =
  'New in this version: you can now also record contractions, visits, vaccine and test dates, checklists, your baby’s name and birth date, feeds, nappies, sleep, medicines, and how you feel. As before, only what you choose to enter is stored.';

export const noticeSummary: { icon: 'phone-portrait' | 'lock-closed' | 'eye-off' | 'trash' | 'download'; title: string; body: string }[] = [
  {
    icon: 'phone-portrait',
    title: 'Stays on this phone',
    body: 'Everything you enter is saved on this phone. Nothing leaves it unless you turn on encrypted partner sync.',
  },
  {
    icon: 'lock-closed',
    title: 'Encrypted',
    body: 'Your data is stored encrypted. You can also lock the app with your fingerprint or PIN.',
  },
  {
    icon: 'eye-off',
    title: 'No tracking, no ads',
    body: 'No analytics, no advertising and no third parties. We never see your data.',
  },
  {
    icon: 'download',
    title: 'Yours to take',
    body: 'Export a copy of everything at any time from More → Export my data.',
  },
  {
    icon: 'trash',
    title: 'Yours to delete',
    body: 'Delete everything, instantly and permanently, from More → Delete everything.',
  },
];

export const noticeFull = [
  {
    heading: 'What Little Steps stores',
    body:
      'Only what you type in: a family nickname, your due date, kick counts and contractions, visits and the questions you want to ask, vaccine and test dates, checklists, and short notes. After the birth: your baby’s nickname and birth date, feeds, nappies, sleep and medicines, and your own mood journal. ' +
      'Some of this is health information about you and your baby. We never ask for your real name, phone number, location, photos, reports or test results, and there is nowhere to add them. An email address is asked for only if you turn on backup & partner sync, which has its own short notice.',
  },
  {
    heading: 'Why',
    body: 'Only to show it back to you, remind you of things you set, and (if you turn it on) keep your partner’s phone in sync. Never for advertising, profiling or analytics.',
  },
  {
    heading: 'Where it is kept',
    body:
      'In an encrypted database on this phone. The encryption key is held by Android’s secure key store. Phone backups are turned off for this app so your data is not copied elsewhere. ' +
      'If you turn on backup & partner sync, an end-to-end encrypted copy is also kept by Supabase in Mumbai, India. The server only ever holds data it cannot read. Your mood journal is left out of sync: it stays on the phone you wrote it on.',
  },
  {
    heading: 'Your rights',
    body:
      'You can see, correct, export and delete all of your data at any time from inside the app. You can withdraw this consent at any time from More → Privacy; the app will then offer to delete everything.',
  },
  {
    heading: 'About your baby’s information',
    body: 'As the parent, you decide what to record about your child. It is never used for tracking, behavioural monitoring or advertising.',
  },
  {
    heading: 'Not medical advice',
    body: 'Little Steps is a personal tracker. It does not diagnose, interpret or advise. Always follow the guidance of your doctor or midwife.',
  },
  {
    heading: 'Laws we follow',
    body: 'Designed to meet India’s Digital Personal Data Protection Act 2023 and the EU/UK GDPR, including the rules for health data and children’s data.',
  },
];
