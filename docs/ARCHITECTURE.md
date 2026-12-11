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
| Sync backend (M2) | Supabase free tier, Mumbai region, anonymous auth, row-level security |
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
    onboarding/              consent → household setup → optional app lock
    (tabs)/
      index.tsx              Today
      journey.tsx            pregnancy / baby timeline (vaccines, tests)
      kicks.tsx              kick counter tab (start, quick log, 7-day trends)
      calendar/              appointments
      checklists/            lists and templates
      more/                  settings, export, delete, privacy, about
    kick/                    counting session, session details, single-movement log, history
  features/
    household/               profile, due date, child profiles
    kicks/                   sessions, movement events, trends queries
    contractions/
    appointments/
    checklists/
    schedules/               vaccines + tests (from content templates)
    logs/                    feeding, nappy, sleep, baby medicine (M1b)
    observations/            shared "timestamped event" pattern used by kicks and logs
  db/
    schema/                  one file per feature's tables
    migrations/
    client.ts                opens SQLCipher DB with key from SecureStore
    write.ts                 shared write helper (sync columns + change log)
  sync/                      SyncAdapter interface, Supabase adapter (M2), HLC clock
  crypto/                    key generation, envelope encryption, recovery code
  content/                   bundled templates (JSON) with source + version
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
- `kick_session(id, started_at, ended_at?, paused_ms, intensity?, position?, note≤280)`
- `movement_event(id, session_id?, at, type?, intensity?)`
  - `type`: kick | roll | flutter | hiccups
  - `intensity`: gentle | moderate | strong
  - `position`: left_side | right_side | back | sitting | standing | after_meal | other
  - `session_id` is null for a quick-logged single movement

**Contractions**
- `contraction(id, started_at, ended_at?, note≤280)` — interval and duration are calculated, not stored

**Appointments**
- `appointment(id, starts_at, place?, kind, title, note≤280, reminder_minutes?)`
- `appointment_question(id, appointment_id, text≤280, asked: bool, sort)`

**Checklists**
- `checklist(id, title, kind, template_ref?, sort)`
  - `kind`: delivery_prep | hospital_bag | baby_essentials | paperwork | postpartum_care | custom
- `checklist_item(id, checklist_id, text≤280, done, done_at?, due_date?, quantity?, price?,
  purchase_state?: planned|bought, sort)`

**Vaccines & tests (schedules)**
- `schedule_item(id, subject: pregnancy|child, subject_id, kind: vaccine|test, name,
  category?: national_uip|recommended_iap|custom, due_date?, due_week?, status: planned|done|skipped,
  done_date?, note≤280, template_ref?)` — **no result fields**

**After birth (M1b)** — all use the shared observation pattern
- `feed_event(id, child_id, started_at, ended_at?, method: breast_left|breast_right|bottle|pump, amount_ml?, note≤280)`
- `nappy_event(id, child_id, at, kind: wet|dirty|both, note≤280)`
- `sleep_event(id, child_id, started_at, ended_at?, note≤280)`
- `medicine_event(id, child_id, at, name, dose_text, note≤280)` — what parents gave, as typed
- `journal_entry(id, at, mood?: 1-5, note≤280)` — mother's recovery / mood journal, no scoring

**Sync (M2)**
- `change_log(seq, table_name, row_id, op: upsert|delete, hlc, payload_json, pushed_at?)`
- `sync_state(key, value)` — last pulled server sequence, device id, key version

### 5.3 Content templates (bundled, not personal data)

`src/content/<region>/<pack>.json`, for example `IN/uip-child-vaccines.json`:

```json
{ "pack": "IN-UIP-CHILD", "version": "2026.12", "source": "<official source + date>",
  "items": [ { "ref": "bcg", "name": "BCG", "category": "national_uip", "dueOffsetDays": 0 } ] }
```

Packs planned for v1: pregnancy vaccines (IN), pregnancy tests (common list), child vaccines
(UIP + IAP), hospital bag, delivery prep, baby essentials, paperwork (leave, insurance,
birth registration within 21 days, baby's documents), postpartum care.
Applying a template copies its items into the user's tables; the user can then edit or delete
anything. Every pack shows its source and version in the app and must be checked against the
official source before use.

---

## 6. Features in v1

### 6.1 Today
Upcoming appointments, schedule items due in the next 14 days, unfinished checklist items with
due dates, active kick session or contraction timer, pregnancy week (or baby's age after birth).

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
Templates (above) plus fully custom lists. Baby essentials adds quantity, optional price and
planned/bought state with a simple total.

### 6.6 Vaccines & tests
Pregnancy and child schedules from templates. Child vaccine due dates are calculated from the
birth date. Each item clearly tagged **National (UIP)** or **Recommended (IAP)**. Status, date
done and a short note only.

### 6.7 After birth (M1b)
Child profile created at birth (moves the app from "pregnancy" to "baby" mode), one-tap feed /
nappy / sleep / medicine logs, postpartum care checklist, mood journal (free text, no scoring),
help line numbers page.

### 6.8 Settings
Optional app lock, theme, export all data (JSON), delete everything, privacy notice, consent
record, content sources, app version.

---

## 7. Sync (M2)

- **Backend:** Supabase free tier, Mumbai region. Schema and row-level-security policies live in
  `supabase/` in this repo.
- **Identity:** Supabase anonymous sign-in. No email, phone or name.
- **Server table:**
  `changes(id bigserial, household_id uuid, device_id uuid, hlc text, key_version int,
  nonce bytea, ciphertext bytea, created_at timestamptz)` plus `household_member(household_id, auth_uid)`.
  RLS: a user can read/insert only rows for households they belong to.
- **Encryption:** a random 256-bit household key, created on the first phone, stored in
  SecureStore. Every change is encrypted with XChaCha20-Poly1305 before upload. The server never
  sees the key or plaintext.
- **Pairing:** the first phone shows a QR code with household id, household key and a single-use
  invite token. The second phone scans it in person. The key never goes through the server.
- **Recovery code:** the household key is also shown once as a word list for the parents to write
  down. Without it, data cannot be recovered if both phones are lost.
- **Merge:** each field keeps the edit with the highest HLC value (last-writer-wins per field).
- **Compaction:** the server log is periodically replaced by one encrypted snapshot and old rows
  are deleted.
- **Free-tier note:** inactive free projects pause after about a week; daily use prevents this.
  No automatic backups on free tier — the phones are the real copies, and the JSON export is the
  backup.
- **Swappable:** the app talks to a `SyncAdapter` interface (`push`, `pull`, `deleteHousehold`).
  Firebase or a self-hosted server can replace Supabase without touching features.

---

## 7a. UX principles

- **One-handed and sleepy-proof:** tap targets ≥ 44 pt (main actions 56 pt), big type (Nunito), haptic feedback on every action.
- **Light and dark themes** (auto by default), warm gradient headers, soft cards.
- **Guided tips (coachmarks):** every main screen has a short tour on first visit that spotlights each element
  (`useTour` + `<CoachTarget>` in `src/components/coachmarks`). Seen tours are remembered in `app_setting`;
  More → *Show tips again* replays them. Small **"?" HelpTips** explain one thing on demand.
- **Friendly copy:** plain words, no medical jargon, short confirmations via toasts.
- **Accessible:** screen-reader labels and roles on all controls, font scaling up to 1.6×.

## 8. Security baseline

- SQLCipher-encrypted database; key generated on first launch, kept in Android Keystore via SecureStore.
- `android.allowBackup: false`.
- Optional biometric / device-PIN app lock with auto-lock after a set time in background.
- No analytics, ads, crash-reporting or other third-party SDKs that send data.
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
| **M2 Sync** | after M1b | Supabase project, anonymous auth, QR pairing, E2E encryption, recovery code, push/pull, compaction, server deletion |

Until M2, one phone holds the data; the APK can be installed on both, but they do not share data yet.

Each milestone is done when: lint and typecheck pass, unit tests for its repositories pass, and
it has been tried on a real Android phone via a preview APK.
