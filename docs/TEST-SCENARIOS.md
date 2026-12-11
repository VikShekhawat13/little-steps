# Test scenarios: kick counter release (0.2.0)

Manual checks to run on a real Android phone before the release is used day to day.
Run the **Must** scenarios on every build; **Should** ones when time allows.
Record results in the Notion tracker ("Test scenarios" database) or tick them here.

> Use made-up data while testing. Delete test sessions afterwards (or use **More → Delete everything**
> on a test phone) so trends only show real movements.

## Before you start

- Install the new APK **over** the existing 0.1.x app (don't uninstall), so scenario A1 checks the upgrade.
- Have notifications and app lock in whatever state you normally use.

## A. Install and upgrade

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| A1 | Must | Upgrade keeps your data | Install 0.2.0 over 0.1.x, open the app | No onboarding. Nickname, due date and week shown as before |
| A2 | Should | Fresh install still works | On a second phone (or after Delete everything) go through onboarding | Finishes on Today; Kicks tab works |

## B. Counting session

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| B1 | Must | Start from Kicks tab | Kicks tab → **Start counting** | Counting screen opens; timer starts at 0:00 and ticks |
| B2 | Must | Start from Today | Today → **Count kicks** | Same counting screen opens |
| B3 | Must | Count movements | Tap the big button 3 times, slowly | Count goes 1, 2, 3; a buzz on each tap; ring fills a little each time; "Last: … at <time>" updates |
| B4 | Must | Fast tapping | Tap 10 times as fast as you can | Every tap counted (10 more); no error message |
| B5 | Must | Reaching 10 | Count up to 10 | Success buzz and a "10 movements in X min" message, shown once. You can keep counting past 10 |
| B6 | Should | Type and strength | Pick **Kick** and **Strong**, tap twice; tap **Kick** again to clear it, tap once more | After finishing, the timeline shows two "Kick · Strong" and one plain "Movement" |
| B7 | Must | Undo | Tap twice, then **Undo** once | Count drops by one; "Last movement removed" message. Undo is greyed out at 0 |
| B8 | Must | Pause and resume | **Pause**, wait 1 minute, try tapping, then **Resume** | While paused: timer stops, button greys out, taps are not counted. After resume the timer carries on from where it stopped |
| B9 | Must | Minimise | Tap the ⌄ arrow (or the phone's Back) during a session | Back on Kicks: "Session running" card with live timer. Today's shortcut says RUNNING · RESUME. Tapping either returns to the same session with its count |
| B10 | Must | App closed mid-session | During a session, swipe the app away from Recent apps, then reopen | The session is still running with the same count |
| B11 | Should | Screen stays on | Start a session and don't touch the phone for longer than your screen timeout | Screen does not turn off while the counting screen is open |
| B12 | Must | Finish with nothing counted | Start a session, tap **Finish** without counting | Asks to discard. **Keep counting** stays; **Discard** closes it and nothing is saved |
| B13 | Must | Finish and add details | Count a few, **Finish**, pick a strength, a position and type a note, tap **Done** | "Session saved" screen with movements, counting time and time to reach 10 (or —). After Done, the session is first in Recent sessions with your note |
| B14 | Should | Note length | Type a very long note | Stops at 280 characters; counter shows 280/280 |
| B15 | Should | Edit later | Open a past session, change the strength | **Save changes** is greyed out until something changes; saved change shows in the list |
| B16 | Must | Delete a session | Open a session → **Delete session** → confirm | Gone from the list; the week's numbers and grid drop accordingly |

## C. Single movements (no session)

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| C1 | Must | Quick log | Kicks → **Log one movement** → **Save movement** (no details) | "Movement logged"; shows under Single movements; today's count +1 |
| C2 | Must | Earlier time | Log one with **30 min ago** and **Hiccups** | Listed with a time about 30 minutes ago and 🫧 Hiccups |
| C3 | Should | Edit and delete | Tap a single movement, change the type, save; open again, **Delete movement** | Change is shown; after delete it disappears everywhere |

## D. Last 7 days (trends)

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| D1 | Must | Grid places movements correctly | After B and C, look at Kicks → Last 7 days | Today's row has numbers in the right 3-hour columns (e.g. 9:30 pm → "9p") |
| D2 | Must | Summary line | Read the sparkle line under the grid | "Most movements in the last 7 days were logged between X and Y" matching the darkest column. It never says "normal" or "low" |
| D3 | Should | Totals | Compare the three numbers to what you logged | Movements = all taps + single logs this week; sessions = finished sessions; days logged = days with at least one movement |
| D4 | Should | Help | Tap the **?** next to Last 7 days | Explains how to read the grid |
| D5 | Should | Around midnight | Start a session before midnight and tap a few times after midnight | Taps before midnight land on the first day, taps after midnight on the next day |

## E. Today screen

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| E1 | Must | Today summary | After logging movements, open Today | "N movements logged today · Last one at <time>"; tapping it opens Kicks |
| E2 | Should | Other shortcuts | Tap Time contractions / Add a visit / Hospital bag | Each says it arrives in a later update; nothing breaks |

## F. Guided tips

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| F1 | Should | First-time tips | First visit to Kicks tab and to the counting screen | A short spotlight tour on each; Skip and Next work; doesn't show again |
| F2 | Should | Replay | More → **Show tips again**, revisit Kicks | Tour shows again |

## G. Privacy, safety and offline

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| G1 | Must | Works offline | Turn on Airplane mode and repeat B1–B5 and C1 | Everything works the same |
| G2 | Must | App lock | With app lock on, start a session, leave the app for over 30 s, come back | Asks for fingerprint/PIN; after unlocking the session is intact |
| G3 | Should | Export includes kicks | More → **Export my data**, open the file | Contains `kick_session` and `movement_event` sections with your entries |
| G4 | Should | Delete everything | On a test phone only: More → **Delete everything** | Back to welcome screen; after onboarding again, no kicks remain |
| G5 | Must | Safety message | Look at the bottom of Kicks and of the counting screen | The "If you notice a change in your baby's movements, contact your doctor…" message is visible |

## H. Look and accessibility

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| H1 | Should | Dark mode | More → Appearance → Dark, visit all kick screens | Everything readable; no white flashes or invisible text |
| H2 | Should | Large text | Android Settings → Display → Font size at maximum, open the counting screen | Still usable; Finish and Pause reachable without scrolling issues |
| H3 | Should | Small phone | On the smallest phone you have | Big button, chips and Finish all fit on the counting screen |

## Automated checks (run by the developer on every change)

`npm run typecheck`, `npm run lint` and `npm test` (30 tests) cover:

- duration with pauses, time to reach 10, 7-day grid and busiest time slot (`src/features/kicks`, `src/features/observations`)
- time and date formatting, including midnight and noon (`src/lib/__tests__/dates.test.ts`)
- the write queue that keeps rapid taps from clashing (`src/lib/__tests__/serial.test.ts`)
- pregnancy week maths, ID generation and the sync clock (from 0.1)
