/**
 * The privacy notice shown at first launch and in Profile → Privacy, and on the public website
 * (scripts/build-site.mjs reads this file, so it must not import anything).
 * Bump NOTICE_VERSION whenever the meaning changes; users are asked to agree again.
 * Keep in step with docs/PRIVACY.md.
 */
export const NOTICE_VERSION = '2026-12-19';

/** Public on purpose: shown in the app, on the website and in the store. */
export const CONTACT_EMAIL = 'littlesteps.guardians@gmail.com';
export const WEBSITE = 'https://vikshekhawat13.github.io/little-steps/';
export const PRIVACY_PAGE = `${WEBSITE}privacy/`;

/** What changed in this version, for people who agreed to an earlier one. */
export const noticeChanges =
  'New in this version: if you like, you can note things about yourself: your weight, activity, sleep and water, next to your mood. They stay on this phone, and nobody else sees them, unless you choose to share a kind with your partner. Then a copy syncs to your partner’s phone and the backup, encrypted. The family circle never sees them. And when baby arrives, you choose whether your family circle is told now or later. See “About you, the parent” below. \n\nAlso new: “Delete everything” by one parent now clearly ends the shared family for everyone: the cloud copy and the family circle go, and the other parent is told and decides about the copy on their own phone. A parent can also leave the family, or remove the other parent. And you can add a picture of yourself, which stays on your phone. See “Leaving, removing and deleting” below. \n\nAlso new if you skipped a version: the Family plan can be bought in Google Play. We never see your card; RevenueCat keeps track of the purchase for us with your account’s random id, never your email. See “Buying the Family plan” below. \n\nAlso new if you skipped a version: alerts from your partner and family circle. If you have an account and allow notifications, we keep your phone’s push address so news can reach you when the app is closed. The alert never says what was written. See “Alerts from your family” below. \n\nAlso new if you skipped a version: with the Family plan, parents can invite up to 6 relatives or friends to a family circle, to follow along read-only. They see only what the parents choose, and can send a ❤️ or a few kind words. A relative signs in with their email address too. See “Family circle” below for what is shared and kept. \n\nAlso new if you skipped a version: you can send us ideas and problems from More → Suggest an idea. We keep what you write, its type, the app version and the day for up to 12 months, linked to your account if you have one so it is deleted with it. Your email is shown to us only if you tick “You may email me”. And optional usage statistics now say which screens and features you use and for how long, so if you share them we are asking again. \n\nAlso new if you skipped a version: your account can have a plan. If you try the Family plan for 30 days, we keep the day you started. If we give you the plan as a gift, your email address is on a short list that only we can see. \n\nAlso new if you skipped a version: while you are expecting you can say whether you are the mom-to-be, the dad-to-be or a parent-to-be, suggest baby names and answer each other’s, write letters to your baby, and save names and phone numbers of people to call on the day. A letter you keep to yourself never leaves your phone. The rest syncs to your partner’s phone, encrypted, if you turned sync on. \n\nAnd: you can record how long feeds, pumping and sleep take, whether a sleep was a nap or the night, and things you do together, such as tummy time, crawling, story time, a bath or an activity you name yourself. Reminders for feeds and medicine, and kind notes to add details, are planned on your phone only, and never show what they are about on the lock screen. \n\nAnd: after the first 5 days the app asks you to create a free account with your email address. We keep the address, the day you signed up, and in which weeks and with which version you used the app. What you write is not part of the account. You can also record nappy colour and texture, your baby’s weight, length and head size, notes such as temperature or crying, and firsts. The app makes weekly highlights from your entries, on your phone. You can also choose to share anonymous usage statistics; they stay off unless you turn them on.';

export const noticeSummary: { icon: 'phone-portrait' | 'mail' | 'lock-closed' | 'eye-off' | 'trash' | 'download'; title: string; body: string }[] = [
  {
    icon: 'phone-portrait',
    title: 'Stays on this phone',
    body: 'Everything you enter is saved on this phone. Your entries never leave it unless you turn on the encrypted backup.',
  },
  {
    icon: 'lock-closed',
    title: 'Encrypted',
    body: 'Your data is stored encrypted. You can also lock the app with your fingerprint or PIN.',
  },
  {
    icon: 'mail',
    title: 'A free account after 5 days',
    body: 'Only your email address, to sign in. No password, no name, no advertising.',
  },
  {
    icon: 'eye-off',
    title: 'No ads, no selling',
    body: 'We never see what you enter. We know your email address and whether you still use the app, not what you use it for.',
  },
  {
    icon: 'download',
    title: 'Yours to take',
    body: 'Export a copy of everything at any time from Profile → Export my data.',
  },
  {
    icon: 'trash',
    title: 'Yours to delete',
    body: 'Delete everything, instantly and permanently, from Profile → Delete everything.',
  },
];

export const noticeFull = [
  {
    heading: 'What Little Steps stores',
    body:
      'Only what you type in: a family nickname, your due date, kick counts and contractions, visits and the questions you want to ask, vaccine and test dates, checklists, and short notes. Whether you are the mom, the dad or a parent, if you tell us; baby names you suggest, why you like them, and your answers; letters to your baby; and the names and phone numbers you add under Ready for the day. After the birth: your baby’s nickname and birth date, feeds and pumping, nappies (with colour and texture if you like), naps and night sleep, medicines, activities such as tummy time, crawling, story time, outdoors, bath, massage, nails or one you name yourself, with start and end times, weight, length and head size, notes such as temperature, crying or skin, firsts, and, if you like, your own mood journal, weight, activity, sleep and water. ' +
      'Some of this is health information about you and your baby. Please only add numbers of people who are fine with it. They are used for the call button and nothing else; the app never reads your phone’s contacts. If you like, a small picture of yourself for your profile: you pick it with your phone’s own picker, so the app never sees your other photos, and it is kept in the encrypted storage of this phone only. It is never uploaded, and your partner and family don’t see it. We never ask for your phone number, your location, reports or test results, and there is nowhere to add them. The only contact detail is the email address of your account.',
  },
  {
    heading: 'Your account',
    body:
      'You can use the app for 5 days without an account. After that it asks you to sign in with your email address. The contraction timer, help numbers, export and delete always work without one. ' +
      'We keep your email address, the day you signed up, the last sign-in, and for 13 months in which weeks you used the app and with which version. We use this to sign you in, to keep your backup and your family apart from others, and to count how many people use the app. For those counts we only look at totals. ' +
      'We also keep which plan your family has: the day you started the 30 days to try the Family plan, if you did, and, if we gave you the plan as a gift, your email address with a short note such as “cousin” and an end date. An address on that gift list that nobody signs up with is deleted after about three months. ' +
      'Because this is an app for pregnancy and babies, having an account already says something personal about you. So we never give the list to anyone, and never use it for advertising. ' +
      'Accounts are kept by Supabase in Mumbai, India, until you delete yours under Profile → Your account. An address that was typed in but never confirmed is deleted after about a month. The sign-in emails are sent through Google’s email service (Gmail), which sees your address but not what you write in the app.',
  },
  {
    heading: 'Why',
    body: 'Only to show it back to you, remind you of things you set (reminders are planned on your phone, without a server), and (if you turn it on) keep your partner’s phone in sync. Weekly and monthly highlights are worked out on your phone, from your own entries. What you write is never used for advertising, profiling or statistics.',
  },
  {
    heading: 'Where it is kept',
    body:
      'In an encrypted database on this phone. The encryption key is held by Android’s secure key store. Phone backups are turned off for this app so your data is not copied elsewhere. ' +
      'If you turn on backup & partner sync, an end-to-end encrypted copy is also kept by Supabase in Mumbai, India. The server only ever holds data it cannot read. Your mood journal, your own weight, activity, sleep and water, and letters you keep to yourself, are left out of sync: they stay on the phone you wrote them on, unless you share them as described next.',
  },
  {
    heading: 'About you, the parent',
    body:
      'You can note your mood, weight, activity, sleep and water. All of it is optional, and the app works the same without it. These entries are health information about you, and they are yours: they stay on this phone, are not in the backup, and your partner doesn’t see them. That also means they are lost if this phone is lost, unless you export a copy. ' +
      'Under “What I share” you can share each kind with your partner, one by one. Then a copy goes, end-to-end encrypted, to the backup and your partner’s phone: what you noted so far and what you add. Of your mood only the face you picked is shared, never your words. Switch it off any time, and the copy is removed from the backup and your partner’s phone the next time both phones sync. ' +
      'The family circle never sees any of it. The app shows your numbers back to you as you typed them. It sets no targets, gives no scores and says nothing about what they should be.',
  },
  {
    heading: 'Family circle',
    body:
      'With the Family plan, the parents can invite up to 6 relatives or friends, such as a grandparent, to follow along on their own phone. They can only look, and send love. ' +
      'Shared by default: the family nickname and the due date, or after the birth the baby’s nickname and birth date, so they see the week or the baby’s age. Nothing else is shared unless a parent turns it on: the day and kind of the next visit, how much of the hospital bag is packed, the next vaccine’s name and date, firsts, weight and length, and shared letters. Never shared: kicks, contractions, the baby’s day, notes, visit questions, baby names, the parents’ mood, weight, activity, sleep and water, and letters kept private. When baby arrives, the parents choose whether the circle is told now or later; until then relatives keep seeing the pregnancy. ' +
      'What is shared is end-to-end encrypted with a separate key that only the parents and the people they let in have. The server cannot read it. When a parent removes someone, a new key is made, so that person sees nothing new. When the plan ends, relatives keep what they had, and updates pause. ' +
      'For a relative, we keep their email address and account as described under “Your account”, which families they follow, and when they joined. Who they are, such as “Nani” and their first name if they give it, and the love and kind words they send, are encrypted so only the parents can read them; other relatives can’t. A relative’s phone also gets a key pair, kept in its secure storage. ' +
      'An invite link or QR code works once and only for a short time. A request from a link waits up to 7 days for a parent to answer. When a relative leaves, is removed or deletes their account, who they are and what they sent are deleted from our server; messages already on the parents’ phones stay there until the parents hide them.',
  },
  {
    heading: 'Buying the Family plan',
    body: 'If you buy the Family plan, you pay Google through Google Play, under Google’s own terms and privacy policy; we never see your card or bank details. RevenueCat (RevenueCat Inc., United States) keeps track of the purchase for us: your account’s random id (never your email), what was bought, the price, currency, country, and when it started, renews or ends. Our server asks RevenueCat whether a plan is active and keeps only the end date, which plan, and whether it renews, until it ends or you delete your account. Your family’s data never goes to Google or RevenueCat for this. Cancel any time in Google Play; nothing you saved goes away when a plan ends.',
  },
  {
    heading: 'Alerts from your family',
    body: 'If you have an account and allow notifications, your partner’s news and your family circle’s can reach your phone even when the app is closed: a new name idea, letter or visit from your partner, love from a relative, someone asking to join, or for a relative, that there is something new. For this we keep your phone’s push address (a random code from Expo, which the app’s push service hands to Google’s Firebase Cloud Messaging) with your account, and which of these you turned off. The server can’t read what your family writes, so the alert never says what it is about: only “Your partner added a name idea”, never the name. Expo and Google see the alert text and the push address, not your email or your data. We keep a note that an alert is waiting for up to 2 days. Turn them off in Profile → Notifications. The push address is deleted when you sign out or delete your account.',
  },
  {
    heading: 'Optional usage statistics',
    body:
      'Off unless you turn them on. If you do, the app tells us which screens you open and roughly for how long (in bands such as “under 10 seconds”), which features you use, such as “a kick count was started” or “a baby entry was saved”, how long a visit to the app lasts, and whether you are trying the app, signed in, or on the Family plan. Each comes with the time, the app version and a random number made for this installation. ' +
      'Screen names can show whether you are expecting or have a baby. They never include your email, account, names, dates, notes, counts, amounts or anything you typed or recorded, and never what or when you logged for your baby. ' +
      'They are handled for us by PostHog on servers in Frankfurt, Germany, and kept for up to one year. Like any internet connection, sending them shows PostHog your internet address; it is set not to be stored. ' +
      'You can turn them off at any time in your profile. That deletes the random number from your phone. Because what was already sent is not linked to you, we cannot pick it out afterwards.',
  },
  {
    heading: 'Ideas and problems you send us',
    body:
      'If you use More → Suggest an idea, we keep your message, its type, the app version and the day, on Supabase’s servers in Mumbai, India, for up to 12 months. It is linked to your account if you have one, so it is deleted with your account, and your email is shown to us only if you tick “You may email me”. Unlike your family’s data, we can read these messages, so please don’t include health details or names. A copy stays on your phone so you can see what you sent.',
  },
  {
    heading: 'How long we keep it',
    body:
      'What is on your phone stays until you delete it or remove the app. Your account and the encrypted copy stay on the server until you delete them. Then they are gone from the server at once, and from the server company’s own backup copies after about a week.',
  },
  {
    heading: 'Leaving, removing and deleting',
    body:
      'The two parents share one family and have the same say. If one of them chooses Delete everything, the shared copy on the server and the family circle are deleted for everyone, with that parent’s account and everything on their phone. The other parent’s phone is told, and they choose there: export a copy, keep it, or delete it. ' +
      'A parent can also leave: the family stays with the other parent and is cleared from the phone of the one who left. Or a parent can remove the other one, who then gets nothing new but keeps what was already on their phone. So that the phone can say what happened, the server keeps a short note (which account, which family, deleted or removed) for about three months, or until that person deletes their account.',
  },
  {
    heading: 'Your rights',
    body:
      'You can see, correct, export and delete all of your data at any time from inside the app. You can withdraw this consent at any time from Profile → Privacy & consent; the app then deletes everything. ' +
      'You can also ask us by email, name someone to act for you, and complain. If our answer doesn’t help, you can turn to the Data Protection Board of India, or to the data protection authority where you live.',
  },
  {
    heading: 'How to reach us',
    body: `Little Steps is made by an independent developer in India, named on the app’s Google Play page, who is responsible for your data. Write to ${CONTACT_EMAIL} with any question, request or complaint. We answer within 30 days. We then have your email and its contents in our mailbox at Google, and delete them when the matter is closed. Please don’t send health details.`,
  },
  {
    heading: 'Who it is for',
    body: 'For parents and parents-to-be, and the relatives and friends they invite, aged 18 or older. It is not meant for children to use.',
  },
  {
    heading: 'About your baby’s information',
    body: 'As the parent, you decide what to record about your child. It is never used for tracking, behavioural monitoring or advertising. Usage statistics, if you share them, can say that the baby screens were used, but never what you recorded about your baby.',
  },
  {
    heading: 'Not medical advice',
    body: 'Little Steps is a personal tracker. It is not a medical device and does not diagnose, treat, cure or prevent any medical condition, and it does not interpret what you enter. Always ask your doctor, midwife or another health professional for medical advice.',
  },
  {
    heading: 'Laws we follow',
    body: 'Designed to meet India’s Digital Personal Data Protection Act 2023 and the EU/UK GDPR, including the rules for health data and children’s data.',
  },
];
