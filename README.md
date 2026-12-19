# Little Steps

**A calm, private, offline-first companion for expecting and new parents.**
Count kicks, keep track of doctor visits, vaccines and tests, and work through checklists for the
big day and the weeks after. Everything stays encrypted on the phone.

> Status: **in active development** (all planned features built; preparing the Google Play test). Android first, iOS later.

---

## Screenshots

<p>
  <img src="docs/screenshots/01-welcome.jpg" width="200" alt="Welcome screen" />
  <img src="docs/screenshots/02-privacy.jpg" width="200" alt="Privacy consent" />
  <img src="docs/screenshots/03-family.jpg" width="200" alt="Due date setup" />
  <img src="docs/screenshots/04-extras.jpg" width="200" alt="Reminders and app lock" />
</p>
<p>
  <img src="docs/screenshots/07-today.jpg" width="200" alt="Today dashboard (dark)" />
  <img src="docs/screenshots/10-today-light.jpg" width="200" alt="Today dashboard (light)" />
  <img src="docs/screenshots/05-guided-tip.jpg" width="200" alt="Guided tip spotlighting the progress ring" />
  <img src="docs/screenshots/06-guided-tip-actions.jpg" width="200" alt="Guided tip on quick actions" />
</p>
<p>
  <img src="docs/screenshots/08-kicks-preview.jpg" width="200" alt="Kick counter preview" />
  <img src="docs/screenshots/09-more.jpg" width="200" alt="Settings and data controls" />
</p>

<sub>Screenshots use demo data, captured from the browser preview.</sub>

## Why it's different

- **Private by architecture, not by policy.** All data lives in an encrypted SQLite database
  on the device. No ads, no third-party SDKs that send data. Anonymous usage
  statistics are off unless a parent turns them on, and never contain entries.
- **A tracking partner, not a doctor.** The app records and reminds; it never interprets or
  diagnoses. That keeps it out of medical-device regulation and keeps parents in charge.
- **Works with no signal.** Hospitals and 3 a.m. feeds don't come with good Wi-Fi.
- **Designed for tired hands.** Big tap targets, haptic feedback, dark mode, and guided tips on every screen.

## Features

| Area | Status |
|---|---|
| Onboarding with plain-language privacy consent, due-date setup (direct or from last period) | ✅ |
| Today dashboard: pregnancy progress ring, weeks, trimester, days to go | ✅ |
| Guided first-run tips (spotlight coachmarks) and "?" help on demand | ✅ |
| Optional app lock (fingerprint / face / device PIN) | ✅ |
| Weekly reminders (local notifications, no server) | ✅ |
| Export all data (JSON) · Delete everything · Withdraw consent | ✅ |
| Light / dark / automatic themes | ✅ |
| Four looks to choose from: Classic, Little Jungle, Little Sky, Crayon Box (interactive scenes that grow with the weeks) | 🧪 0.3.0, in testing |
| Kick counter with movement type, strength, notes and weekly time-of-day heatmap | 🧪 0.2.0, in testing |
| Contraction timer, doctor visits with question lists and reminders | 🧪 0.3.0, in testing |
| Checklists: birth plan, hospital bag, baby essentials (with quantities and costs), paperwork, recovery, your own | 🧪 0.3.0, in testing |
| Baby arrival list with what to look for and brands to compare (never just one, nothing sponsored) | 🧪 0.4.0, next build |
| Vaccines & tests with suggested dates: pregnancy, and baby's National (UIP) and Recommended (IAP) lists | 🧪 0.3.0, in testing |
| Baby mode after birth, twins included: one-tap feed / nappy / sleep / medicine log and history | 🧪 0.3.0, in testing |
| Private mood journal (never synced) and helpline numbers | 🧪 0.3.0, in testing |
| New-parent home, nappy details, baby notes, growth, firsts, "For the doctor" summary, pausing the pregnancy view | 🧪 0.5.0, next build |
| Weekly and monthly highlights, trends and a look ahead, worked out on the phone and never judging | 🧪 0.6.0, next build |
| Add or correct any log later, including kick sessions with an approximate number | 🧪 0.7.0 |
| Opt-in anonymous usage statistics (PostHog EU, fixed event list, no SDK) | 🧪 0.7.0 |
| Free account after 5 days, by email link or code; owner numbers without personal data | 🧪 0.8.0, next build |
| Baby tab with timers (feeds, pumping, sleep, tummy time and more), naps, time awake, a coloured day strip and Undo | 🧪 0.9.0, next build |
| Reminders for feeds and medicine, and kind, rare notes to add details later | 🧪 0.9.0, next build |
| Expecting together: roles for mom-to-be and dad-to-be, a weekly idea, Ready for the day, letters to baby | 🧪 0.10.0, next build |
| Names together: one parent suggests, the other swipes, and you get one list you both love | 🧪 0.10.0, next build |
| Plans: a Family plan switch, free access given by the owner, and a 30-day trial. Limits are off until the store launch | 🧪 0.11.0, next build |
| Ready for the store: own icon, contact, error screen, public privacy and delete-account pages | 🧪 0.12.0, next build |
| Livelier screens: footprints for kicks, a breathing circle for contractions, tiles for baby's day, skies for mood. A second style for each in the Family plan | 🧪 0.13.0, next build |
| New app icon “Curled up”: a little one curled up inside the bump, on the phone, the store and the website | 🧪 0.13.1 |
| First start asks “new family or join my partner”; the second parent signs in and scans, with no trial and no family questions | 🧪 0.13.2 |
| Suggest an idea from More; richer opt-in usage statistics (screens, time, features, trial or signed up); gentle questions on Today about backup and statistics; the keyboard no longer covers text boxes; no blank screen after an update that changes the privacy notice | 🧪 0.14.0, next build |
| Each parent their own: the joining parent answers “About you” (name on this phone, who they are, reminders); a confirm before joining replaces data; smaller QR camera; and the 0.14.0 QA fixes | 🧪 0.15.0 |
| Family circle (Family plan): up to 6 relatives follow along read-only on their own phone, see only what the parents tick, and send a ❤️ or a blessing. Join by QR code, or from afar by link with a 4-digit check number. Separate end-to-end encrypted circle key | 🧪 0.15.0 |
| Notifications you can answer: add a question, a diary line or a note, log a feed, mark medicine given, from the notification itself; six groups in Profile → Notifications; at most three gentle ones a day. “Needs you” on Today. 30 days of Family for new accounts, no card | 🧪 0.16.0 |
| Alerts from your partner and family circle by push: a new name idea, letter or visit, love from a relative, a request to join, and news for relatives. Fixed text only: the server can't read what was written. Each group can be turned off | 🧪 0.17.0 |
| Buy the Family plan in Google Play (₹999 a year, ₹499 the first year at launch) through RevenueCat; one purchase covers the family and the server confirms it. A Free vs Family comparison opens from every limit, a Family card in More, Today now and then, and once when a trial ends | 🧪 0.18.0 |
| Leave a family, remove the other parent, and a clear “delete for the entire family” where the other parent decides about their own copy. Full-screen QR scanner. Kick sessions that end by themselves. My lists and ready-made lists you change before adding. A profile with your picture | 🧪 0.19.0 |
| End-to-end encrypted backup & partner sync (Supabase free tier, email link sign-in, QR pairing) | 🧪 0.2.0, in testing |
| Tabs that follow the journey (Pregnancy before the birth; Mom/Dad and Baby after it), a parent's own mood, weight, activity, sleep and water (private unless shared), trends for pregnancy, baby and parent, and "Journey so far" from the pregnancy to today | 🧪 0.19.0, next build |

## Tech stack

- **Expo SDK 58**, React Native, TypeScript (strict), **Expo Router**
- **expo-sqlite + SQLCipher** with a 256-bit key held in Android Keystore / iOS Keychain (`expo-secure-store`)
- Small typed repository layer, numbered migrations, and a reactive `useQuery` hook
- Sync-ready data model from day one: UUIDv7 IDs, soft deletes, a **hybrid logical clock**, and a change-log outbox
- Zustand for UI state, `react-native-svg` for charts, `expo-notifications`, `expo-local-authentication`, `expo-haptics`
- Jest unit tests, ESLint (React Compiler rules), EAS Build

## Architecture at a glance

```
Screens (Expo Router)
   │
Feature modules ── repositories ── write() helper ──► encrypted SQLite
                                        │
                                        └─► change log (outbox) ──► encrypt ──► Supabase (ciphertext only)
```

- Screens never touch the database directly; every write goes through one helper that stamps
  sync metadata, appends to the change log and notifies live queries.
- The sync server only ever sees **ciphertext**: XChaCha20-Poly1305 with a household
  key shared phone-to-phone by QR code, never through the server.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Privacy & compliance

Designed to meet **India's DPDP Act 2023 / DPDP Rules 2025** and the **EU/UK GDPR**, including
the rules for health data and children's data:

- explicit, versioned consent stored on the device
- data minimisation: nicknames only, notes capped at 280 characters, no attachments or results
- in-app rights: access/export, correction, erasure, consent withdrawal
- encryption at rest, phone backups disabled for the app, optional biometric lock
- optional end-to-end encrypted sync with data residency in India (separate consent)
- family circle: relatives see only what the parents choose, under a separate key; a new key when someone is removed

Data inventory, risk assessment and incident plan: [docs/PRIVACY.md](docs/PRIVACY.md)

## Project structure

```
src/
  app/            routes (onboarding, tabs, settings)
  components/     design system (ui/), looks (scenes and artwork), coachmarks, shared pieces
  db/             encrypted client, migrations, write helper, useQuery
  features/       one folder per feature: kicks, contractions, visits, lists, schedules, baby, journal…
  content/        ready-made lists and schedules, each with its source and version
  lib/            dates, ids (UUIDv7), haptics, notifications
  crypto/         family key, encryption, recovery and invite codes
  sync/           hybrid logical clock, Supabase client, sync engine
  theme/          colour palettes, type scale, spacing
docs/             architecture and privacy design records
```

## Running locally

```bash
npm install
npx expo start          # Expo Go works for UI; the database is NOT encrypted there
npm run typecheck
npm run lint
npm test
npm run site            # builds the privacy and delete-account pages into dist/site
```

Encrypted storage needs a real build (SQLCipher isn't in Expo Go):

```bash
npx eas-cli@latest build --platform android --profile preview   # installable APK
```

## License

Copyright © 2026. **All rights reserved.** The source is public for portfolio and reference
purposes only; see [LICENSE](LICENSE).

## Disclaimer

Little Steps is a personal tracking tool. It does not provide medical advice, diagnosis or
treatment. Always follow the guidance of a qualified doctor or midwife.
