# QA report: Little Steps 0.14.0 (16 Dec 2026)

Tested on a fresh install in the web preview (375 × 812 phone size), plus a code review of the parts the browser can't run (QR join, sync).
No fixes made yet.

## High

| # | Area | Bug | Where |
|---|---|---|---|
| H1 | Join | The second parent sees the first parent's name. "What should we call you?" in setup is saved as the **family** nickname, which is shared, and Today greets everyone with it ("Good afternoon, Priya"). More → Your family also shows it as the family's title. | `onboarding/family.tsx`, `(tabs)/index.tsx`, `BabyToday.tsx`, `QuietToday.tsx`, `more.tsx` |
| H2 | Join | The QR camera is below the fold. Five blocks come before it (title, invite card, the long sync notice, signed-in card and checkbox, heading, switch and hint), and the camera is a full-width square. | `sync/JoinFlow.tsx`, `sync/QrScanner.tsx` |
| H3 | Join (from More) | A phone that already has entries **loses them the moment the QR is scanned**. A small card warns about this, but there's no confirm step and no "export first" offer. That matters if both parents started separately and one then joins the other. | `settings/join.tsx`, `sync/store.ts` `adopt()` → `clearSyncedData()` |

## Medium

| # | Area | Bug | Where |
|---|---|---|---|
| M1 | Join | The joining parent skips the "Almost there" step, so **reminders stay off** without them knowing (default `false`). Visits their partner adds never remind them. They also never see the app lock offer, the choice of look, or the "not medical advice" reminder. | `_layout.tsx` gate; `onboarding/finish.tsx`; settings default |
| M2 | Join | The joining parent is never asked who they are during setup. "Who's using this phone?" is a card under the usage nudge on the pregnancy Today, and **doesn't exist on the baby Today**, so in baby mode they're only asked if they find More → Who are you. | `features/today/expecting.tsx` `RoleCard`, `BabyToday.tsx` |
| M3 | Roles | Picking the role the partner already has asks "Your family already has a Mom-to-be. Is that you?". Tapping "Yes, it's me" merges this phone into the partner's person: their names and letters count as the partner's, and the 5-name limit is shared. Easy to tap by mistake. | `people/RolePicker.tsx`, `people/repo.ts` |
| M4 | First run | The first Today asks three things at once: the tips tour, the usage-statistics card (seconds after the person left it unticked on the privacy screen), and the role card. | `(tabs)/index.tsx`, `today/nudgeRules.ts` |

## Low

| # | Area | Bug |
|---|---|---|
| L1 | Sign-in | "I was given a password" is a full-size button on every sign-in screen. It's only for the Google reviewer, and confuses everyone else. |
| L2 | Visits | A visit earlier today still shows as "Next visit: Today, 10:00 am" in Calendar and under "Today and coming up" after its time has passed. |
| L3 | Visits | A new visit defaults to 10:00 today even when that's already past. "Reminder a day before" is saved for a visit today, with no hint that it can never fire. |
| L4 | Tips | "Skip tips" skips only the current screen, and tips start again on each of the 14 or so screens. |
| L5 | Invite | With sync off, the invite screen shows "Turn on sync first." as plain text, with no button to go there, and still shows "Make a new code". |
| L6 | Wording | The Hospital bag list says "mum" ("For mum, baby…", "Going-home clothes for mum"); the rest of the app says "Mom". |
| L7 | Wording | "Baby is here" says "Congratulations, both of you", which assumes two parents. |
| L8 | Check | More showed "Little Steps 0.8.0" in the web preview, though the app config says 0.14.0 (probably the preview's cache). Check the version line on the phone. |

## Checked and working

- **First run:** welcome, privacy (the required tick gates Continue), the "Starting fresh, or joining?" screen, the 5-day trial, family details, "Almost there", and Today.
- **Kick counter:** start, tap, finish, the saved summary and timeline.
- **Visits and calendar:** adding a visit, questions to ask, the Visits and Vaccines & tests tabs, and adding the 9 pregnancy tests with their dates.
- **Lists:** adding a ready-made list and opening it.
- **Other screens:** names, letters (only me / both), the mood journal, Ready for the day, and the contraction timer.
- **More and settings:** More, Family & due date, Who are you, Your plan, Backup & sync, Invite, and Join.
- **Baby mode:** "Baby is here" switches to baby mode, adds "Home after birth", and the Kicks tab becomes Baby. Logging a feed shows it on the Baby screen.
- **Console:** no errors from the app.

## Not covered here: needs two phones

- QR scan and join end to end, email sign-in, and live sync between two phones.
- Notifications, app lock, the keyboard (test AD11), export file sharing, and Delete everything with sync on (including what the partner's phone shows afterwards).

## Status in 0.15.0 (planned as 0.14.1)

All 16 issues are fixed: the 15 above, plus the visit-question placeholder ("Can my partner stay overnight?" is now "When is the next scan?"). Test scenarios AE1–AE12 in TEST-SCENARIOS.md cover them.
L8 was the local preview's build cache, not the app: a clean build reads the version in app.json.
Checked in the browser preview: About you during setup and on Today, the greeting, the family nickname, one question at a time, visit times and reminders, Skip all tips, the invite screen with sync off, the placeholder and the reviewer link.
Still for two phones: AE1–AE5 (signed-in join layout, QR join, the replace confirm, the role question, reminders for the joining parent).
