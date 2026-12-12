/**
 * The privacy notice shown at first launch and in More → Privacy.
 * Bump NOTICE_VERSION whenever the meaning changes; users are asked to agree again.
 * Keep in step with docs/PRIVACY.md.
 */
export const NOTICE_VERSION = '2026-12-12b';

/** What changed in this version, for people who agreed to an earlier one. */
export const noticeChanges =
  'New in this version: you can now also record nappy colour and texture, your baby’s weight, length and head size, notes such as temperature or crying, and firsts. The app makes weekly highlights from your entries, on your phone. You can also choose to share anonymous usage statistics; they stay off unless you turn them on.';

export const noticeSummary: { icon: 'phone-portrait' | 'lock-closed' | 'eye-off' | 'trash' | 'download'; title: string; body: string }[] = [
  {
    icon: 'phone-portrait',
    title: 'Stays on this phone',
    body: 'Everything you enter is saved on this phone. Your entries never leave it unless you turn on encrypted partner sync.',
  },
  {
    icon: 'lock-closed',
    title: 'Encrypted',
    body: 'Your data is stored encrypted. You can also lock the app with your fingerprint or PIN.',
  },
  {
    icon: 'eye-off',
    title: 'No ads, no selling',
    body: 'We never see what you enter. Anonymous usage statistics are sent only if you choose to share them.',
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
      'Only what you type in: a family nickname, your due date, kick counts and contractions, visits and the questions you want to ask, vaccine and test dates, checklists, and short notes. After the birth: your baby’s nickname and birth date, feeds, nappies (with colour and texture if you like), sleep and medicines, weight, length and head size, notes such as temperature, crying or skin, firsts, and your own mood journal. ' +
      'Some of this is health information about you and your baby. We never ask for your real name, phone number, location, photos, reports or test results, and there is nowhere to add them. An email address is asked for only if you turn on backup & partner sync, which has its own short notice.',
  },
  {
    heading: 'Why',
    body: 'Only to show it back to you, remind you of things you set, and (if you turn it on) keep your partner’s phone in sync. Weekly and monthly highlights are worked out on your phone, from your own entries. What you enter is never used for advertising, profiling or statistics.',
  },
  {
    heading: 'Where it is kept',
    body:
      'In an encrypted database on this phone. The encryption key is held by Android’s secure key store. Phone backups are turned off for this app so your data is not copied elsewhere. ' +
      'If you turn on backup & partner sync, an end-to-end encrypted copy is also kept by Supabase in Mumbai, India. The server only ever holds data it cannot read. Your mood journal is left out of sync: it stays on the phone you wrote it on.',
  },
  {
    heading: 'Optional usage statistics',
    body:
      'Off unless you turn them on. If you do, the app tells us simple things such as “the app was opened”, “Lists was opened” or “the theme was changed”, with the time, the app version and a random number made for this installation. ' +
      'It never includes your email, names, dates, notes, anything you entered, or whether you are expecting or have a baby, and nothing at all about baby logs, kicks, contractions, vaccines or the mood journal. ' +
      'They are handled for us by PostHog on servers in Frankfurt, Germany, and kept for up to one year. Like any internet connection, sending them shows PostHog your internet address; it is set not to be stored. ' +
      'You can turn them off at any time in More. That deletes the random number from your phone. Because what was already sent is not linked to you, we cannot pick it out afterwards.',
  },
  {
    heading: 'Your rights',
    body:
      'You can see, correct, export and delete all of your data at any time from inside the app. You can withdraw this consent at any time from More → Privacy; the app will then offer to delete everything.',
  },
  {
    heading: 'About your baby’s information',
    body: 'As the parent, you decide what to record about your child. It is never used for tracking, behavioural monitoring or advertising, and never part of usage statistics.',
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
