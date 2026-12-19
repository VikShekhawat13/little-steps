# Little Steps — Privacy & Data Governance

Status: **design record, v1 (personal use)** · Last updated: 2026-12-14

This document records how Little Steps stores and processes personal data, and how that maps
to the laws it is designed to meet. It is the accountability record required by GDPR Art. 5(2)
and Art. 30 and supports DPDPA obligations. Architecture: see [ARCHITECTURE.md](ARCHITECTURE.md).

> Not legal advice. Before any public release, have the privacy notice, consent flow and this
> document reviewed by a qualified privacy lawyer.

---

## 1. Regulatory alignment

| Law / standard | Regulator | Applies when | Status |
|---|---|---|---|
| **Digital Personal Data Protection Act 2023 + DPDP Rules 2025** (India) | Data Protection Board of India | Public release in India. Personal/domestic use is exempt (s.3(c)(i)) | Designed to comply |
| **IT Act 2000 s.43A + SPDI Rules 2011** (India) | — (being replaced by DPDPA) | Public release in India during transition | Designed to comply (health data treated as sensitive) |
| **GDPR / UK GDPR** | EU supervisory authorities / UK ICO | Public release to EU/UK users. Household use is exempt (Art. 2(2)(c)) | Designed to comply (health = special category, Art. 9) |
| **Medical Device Rules 2017** (India), EU MDR, US FDA | CDSCO / EU notified bodies / FDA | Only if software diagnoses or advises | **Out of scope by design**: record-only, no interpretation |
| HIPAA (US) | HHS | Covered entities only | **Does not apply** (not a provider/insurer) |
| FTC Health Breach Notification Rule (US) | FTC | US release while holding readable health data | Low exposure: server holds ciphertext only |
| Washington My Health My Data Act (US) | WA Attorney General | US release | Revisit before any US release |
| **OWASP MASVS L1** | — (security standard) | Always | Self-assessed before each release |

There is **no official certification for DPDPA or GDPR compliance** that this app needs or can
obtain. Optional later: Google Play independent security review (MASVS-based).

---

## 2. Roles

| Role | Who |
|---|---|
| Data principal / data subject | The parents using the app; the baby (data entered by a parent) |
| Data fiduciary / controller | The app publisher (personal use: the household itself) |
| Processor | Supabase Inc., under its Data Processing Agreement; region **ap-south-1 (Mumbai)**. Stores the account (email, sign-up and last sign-in time, weeks of use with app version) and, if sync is turned on, ciphertext. Nothing before a person signs in |
| Processor | The email sender connected to Supabase (see ACCOUNTS-SETUP.md). **Google (Gmail)**, through the app's own mailbox, until a domain replaces it. Sees the address and the sign-in email |
| Processor (only when someone writes to us) | Google (Gmail): the message and the sender's address, deleted when the matter is closed |
| Website host | GitHub Pages: the privacy policy, the delete-account page and the family circle invite page. No cookies or counting; GitHub sees the visitor's internet address. Only the invite page runs a few lines of script, in the browser, to read the invite after `#` (never sent to GitHub) |
| Processor (only if someone buys the Family plan) | **RevenueCat Inc.** (USA), under its DPA (part of its terms). Receives the account's random UUID, the Google Play purchase, product, price, currency, country and dates. Never the email or family data. **Google** is its own controller for the payment in Google Play |
| Processor (only with an account and notifications allowed) | **Expo** (650 Industries, push service) and **Google Firebase Cloud Messaging**, which deliver alerts. They see the push address and the fixed alert text, never the email or family data |
| Processor (only if a parent turns on usage statistics) | PostHog Inc., **EU Cloud (Frankfurt)**, under its Data Processing Agreement. Receives only the events in §3a |
| Others | None. No ads, crash reporting or other third parties |

---

## 3. Data inventory

Every field the app stores. Nothing else is collected.

| Data | Example | Category | Where | Purpose |
|---|---|---|---|---|
| Household nickname | "Our family" | Personal | Phone (+ end-to-end encrypted on server if sync is on) | Display |
| Profile picture (optional): an emoji or a small photo | 🐘 | Personal | **Phone only**, in the encrypted database; never synced | Shown at the top of the app |
| Due date / LMP date | 2030-06-15 | **Health** | Same | Pregnancy week, schedule dates |
| Child nickname, birth date | "Baby", 2030-06-12 | Personal (child) | Same | Baby's age, vaccine dates |
| Kick sessions & movement events, including ones added later with an approximate number | 10 movements, 21:05, strong | **Health** | Same | Kick history and trends |
| Contractions | start/end times | **Health** | Same | Timer display |
| Appointments & questions | "Scan, 10:30, City Hospital" | **Health** (context) | Same | Calendar and reminders |
| Checklists & items, with optional quantity and price | "Pack baby clothes", 2, ₹500 | Personal | Same | Checklists |
| Vaccine/test schedule items | "Td — done 2026-11-02" | **Health** | Same | Tracking schedules |
| Feed / pumping / nappy / sleep (nap or night) / medicine logs; nappy colour, texture and amount | "Left, 15 min", "Dirty, yellow, seedy" | **Health** (child) | Same | After-birth tracking |
| Activities with start and end time: tummy time, crawling, story time, outdoors, bath, massage, nails, one the parent names | "Tummy time, 6 min" | Personal (child), **treated as health** | Same | Shared record between the parents |
| Reminder choices (feed interval, medicine reminder, kind notes, quiet hours), and which entries were saved on this phone | "3 h", entry ids | Personal | **Phone only** | Plan local reminders |
| Baby notes | "Temperature 36.8 °C", "Skin: dry patch" | **Health** (child) | Same | Memory aid for visits |
| Growth: weight, length, head size as typed | 3.25 kg | **Health** (child) | Same | Own record. No percentiles |
| Firsts | "First smile", date | Personal (child) | Same | Keepsake |
| Mood journal | mood 3, short note | **Health** | **Phone only. Never synced**, not even encrypted; included in the export | Personal journal, private from the partner |
| A parent's own weight, activity, sleep and water (`my_entry`) | 61.5 kg, 30 min walk | **Health** | **Phone only** by default; included in the export | Personal, optional, private from the partner |
| The kinds a parent chose to share with the other one (`parent_entry`) | same, and the mood face without its words | **Health** | Both parents' phones and the E2EE copy, until switched off or deleted | Only after the parent turns on that kind and confirms. Never to the family circle |
| Role on this phone, chosen freely or skipped | "Dad-to-be" | Personal. Says which parent, so **treated as health** while expecting | Same | What Today shows first; who suggested or wrote something |
| Baby names suggested, the reason, and the other parent's answer | "Tara", "it means star", love it | Personal | Same | Agree on a name together |
| Shared letters to the baby (≤ 1000 chars) | free text | May contain health data | Same | Keepsake for both parents |
| Letters a parent keeps to themself | free text | May contain health data | **Phone only. Never synced**; included in the export | Personal keepsake |
| People to call: kind, name and phone number, typed in | "Hospital", "Grandma", a number | Personal, **of other people** | Same | One-tap call through the phone's dialler |
| Short notes (≤ 280 chars) | free text | May contain health data | Same | User context |
| Consent record | notice version, date granted; separate sync consent | Accountability | Phone only | Proof of consent |
| App settings | lock on, theme, drawing colours | Technical | Phone only | Preferences |
| Usage statistics waiting to be sent, random installation id (only if turned on) | `screen_left: kick_counter, s30_2m` | Technical, anonymous | Phone, then PostHog EU | Improve the app |
| Device id | random UUID | Technical identifier | Phone (+ server if sync is on) | Sync routing |
| Account: email address, sign-up time, last sign-in (asked for after 5 days) | parent@example.com | Personal (contact). **Treated as sensitive**: an account in this app suggests a pregnancy or a baby | Supabase Auth, until deleted. Never confirmed: 30 to 37 days | Sign-in; family membership; counting. Never marketing |
| Weeks in which an account used the app, with app version and platform | 2026-12-07, 0.8.0, android | Personal | Supabase, 13 months | Counting active accounts. Read as totals only (`reports` schema) |
| Plan: the day a 30-day trial began | 2026-12-14 | Personal | Supabase, until the account is deleted; the answer (free, family, end date) also on the phone | One trial per family. The server never learns why it was started, for example a birth |
| Gift list: email, short note, end date, typed in by the owner | friend@example.com, "friend" | Personal (contact). **Sensitive**, like an account | Supabase, `reports.gifts`, which the app can't reach. Until taken off, or the account is deleted. Nobody signed up with it: about 90 days | Free access for family and friends. **Ask the person before adding them** (GDPR Art. 14) |
| When the days without an account began | 2026-12-12 | Technical | Phone only | The 5-day period |
| Family circle: what the parents share with relatives (see §3c) | week, "next visit tomorrow, scan" | **Health** | Phones; server only end-to-end encrypted with the circle key | Relatives follow along |
| Family circle: a relative's account, which families they follow, when they joined, their public key | relative@example.com | Personal. **Sensitive**, like an account | Supabase Mumbai, until they leave or delete the account | Membership, sealing the circle key for them |
| Family circle: who a relative is (relation, optional first name), their ❤️ and blessings (≤ 280 chars) | "Nani", "Sushila", "Bless you all" | Personal, may contain health data | Relative's phone; parents' phones; server only end-to-end encrypted | Parents know who is in the circle and receive love |
| Family circle: invites and requests to join | random token, sealed details, time | Technical | Supabase; invites ≤ 48 h, requests ≤ 7 days | Joining from afar, with a check number |
| Push address of a phone, groups turned off (only with an account and notifications allowed) | `ExponentPushToken[…]`, `{circle}` | Technical identifier, linked to the account | Supabase Mumbai, until sign-out or account deletion; at most 5 per person. Passed to Expo and Google FCM to deliver | Alerts from the partner and family circle |
| Family plan bought: end date, product, renews (one row per paying account) | 2028-06-01, `family:yearly`, true | Personal (that the account paid) | Supabase, until it ends or the account is deleted; RevenueCat keeps the purchase record under its terms | One purchase opens the plan for the whole family. Checked on the server with RevenueCat's secret key, never trusted from the phone |
| Alerts waiting: family, kind, sender, time | `name`, 10:02 | Personal (that a family member did something) | Supabase, ≤ 2 days | Sending the alert once; at most one per kind every 10 minutes |

**Other people's numbers:** typed in by a parent for their own household use (GDPR Art. 2(2)(c); DPDPA s.3(c)(i)). The app never
reads the phone's address book, and the publisher only ever holds them as ciphertext.

**Boy or girl:** the app never asks, stores, guesses or makes a game of it before the birth (India's PCPNDT Act).

**Never collected:** the parents' real names and phone numbers, location, the phone's address book, photos (apart from an optional profile picture that stays on the phone), documents,
reports, scans, lab results, device advertising ID. An email address is
asked for after 5 days of use, for the account; before that the app works without any contact detail.

Weekly and monthly highlights, trends, "Journey so far" and the "For the doctor" screen are worked out on the phone from the
rows above. They are not stored or sent.

### 3a. Optional usage statistics

Off by default. A parent can turn them on during setup or in the profile, and off again at any time.

- **The complete list of events** is typed in `src/features/analytics/events.ts`, and every detail has a fixed list of
  values, so typed text can't pass. Since notice `usage-2026-12-16` (0.14.0): app opened, how long a visit lasted, which
  screen was opened and for how long (in bands), features used (what was started or saved, never what was in it), the
  first-run choice, answers to the questions on Today, a suggestion sent (its type only), theme and setting changes,
  sync turned on, partner joined, export made, tips replayed.
- **Sent with each event:** a random id made when the parent agrees, time, app version, platform, and where the phone
  stands: no account, trial (and its day 1–5), signed in or sign-in due; free or Family plan. No person profile and no
  location lookup (`$process_person_profile: false`, `$geoip_disable: true`).
- **Never sent:** email or account id, names, dates, notes, counts, amounts, durations of anything recorded, and anything
  a parent typed. For the baby, only that an entry was saved: never what kind or when.
- **What screen names reveal:** whether a phone is used while expecting or with a baby. That is health-related
  (GDPR Art. 9), so it is sent only with the parent's explicit, separate consent, which says so in plain words, and can
  be withdrawn in the profile. Statistics agreed under the earlier wording are switched off until the parent agrees again.
- **Children (DPDPA s.9):** no event describes the baby's day or behaviour: not what was logged, nor when, nor how
  often per baby.
- **Internet address:** PostHog sees it as part of any connection. The project is set to discard it
  (setup step in [POSTHOG-SETUP.md](POSTHOG-SETUP.md)).
- **No SDK:** the app calls PostHog's public capture endpoint itself, so nothing is collected automatically.
- **Turning off** deletes the random id and everything not sent yet. Events already sent can't be matched to a family
  (GDPR Art. 11). They are kept for at most one year on PostHog's free plan.
- Development builds and builds without a PostHog key send nothing.

### 3b. Suggestions (0.14.0)

- **What:** the message (3–1,000 characters), its type (idea, problem, love), the app version, the day, and the account
  id if signed in. The phone keeps its own copy so the parent can see what they sent.
- **Where:** `reports.suggestions` in Supabase Mumbai. Phones can only add, through `send_suggestion()`; only the owner,
  signed in to the Supabase project, can read it.
- **Not end-to-end encrypted:** it is written for us to read. The screen asks people not to include health details or names.
- **Email:** shown to the owner only when the sender ticked "You may email me about this" (signed in only).
- **How long:** at most 12 months (`reports.forget_old_suggestions()` weekly), and deleted at once with the account.
- **Limits:** 10 a day per account, 100 an hour from all phones without an account.

### 3c. Family circle

- **Who:** parents on the Family plan invite up to 6 relatives or friends (18+), each on their own phone and account,
  read-only. Built in `src/features/circle/`, server rules in `supabase/migrations/20261217000001..3`.
- **Shared by default:** the family nickname and the due date, or the baby's nickname and birth date (data
  minimisation: just enough for the week or the age). **Opt-in per item, by a parent:** next visit (day and kind), hospital
  bag progress, next vaccine (name, date), firsts, growth (weight, length), shared letters. **Never:** kicks, contractions,
  baby logs, notes, visit questions, baby names, mood journal, a parent's own entries, private letters, people to call. When baby arrives the parents choose to
  tell the circle now or later (`arrival_held`); while held, nothing that hints at the birth is sent.
- **Encryption:** a separate random circle key, synced between the parents inside the family's end-to-end encrypted copy,
  and sealed for each relative's phone with X25519 + HKDF-SHA256 + XChaCha20-Poly1305. Removing someone makes a new key
  (forward secrecy for what is shared afterwards). The server stores only ciphertext and who wrote each row.
- **Joining:** a QR code (one use, 24 h, carries the key) in person, or a link (one use, 48 h, carries no key): the
  relative asks, both phones show the same 4-digit check number, and a parent lets them in. The relative's details in a
  request are sealed with the link's token, so only the parents can read them.
- **Between relatives:** the server sends a relative only the shared copy and their own rows, never another relative's
  name or blessings.
- **When it ends:** a relative who leaves, is removed or deletes their account has their name and blessings deleted from
  the server at once (database trigger). The plan ending pauses updates; relatives keep what they had. The last parent
  deleting the family deletes the whole circle.
- **Limits:** 30 rows a day per relative, 2 KB each; at most 10 open invites per family.
- **Legal basis:** the parents' consent covers sharing their family's data (they choose each item); the relative's own
  consent to the notice covers their account and messages. Relatives see the same privacy notice at first start.

---

## 4. Principles → implementation

| Principle (GDPR Art. 5 / DPDPA) | Implementation |
|---|---|
| Lawfulness, consent (GDPR Art. 6(1)(a), 9(2)(a); DPDPA s.6) | First-launch notice in plain language; explicit opt-in for health data; stored in `consent_record` with notice version; withdrawal in Settings stops processing and offers deletion |
| Notice (DPDPA s.5) | Itemised notice: what is stored, why, where, rights, contact. Viewable any time in Settings. When the notice changes, the app explains what changed and asks again |
| Purpose limitation | Data used only to show it back to the household and sync between its phones. Usage statistics have their own purpose, consent and storage, and never contain entries |
| Data minimisation | Inventory above; nicknames only; 280-char notes with a hint to avoid medical detail; no attachments |
| Accuracy | Everything is editable |
| Storage limitation | Data kept until the user deletes it. Server change log compacted; soft-deleted rows purged after sync confirms; household deletion removes all server rows |
| Alerts from the partner and family circle (0.17.0) | Sent by push through Expo and Google FCM. The server only sees the table a new row went to (it can't read the row), so the text is fixed and never says what was written. Only with an account and notifications allowed; each group can be turned off, which the server respects |
| Reminders | Scheduled on the phone, no push server. Text on the lock screen stays generic: no visit type, place, vaccine name, baby's name or what was logged. Notes about details never use guilt, are off until a parent says yes, come at most twice a day, never in quiet hours, and stop by themselves after three without an answer |
| Integrity & confidentiality (GDPR Art. 32; DPDPA s.8(5)) | SQLCipher DB, keys in Android Keystore, end-to-end encryption for sync, optional app lock, `allowBackup: false`, no third-party SDKs |
| Privacy by design and default (GDPR Art. 25) | Offline by default; sync is opt-in; most protective settings are default |
| Children (GDPR Art. 8; DPDPA s.9) | Parent is the user and consents for the child; no tracking, behavioural monitoring or targeted ads, ever. Usage statistics contain nothing about the child |
| Accountability (GDPR Art. 5(2), 30) | This document, kept current with every schema change |

---

## 5. User rights

| Right | How |
|---|---|
| Access & portability (GDPR Art. 15, 20; DPDPA s.11) | Settings → **Export all data** (readable JSON) |
| Correction (GDPR Art. 16; DPDPA s.12) | Edit any record in place |
| Erasure (GDPR Art. 17; DPDPA s.12) | Settings → **Delete everything** (phone + cloud copy + sign-in account when sync is on); Backup & partner sync → **Delete the cloud copy**. Without the app: by email, then `reports.delete_account('…')` in Supabase |
| Withdraw consent (GDPR Art. 7(3); DPDPA s.6(4)) | Settings → withdraw; app stops and offers deletion. Usage statistics: one switch in the profile |
| Grievance (DPDPA s.13) | Contact address in the privacy notice, the app (More → Write to us) and the website. Answer within 30 days |
| Nomination (DPDPA s.14) | Partner pairing (invite QR) gives the other parent full access; formal process before public release |

---

## 6. Cross-border transfer and residency

- Without sync: data never leaves the phone.
- With sync (optional, separate consent): end-to-end encrypted data and the sign-in email are stored
  by Supabase in **Mumbai (ap-south-1)**. The server cannot read the family data.
- With usage statistics (optional, separate consent): the anonymous events in §3a go to PostHog in **Frankfurt, Germany**.
- EU users (future): separate EU-region project; Supabase DPA with Standard Contractual Clauses.

---

## 7. Security incident plan

1. **Detect:** Supabase dashboard alerts; user reports.
2. **Contain:** rotate Supabase keys, disable affected accounts.
3. **Assess:** server data is ciphertext only; check whether any household key could be exposed.
4. **Notify:**
   - DPDPA: inform the Data Protection Board and affected users, as the DPDP Rules require
     (initial report without delay, detailed report within 72 hours).
   - GDPR: supervisory authority within 72 hours unless unlikely to cause risk (Art. 33).
     Individuals need not be notified if the data was unreadable to the attacker (Art. 34(3)(a)).
5. **Record:** log the incident here, even if no notification was needed.

---

## 8. Data protection impact assessment (summary)

| Risk | Likelihood | Mitigation | Remaining |
|---|---|---|---|
| Lost/stolen phone | Medium | SQLCipher, Keystore, optional app lock | Low |
| Server breach (sync on) | Low | End-to-end encryption, ciphertext only | Very low |
| Both phones lost | Low | Recovery code + JSON export. The mood journal is not in the cloud copy, so it is lost with its phone | Low |
| Medical misinterpretation | Medium | No interpretation, fixed advice line, sourced templates. Highlights never compare or judge; a day without entries is shown as a gap, not a zero. Nappy colours carry no warning or reassurance | Low |
| Usage statistics reveal a pregnancy or a family | Low | Opt-in, fixed event list checked by tests, random id, no stage or baby events, IP discarded | Low |
| Sensitive text in notes | Medium | 280-char cap + hint; covered by encryption | Low |
| Third-party SDK leakage | — | Only `@supabase/supabase-js` (talks to our own project); no analytics/ads SDKs, statistics use a plain request | None |
| Invite QR photographed | Low | One-time token, 24 h expiry; in-app warning to show it in person only | Low |
| Sign-in email exposed | Low | Used only for codes; delete account from the app; RLS hides other members' data | Low |

Full DPIA to be completed before any public release (GDPR Art. 35).

---

## 9. Pre-release checklist (later, not needed for personal use)

- [ ] Lawyer review of notice, consent flow and this document
- [x] Public privacy policy URL and grievance contact
- [ ] Google Play Data safety form and Health apps declaration
- [x] Medical disclaimer in app and store listing
- [ ] Clinician review of all bundled templates
- [ ] OWASP MASVS L1 self-assessment recorded
- [ ] Full DPIA
- [ ] Decide release countries (limits which laws apply)

---

## 10. Change log

| Date | Change |
|---|---|
| 2026-12-19 | 0.19.0: notice 2026-12-19 (asks for consent again). Delete everything by one parent ends the shared family for everyone; the other parent is told and decides about their own copy. New: leave the family, remove the other parent. The server keeps a note (account, family, deleted or removed) for about 90 days, or until the account is deleted. Optional profile picture, only on the phone, in the encrypted database |
| 2026-12-18 | 0.18.0, buying the Family plan: notice 2026-12-18b (asks for consent again). Google Play payments through RevenueCat (new processor, USA; transfer under its DPA/SCCs, to confirm before the public launch). The server keeps the end date, product and renewal of a purchase; RevenueCat knows the account's random id only |
| 2026-12-18 | 0.17.0, alerts: notice 2026-12-18 (asks for consent again). Push addresses (Expo push token) per phone with groups turned off, deleted on sign-out or with the account; alerts waiting kept ≤ 2 days. New processors for delivery: Expo (push service) and Google Firebase Cloud Messaging. Fixed alert text only |
| 2026-12-17 | 0.15.0, family circle: notice 2026-12-17 (asks for consent again). Up to 6 read-only relatives per Family plan family, each with their own account; parents choose what is shared, end-to-end encrypted with a separate circle key; relatives can send a ❤️ or a blessing; invites by QR or by link with parent approval and a check number. Relatives' names and messages are deleted from the server when they leave. The website gets an invite page with a few lines of in-browser script |
| 2026-12-16 | 0.14.0: notice 2026-12-16 (asks for consent again) and usage notice usage-2026-12-16 (asks again). Suggestions sent from the app: message, type, app version and day, in Supabase Mumbai, readable by the owner, linked to the account if any and deleted with it, kept at most 12 months; email shown only if the sender allows it. Usage statistics now include every screen, time bands, features used and account/plan state; screen names can reveal expecting or baby, so the consent wording says so. Gentle questions on Today ask about backup and statistics, with "Remind me later" and "Don't show again" |
| 2026-12-14 | 0.12.0: contact address, who is responsible, how long data is kept, complaints and "18 or older" added to the notice, still version 2026-12-14 because nothing about the processing changed and 0.11.0 was never released. Public website built from the same text. At most two parents per family, enforced on the server. Unused storage and overlay permissions removed |
| 2026-12-14 | 0.11.0: notice 2026-12-14 (asks for consent again). Plans: the day a trial began, and an owner-only list of people with free access |
| 2026-12-11 | Initial version: v1 personal-use design, no attachments, no task assignment, Supabase E2EE sync planned |
| 2026-12-13 | 0.10.0: notice 2026-12-13b (asks for consent again). Roles, baby names with answers, letters (shared, or phone only), and people to call on the day, including other people's phone numbers |
| 2026-12-13 | 0.9.0: notice 2026-12-13 (asks for consent again). Timers, nap or night, play and care activities, reminders for feeds and medicine, kind notes to add details. All reminders are planned on the phone. Android exact-alarm permission is declared and only used if the parent turns it on |
| 2026-12-12 | 0.8.0: notice 2026-12-12c (asks for consent again). An account (email only) is needed after 5 days; contractions, help numbers, export and deletion stay open without one. Weeks of use per account for 13 months, to count active accounts; not linked to the anonymous statistics. Account can be deleted on its own. **Open point:** requiring an account mainly to count people needs a legal basis that a lawyer should confirm before the app is offered to others (GDPR Art. 5(1)(c) and 6; DPDPA s.6) |
| 2026-12-12 | 0.5.0–0.7.0: notice 2026-12-12b (asks for consent again). Nappy details, baby notes, growth, firsts, on-phone highlights, kicks added later. Optional anonymous usage statistics with separate consent; reverses the earlier "no analytics" decision. No lawyer or doctor has reviewed the app yet, so wording stays neutral and descriptive |
| 2026-12-12 | 0.3.0: notice 2026-12-12 (asks for consent again). Visits, lists, vaccine/test schedules, contractions, baby logs and a phone-only mood journal. Bundled schedules are public information; using them sends nothing |
| 2026-12-11 | 0.2.0: optional backup & partner sync built (email sign-in link, E2EE records, separate consent, cloud erasure) |
| 2026-12-19 | 0.19.0, second part: a parent's own weight, activity, sleep and water, phone-only unless a kind is shared with the partner (off by default, confirmed each time, reversible). Family circle told of the birth now or later. Same notice version 2026-12-19, not published before. **Play Console:** the Data safety form and the Health apps declaration must mention fitness and wellness entries about the parent before this version is released; encrypted in transit, deletable, never shared with third parties |
