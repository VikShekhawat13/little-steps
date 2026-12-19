# Little Steps — Architecture

Status: **agreed design, v1 (personal use)** · Last updated: 2026-12-11

Little Steps is an offline-first tracking partner for expecting and new parents. It records
what the parents type in: checklists, dates, counts and short notes. It never interprets data,
gives medical advice or stores medical documents.

Privacy and compliance design: see [PRIVACY.md](PRIVACY.md).

---

## 1. Goals and constraints

| Constraint | Decision |
|---|---|
| Users (now) | One family (two parents) on **Android**, installed directly as an APK (no Play Store yet) |
| Build order | Before-birth features first, after-birth features next, sync last |
| Offline | Fully functional offline. The phone's database is always the real copy |
| Sync | Later milestone, via **Supabase free tier**, end-to-end encrypted |
| Cost | No recurring cost (no paid services, no Apple account needed for now) |
| Medical scope | **No reports, scans, lab results or attachments.** User-typed data only. Notes ≤ 280 chars |
| Interpretation | None. Charts and summaries are descriptive ("most movements 9–11 pm"), never "normal/low" |
| AI | None |
| Commercial | Out of scope for now, but extension points are kept (see §9) |
| Compliance | Built to GDPR and DPDPA standards from day one, even during personal use |

Removed from scope by decision: report vault, mom/dad task assignment, in-app purchases,
store listings, personalised ads.

---

## 2. Technology stack

Expo SDK **58** (see `package.json`). Every Expo API is checked against the SDK 58 docs before
use (see `AGENTS.md`). Packages are added with `npx expo install`.

| Layer | Choice |
|---|---|
| Framework | Expo SDK 58, React Native, TypeScript (strict) |
| Navigation | Expo Router; routes only in `src/app/` |
| Local database | `expo-sqlite` with SQLCipher encryption (`useSQLCipher` plugin option) |
| Database access & migrations | Thin typed repository layer over `expo-sqlite` (`src/db`), numbered SQL migrations via `PRAGMA user_version`, `useQuery` hook that re-runs on table changes. (Drizzle was considered; dropped to avoid extra build tooling.) |
| Keys & secrets | `expo-secure-store` (Android Keystore) |
| Screen state | Zustand (UI state only; the database holds the real data) |
| Reminders | `expo-notifications`, scheduled on the phone (works offline) |
| App lock (optional) | `expo-local-authentication` |
| Kick counter feel | `expo-haptics`, `expo-keep-awake` |
| Charts | `react-native-svg` (custom heatmap and bars, no chart library) |
| Encryption for sync | `@noble/ciphers` (XChaCha20-Poly1305), random bytes from `expo-crypto` |
| Sync backend (0.2.0, optional) | Supabase free tier, Mumbai region, email sign-in link, row-level security |
| Text / languages | i18next with translation keys from day one; English only for now |
| Tests | Jest + React Native Testing Library; Maestro for end-to-end flows |
| Builds | EAS Build `preview` profile → APK; local Gradle build as a free fallback |

Replaced from the scaffold: `@react-native-async-storage/async-storage` (not encrypted).

Config changes to `app.json`: `userInterfaceStyle: "automatic"`, `android.allowBackup: false`.

---

## 3. High-level design

```
 Parent A phone                                   Parent B phone
┌────────────────────────────┐                   ┌────────────────────────────┐
│ Screens (Expo Router)      │                   │ same app                   │
│ Feature modules            │                   │                            │
│ Repository layer ──────────┼─ writes data +    │                            │
│   │                        │  change-log row   │                            │
│ Encrypted SQLite           │                   │                            │
│ Change log (outbox)        │                   │                            │
│ Sync engine (M2) ──────────┼─► encrypt ─┐      │                            │
└────────────────────────────┘            │      └────────────────────────────┘
                                          ▼                  ▲
                         Supabase (free tier, Mumbai)        │
                         stores ciphertext only ─────────────┘
```

Rules:

1. Screens never touch the database directly. They call a feature's repository.
2. Every repository write goes through one shared `write()` helper that also appends to the
   change log, sets sync columns and reschedules affected reminders. No feature writes sync code.
3. The sync engine only reads the change log and applies incoming changes. It knows nothing about
   features.

---

## 4. Folder structure

```
src/
  app/                       routes only
    _layout.tsx              providers, lock gate, onboarding gate
    onboarding/              consent → new or join → sign up or try first → household setup (or join) → app lock
    (tabs)/
      index.tsx              Today
      journey.tsx            pregnancy / baby timeline (vaccines, tests)
      kicks.tsx              kick counter tab (start, quick log, 7-day trends)
      calendar.tsx           doctor visits, and vaccines & tests (?tab=schedule)
      lists.tsx              checklists and ready-made lists
      more.tsx               settings, export, delete, privacy, about
    care/                    contraction timer, visit, vaccine, list, baby log, journal, help
    kick/                    counting session, session details, single-movement log, history
  features/
    household/               profile, due date, child profiles
    kicks/                   sessions, movement events, trends queries
    contractions/
    appointments/
    checklists/
    schedules/               vaccines + tests (from content templates)
    baby/                    feeding, nappy, sleep, medicine; baby home
    journal/                 mood journal (phone only)
    reminders/               plans all local reminders from the data
    today/                   "Today and coming up" list
    observations/            shared "timestamped event" pattern used by kicks and logs
  db/
    migrations.ts            numbered migrations, one string each
    client.ts                opens SQLCipher DB with key from SecureStore
    write.ts                 shared write helper (sync columns + change log)
  crypto/                    Family key, XChaCha20-Poly1305 seal/open, recovery & invite codes
  sync/                      HLC clock, Supabase client, sync engine (push/pull), sync store
  crypto/                    key generation, envelope encryption, recovery code
  content/                   bundled templates (TypeScript) with source + version
  lib/                       dates, i18n, notifications, ids (UUIDv7), feature flags
  components/                shared UI
```

Each feature module exports a small manifest: its tables, Today-screen cards, reminder rules and
export section. New features plug in without editing others.

---

## 5. Data model

### 5.1 Columns on every user-data table

| Column | Purpose |
|---|---|
| `id` | UUIDv7 (safe across devices, sortable by time) |
| `household_id` | Which family the row belongs to |
| `created_at`, `updated_at` | Timestamps (UTC) |
| `deleted_at` | Soft delete so deletions sync; purged after sync confirms |
| `hlc` | Hybrid logical clock value for conflict resolution |
| `device_id` | Which phone made the last change |

### 5.2 Tables

**Household & consent**
- `household(id, nickname, region, created_at …)`
- `pregnancy(id, household_id, lmp_date?, due_date, status: active|delivered, delivered_at?)`
- `child(id, household_id, nickname, birth_date, pregnancy_id?)` — supports twins / later children
- `consent_record(id, notice_version, granted_at, withdrawn_at?)` — stays on the phone
- `app_setting(key, value)` — lock on/off, theme, etc. (not synced)

**Kick counter**
- `kick_session(id, started_at, ended_at?, paused_ms, intensity?, position?, note≤280, added_count)`
- `movement_event(id, session_id?, at, type?, intensity?)`
  - `type`: kick | roll | flutter | hiccups
  - `intensity`: gentle | moderate | strong
  - `position`: left_side | right_side | back | sitting | standing | after_meal | other
  - `session_id` is null for a quick-logged single movement

**Contractions**
- `contraction(id, pregnancy_id, started_at, ended_at?, note≤280)` — interval and duration are calculated, not stored

**Appointments**
- `appointment(id, starts_at, place?, kind, title, note≤280, reminder_minutes?)`
- `appointment_question(id, appointment_id, text≤280, asked: bool, sort)`

**Checklists**
- `checklist(id, title, kind, template_ref?, sort)`
  - `kind`: birth_plan | hospital_bag | baby_essentials | paperwork | recovery | custom
- `checklist_item(id, checklist_id, text≤280, done, done_at?, due_date?, quantity?, price?, sort)`
  - on the shopping list "done" means bought

**Vaccines & tests (schedules)**
- `schedule_item(id, subject: pregnancy|child, subject_id, kind: vaccine|test, name,
  category, due_after?, when_label?, due_date?, status, done_date?, note≤280, template_ref?, sort)`
  — **no result fields**
  - Suggested dates are not stored. They are worked out when shown, from `due_after` (an ISO
    period such as `P6W`) plus the last-period date or birth date, so they follow a corrected date.
    A date the parent picks (`due_date`) always wins.

Rows added from a ready-made list or schedule get an id derived from the family and the template
entry. Both phones adding the same list therefore end up with one copy. Known limit: if both add it
*before* their first sync, the later copy wins, including its ticks.

**After birth (M1b)**
- `baby_log(id, child_id, kind, at, ended_at?, method?, amount_ml?, name?, dose?,
  stool_color?, stool_texture?, stool_size?, timer?, details_at?, note≤280)` — one table for feeds, nappies, sleep,
  medicine and activities. A sleep with no `ended_at` is still running; anything else runs while `timer = 1`.
  `details_at` is when details were added or declined. Queries skip kinds they don't know, so a newer app on the
  other phone can't break this one (0.8.0 and older don't skip them: update both phones).
- `detail_wait(log_id, saved_at, asked)` — phone only: entries saved with one tap here, each asked about once
- `baby_note(id, child_id, kind, at, value?, unit?, minutes?, note≤280)`
- `growth(id, child_id, measured_on, weight_g?, length_mm?, head_mm?, note≤280)` — no percentiles
- `milestone(id, child_id, title, template_ref?, happened_on, note≤280)`
- `usage_event(id, name, props_json, at)` — phone only; waits here only if statistics are on
- `journal_entry(id, at, mood?: 1-5, note≤280)` — mood journal, no scoring. **Private table**: never
  written to the change log, so never synced. It is still exported and erased.

**Expecting together (0.10.0)**
- `person(id, role: mom|dad|parent)` — one row per parent. The phone remembers its own `personId` in settings
- `baby_name(id, name, reason?, suggested_by, answer?: love|maybe|no, answer_by?, answered_at?)` — one row per suggestion,
  with the other parent's answer in it
- `birth_contact(id, kind, label, phone)`
- `letter(id, at, author, body≤1000)` and `my_letter(…)` — same shape. `my_letter` is a **private table** like the journal;
  sharing a letter moves it from one to the other

**Sync (M2)**
- `change_log(seq, table_name, row_id, op: upsert|delete, hlc, payload_json, pushed_at?)`
- `sync_state(key, value)` — last pulled server sequence, device id, key version

> **Rule for migrations that add synced tables:** also run
> `DELETE FROM sync_state WHERE key = 'pull_cursor'`. An older app skips records of tables it doesn't
> know, so after the update it must download from the start again or it would miss them.

### 5.3 Content templates (bundled, not personal data)

`src/content/schedules.ts` (pregnancy vaccines, pregnancy tests, child UIP, child IAP),
`checklists.ts` (birth plan, hospital bag, baby essentials, paperwork, recovery),
`essentials.ts` (what to look for per shopping item, with brands to compare), `weekIdeas.ts` and `helplines.ts`.
Brands: at least three in A to Z order or none, never for feeding items (Infant Milk Substitutes Act),
no shop links, nothing sponsored; tests enforce this. New list items go at the end of a pack, and
families who already copied the list are offered them with one button. Each schedule pack carries its version and sources. The two child packs stay
separate and every item is tagged, so a parent always sees which schedule it comes from.
Applying a template copies its items into the user's tables; the user can then edit or delete
anything. Every pack shows its source and version in the app and must be checked against the
official source before use.

---

## 6. Features in v1

### 6.1 Today
Upcoming appointments, schedule items due in the next 14 days, unfinished checklist items with
due dates, active kick session or contraction timer, pregnancy week (or baby's age after birth).
After birth the Kicks tab becomes the Baby tab.

Reminders (visits, vaccines, weekly) are planned again from the data after every change and every
sync, so each phone reminds about what is currently true. Text is generic on purpose. Android may
deliver them late, up to an hour, unless the parent allows exact times on the Baby reminders screen.

### 6.2 Kick counter
- **Session screen:** large tap target; each tap = one `movement_event` with exact time + haptic tick.
  Optional chips for movement type and intensity. Undo last tap. Pause/resume. Screen stays awake.
- **Session details (optional):** overall intensity, position, note (≤ 280).
- **Quick log:** record a single movement outside a session with the same optional fields.
- **Trends (last 7 days, descriptive only):**
  - heatmap: hour of day × day, colour = movements logged
  - bars: movements and duration per session
  - "time to 10 movements" per session, as a plain number
  - summary line, e.g. *"Most movements this week were logged between 9–11 pm"*
- Fixed line on the screen: *"If you notice a change in your baby's movements, contact your doctor
  or maternity unit."*

### 6.3 Contraction timer
Start/stop per contraction; shows duration, interval since previous, and a running list.
Descriptive only.

### 6.4 Appointments
Calendar + list. Each appointment has a question list ticked off during the visit and an optional
reminder.

### 6.5 Checklists
Templates (above) plus fully custom lists. Baby arrival essentials (the shopping list) adds quantity, optional price and
a simple total of planned and bought.

### 6.6 Vaccines & tests
Pregnancy and child schedules from templates. Child vaccine due dates are calculated from the
birth date. Each item clearly tagged **National (UIP)** or **Recommended (IAP)**. Status, date
done and a short note only.

### 6.7 After birth (M1b)
Child profile created at birth (moves the app from "pregnancy" to "baby" mode), one-tap feed /
nappy / sleep / medicine logs, postpartum care checklist, mood journal (free text, no scoring),
help line numbers page.

### 6.8 New parents (0.5.0)
- Setup asks **"We're expecting" or "Our baby is here"**. `stageOf()` decides the home screen: pregnant, parent, paused or none.
- Today shows the last feed, nappy and sleep. Baby notes, growth, firsts and *For the doctor* (last 7 days) live under the Baby tab.
- The pregnancy view can be hidden (`status = 'paused'`): no weeks, countdown or reminders, nothing deleted.

### 6.9 Highlights (0.6.0)
Worked out on the phone by pure functions in `src/features/highlights` and `src/features/baby/stats.ts`. Rules:
- Never "good", "low", "normal" or "more than last week". Fewer feeds is not an achievement.
- A day without entries is a gap in the notes, shown as a dash, never a zero.
- Looking ahead covers dates and shopping only, never health, growth or the next feed.
- Warm words are about the family as a whole, never one parent compared with the other. The mood journal is left out.

### 6.10 Adding and correcting later
- Every log can be added or edited with its own date, time and details. Totals, trends, highlights and the doctor summary are
  always computed from the rows, so a correction shows everywhere at once and syncs like any other edit.
- Kicks remembered afterwards are stored as a number (`kick_session.added_count`), not as made-up taps. For counts and the
  time-of-day grid they are spread evenly over the session; they are never listed with a time or used for "time to reach 10".

### 6.11 Baby tracking (0.9.0)
- The Baby tab shows what runs **now**, the **day strip**, **five groups** (Eat, Sleep, Care, Play, Health) and **today's list**.
- Different timers may run side by side (tummy time never blocks a feed). Only one sleep, and one breast at a time: starting
  the other side ends the first. Either phone can stop a timer. A very long one is asked about before saving.
- A sleep is a nap when it began between 6 am and 7 pm, unless the parent chooses. Pumping and water are not counted as feeds.
- Every tap can be undone. "Longest tummy time so far" celebrates; there are no points, streaks, targets or missed days.

### 6.12 Details later, with kind notes (0.9.0)
Rules, in `src/features/reminders/details.ts`:
- An entry is complete with one tap. Details are an offer; "That's all" closes it for good.
- Only the phone that saved the entry asks, once per entry, and one note covers several entries. At most two a day, none in
  quiet hours (night entries wait until morning), cancelled when details arrive. Three in a row without an answer: they stop.
- Off until the parent says yes, asked after the first entry. Never the words forgot, missing, incomplete or overdue.
- Feed and medicine reminders are set by the parent and also come at night. A medicine reminder is dropped when the same
  medicine is logged again on either phone (after sync).

### 6.13 Expecting together (0.10.0)
- **Role** (mom-to-be, dad-to-be, parent-to-be) decides what Today shows first and which weekly idea appears. It never decides
  what someone may do, and parents are never compared. Asked once per phone, can be skipped or changed. After the birth it
  reads mom, dad or parent. If the role is taken, the app asks "is that you?", so names and letters follow to a new phone.
- **This week**: one practical or keepsake idea (`src/content/weekIdeas.ts`). Never health advice; can't be ticked or missed.
- **Names together**: rules in `src/features/names/names.ts`. One parent suggests, the other answers by swipe or button. Both
  love it: on the list. Maybe: back after a week. Not for me: a paper plane, and the answer can be changed. Without sync the
  parents hand over one phone. Suggesting a name the other already suggested counts as a yes, also when both did so offline.
- **Ready for the day**: timer, hospital, bag and people to call. Open without an account, like the contraction timer.
- Everything here is hidden with the pregnancy view. Nothing asks about boy or girl (PCPNDT Act).

### 6.14 Plans (0.11.0)
- **Rules** (`src/features/plan/plan.ts`, pure and tested): `free` or `family`. A plan belongs to the family, so one parent
  having it is enough. Noting down, reading entries, contractions, reminders, the second parent, backup, export and
  delete are never part of it.
- **Limits are off.** They only exist in a build with `EXPO_PUBLIC_PLAN_LIMITS=on` and a server. Until then everything is
  open for everyone. When on, the free plan has 5 names for each parent, this week and last week in highlights, and two
  themes. Nothing in highlights is closed in the first 14 days after the birth, and a theme in use is never taken away.
- **Server** (`20261214000001_plans.sql`): `my_plan()` answers with the plan, where it comes from, when it ends and whether
  a trial is left. `start_trial()` starts 30 days, once for each family. Both answer only for the caller.
- **Gifts:** `reports.gifts` is the owner's list, changed in the Supabase SQL editor
  ([`ACCOUNTS-SETUP.md`](ACCOUNTS-SETUP.md#free-access-for-family-and-friends)). There is no admin screen in the app on purpose.
- **On the phone** the last answer is kept in `app_setting` (`plan`), so it works offline. It is asked again at sign-in, when
  *Your plan* opens, and at most every 6 hours when the app comes to the front. If the server can't be reached or
  answers something odd, the last answer stays.
- **The phone decides what to show.** That is fine for features made from the family's own entries. Anything that costs
  money or lets other people in (relatives, later) must be checked on the server.

### 6.15 Contact, errors and the website (0.12.0)

- `src/features/privacy/notice.ts` is the one source for the notice, the contact address and the website's address.
  `scripts/build-site.mjs` turns it into static pages; `.github/workflows/website.yml` publishes them.
- The root layout exports `ErrorBoundary`. It shows `ErrorScreen`, which uses as little of the app as possible. The error
  text stays on the phone: it is not sent, and not put into the email to us.
- Sign-in with a password exists only for accounts that were given one in Supabase (store reviewers).
- `join_household` refuses a third parent. The family's row is locked, so two people can't both take the last place.

### 6.16 Screen styles (0.13.0)

- Four screens come in two styles: the kick counter, the contraction timer, baby's day and the mood journal.
  `src/features/settings/screens.ts` names them and holds the rule (pure and tested); the choice is a setting per phone.
- Everyone gets the standard style. The other one is part of the Family plan (`looks`), like the themes: whoever already
  chose it keeps it when a plan ends. Only the look changes; what is saved is the same in both.
- Kicks: *Little steps* (`KickSteps`, footprints on a path) or *Still water* (`KickWater`). Contractions: *Breathe with it*
  (a circle that breathes 4 s in, 6 s out, and the last hour as hills) or *See the rhythm* (a wide button and bars).
  Baby: *Living tiles* (sleep, both sides and nappies one tap away) or *The day as a clock* (`DayRing`, 24 hours on a ring).
  Mood: *Inner weather* (five skies) or *A soft shape* (a slider and a shape). The answers stay the same five.
- All motion uses React Native's `Animated`, runs only on the screen in view and stops when *remove animations* is on.

### 6.17 Settings
Optional app lock, theme, export all data (JSON), delete everything, privacy notice, consent
record, content sources, app version.

---

## 6.12 Accounts (0.8.0)

- **Rule** (`src/features/account/trial.ts`, pure and tested): 5 × 24 hours without an account, then `needed`. Families
  who update get their 5 days from the first start of 0.8.0. Stored in `app_setting` (`trialStartedAt`).
- **Gate:** `(tabs)/_layout.tsx` shows `AccountView` in place of the tabs. Screens opened on top of them (a kick
  session, the contraction timer, help, privacy) are never interrupted, and the clock is only read when the app
  comes to the front.
- **It fails open:** no server in the build, sign-in state not known yet, offline with an old session
  (`isAuthRetryableFetchError`), or an email that can't be sent or doesn't arrive (*Continue for today*).
- **At first start**, after the privacy notice, the parent chooses: start a new family, join a partner, or a new phone
  (`onboarding/start.tsx`, rules in `features/app/onboardingPath.ts`). A new family may sign up now or try it for 5 days
  (`onboarding/account.tsx`). Joining always needs an account, because the server links accounts, counts parents and
  shares the plan by family; it skips the trial and the family questions. The choice is saved, so the email link
  returns to the right step.
- **Sign-in:** the email link (PKCE) or the code in the same email (`verifyOtp`, type `email`).
- **Counting:** `mark_active` once a week and once per version per account. The owner reads totals from the
  `reports` schema in the SQL editor; the API can't reach it. Set-up: [`ACCOUNTS-SETUP.md`](ACCOUNTS-SETUP.md).
- **Account ≠ backup.** Entries stay on the phone until a parent turns on sync, which keeps its own consent.

---

## 6.18 Usage statistics, suggestions and gentle questions (0.14.0)

- **Statistics** (`features/analytics`): every screen by name from the path (`screenName`), time on it and visit length
  in bands, and `feature_used` from the save functions. Each event carries the account and plan state (`common.ts`).
  Everything passes `allowedProps`, where every detail has a fixed list of values. Opt-in, consent `usage-2026-12-16`;
  an older consent switches statistics off until the parent agrees again (`checkUsageConsent`).
- **Suggestions** (`features/suggestions`, `settings/suggest.tsx`): kept in the local `suggestion` table (migration 7),
  then sent with `send_suggestion()` into `reports.suggestions`. Waits offline; a message the server refuses for good
  is dropped. The owner reads it in Supabase.
- **Gentle questions** (`today/NudgeCard.tsx`, rules in `today/nudgeRules.ts`): one card at a time near the top of
  Today. Backup from the second day (unless sync is on), statistics when off, an idea after 14 days. Each has
  "Remind me later" (3, 7 or 30 days) and "Don't show again", kept in `settings.nudges`.

- **Keyboard** (`components/ui/Screen.tsx`): Android apps run edge to edge, so the window no longer shrinks for the
  keyboard. `KeyboardAvoidingView` uses `padding` on Android too, offset by the navigation header's height, and once
  the keyboard is up the focused field is scrolled into view. The tab bar hides while typing. No extra native library.

## 6.19 Notifications you can answer, and "Needs you" (0.16.0)

- **All local.** Every notification is scheduled on the phone (expo-notifications). Nothing goes to a server.
- **Six groups**, each an Android channel (`group_<id>`, private on the lock screen) and a switch in Profile → Notifications:
  visits & schedule, baby care, daily diary, partner, family circle, app & account. Partner and family circle wait for push.
- **Kinds and buttons** live in `src/features/notify/kinds.ts`; the planner is pure (`plan.ts`, tested).
  Gentle notes: at most three a day, never in quiet hours; the night diary pauses itself after three evenings left alone.
- **Buttons** save without opening the app (`opensAppToForeground: false`). With the app open, a listener acts on them;
  in the background or closed, Android runs a task (`task.ts`, defined in `/index.ts` before the router loads).
  A closed app opens the database itself (`handle.ts`). Each press is handled once, then the notification is dismissed.
- **App lock on:** no buttons at all, so nothing is written without unlocking.
- **Phones set up before 0.16.0** start nothing new until the parent chose on Today (`notifyChoice`).
- **"Needs you"** on Today (`src/features/today/attention.ts`, pure and tested): visits and things due today or tomorrow,
  a medicine reminder that came, new names and letters from the partner, love and join requests from the family circle,
  the trial ending, and the reminders question. "Done" is kept on this phone only (`attentionDone`).

## 6.20 Alerts from the partner and family circle (0.17.0)

- **What the server can know:** only the table a new encrypted row went to. Triggers on `records`
  (`baby_name`, `letter`, `appointment`), `circle_records` (a relative's `blessing`; anything a parent shares)
  and `circle_requests` put a kind (`name`, `letter`, `visit`, `love`, `update`, `request`) in `push_outbox`,
  at most one per kind per family every 10 minutes (`update` for relatives: once a day). Only inserts, not edits.
- **Sending:** after an upload with news, the phone calls the Edge Function `family-alerts` (debounced 5 s,
  `src/features/notify/alerts.ts`). It checks the caller's sign-in, takes what is waiting for that person's
  families (`claim_alerts`, service key only), and sends fixed text through Expo's push service to the other
  members' phones, on channel `group_partner` or `group_circle`. Tokens Expo calls `DeviceNotRegistered` are
  deleted. No pg_cron or pg_net, and no keys in the database.
- **Push address:** `src/features/notify/push.ts` gets the Expo push token when notifications are allowed and
  someone is signed in, and sends it with the groups turned off (`register_push_token`); again when the groups
  change, the token changes, after sign-in, or weekly. Sign-out deletes it (`forget_push_token`); deleting the
  account deletes it with the account.
- **Firebase:** `app.config.ts` adds `googleServicesFile` from the EAS file variable `GOOGLE_SERVICES_JSON` or a
  local `google-services.json`, which is git-ignored. Without it, no push token and no alerts; nothing else changes.
- **Settings:** Profile → Notifications shows Partner and Family circle when sync is on.

## 6.21 Buying the Family plan (0.18.0)

- **Store:** one Google Play subscription `family`, base plan `yearly` (₹999), launch offer `launch` (₹499 the
  first year, new customers). Sold through RevenueCat (`react-native-purchases`), entitlement `family`,
  offering `default`. Setup: docs/PAYMENTS-SETUP.md.
- **Phone** (`src/features/plan/billing.ts`): only on Android with `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`.
  RevenueCat knows the person by their Supabase user id, never the email. The plan screen shows Google's
  price and the launch price when this person can have it, buys, restores and opens Google's manage page.
  The SDK is loaded only on Android, so web and tests never touch the native module.
- **Server decides:** after buying or restoring, the phone calls the Edge Function `plan-check`, which asks
  RevenueCat's REST API with the secret key and saves the end date in `plan_purchases`. `plan_for()` now puts a
  purchase first, then a gift, then the trial; one parent's purchase opens the plan for the family.
  Near the end date, any family phone asks again, so renewals are picked up; a bought plan stays open
  3 days past its end date meanwhile. If the check fails right after paying, it is retried at the next start.
- **No webhooks** (a paid RevenueCat feature): the phone's calls are enough for a yearly plan.
- **Finding the plan:** `src/app/plans.tsx` is a sheet comparing Free and Family (rows in
  `src/features/plan/compare.ts`, only what is built), opened with a `reason` from every limit (names, trends,
  looks, family circle), from the Family card at the top of More, from a Today item at most every 14 days, and
  by itself once within a week after a trial ends. Only while limits are on, never in the 14 days after a birth.

## 6.22 Family endings, sessions, lists and the profile (0.19.0)

- **Family endings** (`20261219000001_leave_family.sql`): `delete_household` ends the family for everyone and leaves a
  note for the other parent; `leave_family` (not for the last parent) and `remove_partner` take one parent out.
  Before each sync and each invite the phone asks `my_family_state`. If it isn't a member any more it stops
  syncing, keeps all its data, and `FamilyEnded.tsx` takes the place of the tabs until this parent chooses: export,
  keep or delete. A server without the function counts as "still a member". Being offline never ends a family.
  A parent who was removed already held the family key: new records are refused by the server's access rules, the key
  isn't changed. (The circle key is separate and is changed when a relative is removed.)
- **Sessions:** only kick counting is a session. It ends at the last activity after 15 minutes without one
  (`idleEnd` in `kicks/stats.ts`, watcher in `kicks/idle.ts`), 20 with the counting screen open, which asks first. Another
  phone's session is left alone for 6 hours. Without movements it is paused, never saved or deleted by itself.
  A contraction left on for 15 minutes asks for its real length. Baby timers keep their own limits.
- **Lists:** a ready-made list opens as a draft in memory (`checklists/draft.ts`). "Add this to My lists" writes it; what was
  taken off is stored as deleted, so it isn't offered again after an update.
- **Profile** (`src/app/settings/index.tsx`): opened from the picture on every main tab; More keeps what isn't a setting.
  The picture is an emoji or a 256 px JPEG inside the encrypted settings table. The picker's and resizer's copies in
  the cache are deleted at once. Never synced.

## 6.23 Tabs by stage, the parents' own entries, trends (0.19.0)

- **Tabs** (`src/app/(tabs)/_layout.tsx`): expecting shows Today, Pregnancy, Organise, More; with a baby Today, Mom/Dad/Parent,
  Baby, Organise, More. With the pregnancy view hidden the second tab is Journal. The route files keep their old names
  (`kicks`, `calendar`, `lists`), because reminders already planned on a phone hold those addresses.
- **Baby is here, and back:** the stage is synced data, so both phones and the circle follow. Switching back stores
  `pregnancy.status = 'reopened'` and keeps the babies; `listChildren()` then returns none. An older app version that gets this
  still shows baby mode until it is updated.
- **Telling the circle:** `arrival_held` lives in the synced `circle_setting.share` and is written **before** the child row.
  `buildCircleItems` then builds the pregnancy summary and leaves out everything that hints at a birth. A partner's phone
  older than 0.19.0 doesn't know the flag, so both phones must be updated.
- **A parent's own entries** (`src/features/me`): `my_entry` is private like the journal. For a shared kind, a copy with the same
  id goes to the synced `parent_entry`. Stopping clears the values before the tombstone. On a new phone `continueAs` takes the
  shared rows back as the parent's own.
- **Trends** repeat what was noted: no targets, ranges or scores; gaps stay gaps; moods are counted, never averaged.
  This week is free, longer needs the Family plan.
- **Journey so far** (`src/features/journey`, `src/app/care/journey.tsx`): after the birth, one story from the pregnancy to today.
  Chapters are trimesters, baby's first twelve months, then years, each up to the day before the next. Read on the phone from what
  is already stored; nothing new is saved or synced. Journal words and letter texts are never loaded, and the parent's own numbers
  come only from this phone's `my_entry` and `journal_entry`. Moments are free; totals and the line over time need the Family plan.

## 7. Backup & partner sync (0.2.0)

Optional and off by default. The phone stays the source the screens read from; Supabase only holds
an end-to-end encrypted copy so the two parents' phones can stay in step.

- **Backend:** Supabase free tier, Mumbai region (`ap-south-1`). Schema, row-level-security
  policies and functions: `supabase/migrations/20261211000001_init.sql`. Set-up steps:
  [`SUPABASE-SETUP.md`](SUPABASE-SETUP.md).
- **Identity:** email sign-in link (Supabase Auth `signInWithOtp` with the PKCE flow). The link opens
  `littlesteps://auth-callback?code=…`; `src/app/+native-intent.tsx` routes it to `src/app/auth-callback.tsx`,
  which calls `exchangeCodeForSession`. The code only works with a verifier kept on the phone that asked
  for the link, so a forwarded link is useless. Supabase's default email templates are used (editing
  them needs a custom SMTP sender). The email
  address is used only to sign in and to know which family a person belongs to. The session is
  stored in Android Keystore via SecureStore (`src/lib/secureStore.ts`), never in plain storage.
- **Server tables:** `households(id)`, `household_members(household_id, user_id, role)`,
  `household_invites(token_hash, …, expires_at)` and `records(id, household_id, table_name, hlc,
  device_id, deleted, key_version, payload, server_seq)`. `payload` is ciphertext; everything
  else is sync metadata with no personal content. RLS: members can read only their own family's
  rows; all writes go through `security definer` functions (`create_household`, `create_invite`,
  `join_household`, `push_records`, `delete_household`, `delete_my_account`).
- **Encryption** (`src/crypto/`): a random 256-bit family key, created on the first phone and kept
  in SecureStore. Each row is encrypted whole with XChaCha20-Poly1305 (`@noble/ciphers`, audited)
  with a fresh 24-byte nonce; the table name and row id are bound in as associated data so a
  ciphertext can't be replayed onto another row. The server never sees the key or plaintext.
- **Pairing:** *Invite partner* shows a QR code with the family id, a one-time invite token
  (only its SHA-256 is stored on the server, valid 24 h) and the family key. The partner scans it
  in person; the key never passes through the server.
- **Recovery code:** the family key as 14 groups of base32 with a checksum, shown on request
  (behind the app lock). Restores access on a new phone after signing in with the same email.
- **Push** (`src/sync/engine.ts`): pending `change_log` entries are collapsed per row, the current
  row is encrypted and uploaded with `push_records`, which keeps a row only if its HLC is newer.
- **Pull:** rows with `server_seq` above the saved cursor (minus a small look-back) are decrypted
  and applied with `applyRemoteRow` when their HLC is newer than the local copy; unknown columns
  from newer app versions are dropped; anything that fails to decrypt is never applied.
- **Merge:** last-writer-wins per row by HLC (each row is small; edits to the same row on both
  phones at the same moment are rare in a two-person family).
- **When it runs:** 3 s after a local change, when the app comes to the front, every 2 minutes
  while open, and on *Sync now*.
- **Consent:** a separate, versioned sync notice and checkbox (`SYNC_NOTICE_VERSION`), recorded in
  `consent_record`. Turning sync off or deleting the cloud copy withdraws it.
- **Erasure:** *Delete the cloud copy* deletes the family's server rows for both parents.
  *Delete everything* also deletes the cloud copy and the sign-in account, and refuses to run
  half-way if the phone is offline.
- **Free-tier note:** inactive free projects pause after about a week; daily use prevents this.
  No automatic backups on the free tier: the phones and the JSON export are the real copies.

### 7.1 Secrets & keys

| Secret | Where it lives | In git? |
|---|---|---|
| Database key (SQLCipher) | Android Keystore (SecureStore), per phone | Never |
| Family sync key | Keystore on each parent's phone; recovery code on paper | Never |
| Family circle key | `circle_setting` on the parents' phones (synced inside the family's encrypted copy); sealed for each relative's public key on the server | Never |
| A relative's key pair (X25519) | Keystore (SecureStore) on the relative's phone; only the public half goes to the server | Never |
| Supabase sign-in session | Keystore (SecureStore) | Never |
| Supabase URL + publishable key | `.env.local` (local) and EAS environment variables (builds) | No (template: `.env.example`) |
| Supabase `service_role` / secret key | Supabase dashboard only. Never used by the app | Never |
| Supabase database password | The owner's password manager | Never |
| Android signing keystore | EAS (managed credentials) | Never |

The publishable key is designed to ship inside apps: without a signed-in family member it can read
nothing (RLS), and the data it could reach is ciphertext.

### 7.2 Family circle

Read-only relatives (Family plan, at most 6). A second, smaller encrypted copy beside the family's own:

- **Parents' phones** build a few items from their own tables (`src/features/circle/items.ts`: summary, next visit, bag,
  next vaccine, firsts, growth, letters, each opt-in except the summary), seal each with the circle key
  (`src/crypto/circle.ts`, AAD binds kind and id) and upload only what changed (`circle_sent` holds hashes) after each sync.
- **Server** (`supabase/migrations/20261217000001..3`): `circle_records` with `author`, `circle_keys` (the circle key
  sealed per relative), `circle_invites` (hashed tokens), `circle_requests`. All access through `security definer`
  functions; relatives may write only their own `blessing` and `viewer` rows, and pull only the shared copy plus their own.
- **Relatives' phones** (`src/features/circle/viewer.ts`) keep `circle_follow` and `circle_item`, open the sealed key
  with their X25519 secret (HKDF-SHA256 → XChaCha20-Poly1305), and show `src/app/family/`. The app gate in
  `src/app/_layout.tsx` sends a phone with no family of its own but a followed one there.
- **Joining:** a QR (token + key, 24 h) joins at once. A link (`/join/#c1.<token>`, 48 h, no key) lets the relative ask;
  both phones derive a 4-digit check number from the token and the relative's public key; a parent seals the key for them.
  The website page hands the link to the app with an Android `intent://` URL (Play Store fallback); `+native-intent.tsx`
  routes it to `/join-circle`.
- **Removing** someone rotates the key, re-seals it for everyone else and re-uploads the shared copy. A trigger deletes
  what the removed relative wrote.
- **Love and blessings** (`src/features/circle/blessings.ts`) are `blessing` rows written by relatives; parents pull
  them into `circle_item` after each sync and see them on Today.

---

## 7a. UX principles

- **One-handed and sleepy-proof:** tap targets ≥ 44 pt (main actions 56 pt), big type (Nunito), haptic feedback on every action.
- **Four looks, each in light and dark** (auto by default), chosen in setup or Profile → *Theme*, stored per phone:
  *Classic* (gradient headers, soft cards), *Little Jungle* (two elephants; a new plant every 4 weeks), *Little Sky* (see below) and
  *Crayon Box* (a sketchbook of the parents' life that gains a colour every 5 weeks; a chalkboard in the dark).
  - The users are the **parents**. Humour is for adults, never about baby's health, never at one parent's expense, never advice.
  - Growth is driven **only by the calendar**, never by logged kicks, so nothing can read as praise or a warning.
    Little Sky adds one star to a heart each week. Its small stars (lanterns after the birth) count *every kind* of entry
    of the day together, so they say nothing about kicks; they start fresh each day without a word about it. No streaks.
    It is night while expecting, and by day after the birth it uses its own morning colours (`skyMorning` in `tokens.ts`).
  - Colours live in `src/theme/tokens.ts`; scenes, artwork (drawn in code) and notes in `src/components/looks`.
    Text contrast of every look is tested against WCAG AA.
  - Animations stop when the screen is out of view, and are off when the phone's *remove animations* setting is on.
- **Guided tips (coachmarks):** every main screen has a short tour on first visit that spotlights each element
  (`useTour` + `<CoachTarget>` in `src/components/coachmarks`). Seen tours are remembered in `app_setting`;
  More → *Show tips again* replays them. Small **"?" HelpTips** explain one thing on demand.
- **Friendly copy:** plain words, no medical jargon, short confirmations via toasts.
- **Accessible:** screen-reader labels and roles on all controls, font scaling up to 1.6×.

## 8. Security baseline

- SQLCipher-encrypted database; key generated on first launch, kept in Android Keystore via SecureStore.
- `android.allowBackup: false`.
- Optional biometric / device-PIN app lock with auto-lock after a set time in background.
- No analytics, ads, crash-reporting or other third-party SDKs that send data. Optional, anonymous usage statistics (off by default)
  are sent with a plain request from `src/features/analytics`, limited to the typed list in `events.ts`. See PRIVACY.md §3a.
- No personal data in logs (`console` calls stripped from release builds).
- Notes capped at 280 chars with a hint to avoid detailed medical information.
- Dependency audit in CI (`npm audit`); OWASP MASVS L1 self-check before each release.

---

## 9. Extension points (for later)

| Future need | Already designed in |
|---|---|
| New tracker types | Shared observation pattern + feature manifest |
| Other countries' schedules | Region-keyed, versioned content packs |
| Different sync backend | `SyncAdapter` interface |
| Key rotation / more devices | `key_version` on every encrypted change |
| Paid "Pro" features | `isEnabled(feature)` helper (always `true` today) |
| More languages | Translation keys from day one |
| iOS | Nothing Android-specific in app code; needs Apple account when wanted |
| EU users | Region-aware backend config (separate EU project) |
| Publishing | PRIVACY.md artefacts already maintained |

---

## 10. Milestones

Target dates are kept outside this repository.

| Milestone | Target | Contents |
|---|---|---|
| **M0 Foundation** | first | Folder structure, encrypted DB + migrations, write helper + change log, theme, onboarding (consent, household, due date), optional app lock, notifications service, export / delete everything |
| **M1a Before birth** | second | Kick counter + trends (first), contraction timer, appointments, checklists + templates, pregnancy vaccines/tests, Today screen |
| **M1b Birth & after** | third | Child profile, child vaccine schedule (birth doses ready on day one), feed / nappy / sleep / medicine logs, postpartum checklist, mood journal |
| **M2 Sync** | 0.2.0 (pulled forward) | Supabase project, email-code sign-in, QR pairing, E2E encryption, recovery code, push/pull, server deletion. Compaction later |

From 0.2.0 both phones can share one family through Backup & partner sync.

Each milestone is done when: lint and typecheck pass, unit tests for its repositories pass, and
it has been tried on a real Android phone via a preview APK.
