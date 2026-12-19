# Test scenarios (0.11.0)

Manual checks to run on a real Android phone before the release is used day to day.
Run the **Must** scenarios on every build; **Should** ones when time allows.
Record results in the Notion tracker ("Test scenarios" database) or tick them here.

> Use made-up data while testing. Delete test sessions afterwards (or use **Profile → Delete everything**
> on a test phone) so trends only show real movements.

## Before you start

- Install the new APK **over** the existing app, on both phones (don't uninstall), so scenario A1 checks the upgrade.
- Have notifications and app lock in whatever state you normally use.
- For section I you need both phones, both parents' email inboxes, and the Supabase project set up
  ([SUPABASE-SETUP.md](SUPABASE-SETUP.md)).

## A. Install and upgrade

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| A1 | Must | Upgrade keeps your data | Install the new version over the old one, open the app | The privacy page explains what changed and asks you to agree once. Then Today, with the nickname, due date, week and kicks as before |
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
| E2 | Should | Other shortcuts | Tap Time contractions / Add a visit / Hospital bag | Opens the contraction timer, a new visit, and the hospital bag list |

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
| G3 | Should | Export includes kicks | Profile → **Export my data**, open the file | Contains `kick_session` and `movement_event` sections with your entries |
| G4 | Should | Delete everything | On a test phone only: Profile → **Delete everything** | Back to welcome screen; after onboarding again, no kicks remain |
| G5 | Must | Safety message | Look at the bottom of Kicks and of the counting screen | The "If you notice a change in your baby's movements, contact your doctor…" message is visible |

## H. Look and accessibility

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| H1 | Should | Dark mode | Profile → Light or dark → Dark, visit all kick screens | Everything readable; no white flashes or invisible text |
| H2 | Should | Large text | Android Settings → Display → Font size at maximum, open the counting screen | Still usable; Finish and Pause reachable without scrolling issues |
| H3 | Should | Small phone | On the smallest phone you have | Big button, chips and Finish all fit on the counting screen |

## I. Backup & partner sync

Phone A = the phone that already has your family; phone B = your partner's phone.

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| I1 | Must | Sync is off until you choose | Upgrade phone A, open More | "Backup & partner sync" row says Off. Nothing has been sent anywhere |
| I2 | Must | Sign in with the email link | Profile → Backup & partner sync → enter email → Email me a sign-in link → open the email **on the same phone** → tap the link | App opens, shows "Signing you in…", then the "Turn on sync" screen with "Signed in as …" |
| I3 | Should | Used or old link | Tap the same link a second time (or one older than an hour) | "Couldn't sign you in… Ask for a new link" with a Back button; Send again works after 60 s |
| I4 | Must | Separate consent | On "Turn on sync", read the 5 points | "Turn on sync" button stays disabled until the checkbox is ticked |
| I5 | Must | Turn on and recovery code | Tick, Turn on sync (fingerprint if app lock is on) | Recovery code shown (14 groups). Write it down. Status "Sync is on", 0 changes waiting |
| I6 | Must | Server can't read data | In the Supabase dashboard, Table Editor → records | Rows exist, `payload` is unreadable text starting `v1.`; no nickname, dates or notes visible anywhere |
| I7 | Must | Invite partner | Phone A: Invite partner | QR code shown with expiry time and "show in person" warning |
| I8 | Must | Partner joins at onboarding | Phone B: fresh install → privacy → family step → "Partner already set up?" → sign in with partner's email → (after the link: "I already have a family here") → scan A's QR | Lands on Today with the same nickname, due date and kick history as A |
| I9 | Must | Changes flow both ways | Log a kick on A; wait ~5 s; open Kicks on B (or Sync now). Then edit a note on B | B shows A's kick; A shows B's note after its next sync (open the app or Sync now) |
| I10 | Must | Works offline | Airplane mode on A, log 3 kicks, then reconnect and open the app | "3 changes waiting" while offline; after reconnecting they reach B |
| I11 | Should | Same item edited on both | Offline on both, change the same session's note differently, then go online on both | Both phones end up with the same note (the later edit) |
| I12 | Should | Invite only works once | Scan the same QR on a third device (or again after joining) | "This invite is invalid or has expired" |
| I13 | Should | Not-an-invite QR | Scan any other QR code | "That isn't a Little Steps invite…" and nothing changes |
| I14 | Should | Restore with recovery code | On a spare phone: onboarding → join → sign in with A's email → Recovery code tab → type the code | Family data downloads. A wrong code says it doesn't match |
| I15 | Must | Delete the cloud copy | Phone A: Backup & partner sync → Delete the cloud copy → confirm | Data stays on both phones. Supabase `records` is empty. B shows the "cloud copy was deleted" message on its next sync |
| I16 | Must | Delete everything while synced | Turn sync back on, then Profile → Delete everything | Phone wiped to onboarding; cloud copy and A's sign-in user gone in the dashboard (Authentication → Users) |
| I17 | Should | Delete everything offline | Airplane mode, sync on, Delete everything | "Couldn't delete the cloud copy… Nothing was deleted" and the data is still there |
| I18 | Should | Camera permission | First scan on B, deny the camera | Explanation and "Allow camera" button; no crash |

## J. Themes

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| J1 | Must | Upgrade keeps your look | Install over the old version | App looks the same as before (Classic) until you choose another theme |
| J2 | Must | Switch theme | Profile → Theme → Little Jungle, then Crayon Box, then Classic | Whole app changes at once. Choice is still there after closing and reopening the app |
| J3 | Should | Jungle reacts | Little Jungle → Today: tap each elephant, then a plant | Elephants hop and say something new; plants sway and say when the next one grows |
| J4 | Should | Crayon Box colours | Crayon Box → Today: tap the house a few times, then a dashed drawing | House changes colour and keeps it after a restart; the dashed one says when you can colour it |
| J5 | Should | The path | Tap each stop on the path | Shows the name, week and date. The last stop is your due date |
| J6 | Must | Counting in each theme | Count 12 movements in Jungle and in Crayon Box, tapping fast | Every tap counts and buzzes; the animation never slows it down; Undo removes the last one |
| J7 | Should | Each phone its own theme | With sync on, choose different themes on the two phones | Each phone keeps its own |
| J8 | Should | No animations | Android Settings → Accessibility → Remove animations, reopen the app | Scenes stay still; taps still work |

## K. Contraction timer

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| K1 | Must | Time a few | Today → Time contractions: start, stop, wait, start, stop | Each shows how long it lasted and the time since the one before |
| K2 | Must | Survives closing | Start one, force-close the app, reopen | Still running with the right time |
| K3 | Should | Fix a mistake | Delete one from the list | List and averages update |

## L. Doctor visits

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| L1 | Must | Add a visit | Calendar → Add a visit; pick type, date, time, place | Shows in Calendar and on Today |
| L2 | Must | Reminder arrives | Add a visit about 70 minutes away with a 1-hour reminder, lock the phone | A reminder within a few minutes of the hour. It doesn't name the visit type or place |
| L3 | Must | Change or delete | Move that visit to another day, or delete it | No reminder at the old time |
| L4 | Should | Questions | Add two questions, tick one | Ticks stay; unticked ones are easy to find |

## M. Lists

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| M1 | Must | Ready-made list | Lists → add Hospital bag; tick, add, edit and delete items | Progress updates and stays after a restart |
| M2 | Should | Shopping totals | Baby arrival essentials: set quantity and price, tick some | Total and amount bought are right |
| M4 | Must | Buying tips | Baby arrival essentials → tap Baby shampoo, then Feeding bottles | Shampoo: what to look for, several brands A to Z, and the note to do your own research and ask the doctor. Bottles: tip and note, no brands |
| M5 | Should | New ideas | If you added this list in 0.3.0, open it in 0.4.0 | A button offers the new items once. Your ticks, prices and deletions stay |
| M3 | Should | Your own list | Make, rename and delete a list | Asks before deleting |

## N. Vaccines & tests

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| N1 | Must | Pregnancy lists | Calendar → Vaccines & tests → add both lists | Dates match your weeks. Compare with your doctor's plan |
| N2 | Must | Tick and correct | Tick one, open it, change the date done | Saved; no place to enter a result |
| N3 | Must | Baby lists | After P1, add National (UIP) and Recommended (IAP) | Every item is tagged; birth doses are dated from the birth date |
| N4 | Should | Corrected birth date | Change the birth date in Profile → your family | Suggested dates move with it; dates you picked yourself don't |

## P. Baby is here

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| P1 | Must | Add baby | Profile → your family → Baby is here (use a test date) | Today shows baby's age; Kicks becomes Baby; kick history is kept |
| P2 | Must | One-tap log | Baby tab: feed, nappy, start and stop sleep, medicine | Each appears at the right time under today |
| P3 | Must | Sleep survives closing | Start sleep, force-close, reopen | Still asleep, with the right length |
| P4 | Should | Edit and history | Change a feed's time and minutes; open See all | Saved; filters work |
| P5 | Should | Undo | Remove the test baby | Asks first, then pregnancy mode returns |

## Q. Mood journal and help

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| Q1 | Must | Stays on this phone | Sync on: save an entry on phone A, Sync now on both | It never shows on phone B |
| Q2 | Should | Call buttons | Help numbers → tap one | The dialler opens with the number filled in; it doesn't call by itself |

## R. Sync of the new features

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| R1 | Must | New data reaches the other phone | Both on 0.3.0: add a visit, tick a list item, log a feed on A; Sync now on B | All three appear on B |
| R2 | Must | One phone updates first | Update A only, add a visit, then update B and open it | The visit appears on B after the update |
| R3 | Should | Reminders on both | Add a visit on A, sync B, lock both | Both phones remind |

## S. New parents

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| S1 | Must | Update keeps everything | Install over 0.4.0 without uninstalling, on both phones | Notice asks again; all entries are still there |
| S2 | Must | Start with a baby | Fresh install → Our baby is here → name, birth date, vaccine list | Today shows baby; vaccine dates start at the birth date; no due date is asked |
| S3 | Must | Nappy details | Baby → Nappy + → Both → colour, texture, amount | Shown in today's list and under For the doctor |
| S4 | Should | Notes, growth, firsts | Add a temperature, a weight and a first smile, then edit and delete one | Lists, line and doctor summary follow |
| S5 | Should | Typing slip | Temperature 98.6 with °C; weight 50 | Asks to check the number |
| S6 | Must | Hide the pregnancy view | Profile → family → Hide the pregnancy view; later Show it again | Weeks and kicks disappear without loss, then return; same on the partner's phone |

## T. Highlights

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| T1 | Must | Week card | Log for a few days, open the card on Today | Numbers match the history; missing days are called missing notes |
| T2 | Should | Month and trends | Switch to Month and Trends | Dash instead of zero on days without entries; nothing says good, low or normal |
| T3 | Should | Weekly note | Reminders on → Highlights → Tell me when a week is ready | One note at 7 pm on the day after the week ends, without baby's name |

## U. Adding and correcting later

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| U1 | Must | Nappy details later | Tap Dirty, later tap that row, change time and add colour | One entry, new time; today's counts, trends and doctor summary follow |
| U2 | Must | Yesterday's nappy | Nappy + → yesterday's date | Counts yesterday, not today |
| U3 | Must | Past kick session | Kicks → Add a past session → 8, yesterday evening, 30 min | History says "Added later"; 7-day grid shows it at that time |
| U4 | Must | Correct a session | Open it → Change time or number | Old day empties, new day fills |
| U5 | Should | Missed taps | Open a tapped session → add 3 missed ones | Total goes up by 3; tap times stay |
| U6 | Should | One movement, other time | Log one movement → Another time | Saved at that time; editing it moves it |

## V. Usage statistics

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| V1 | Must | Off by default | Fresh install, leave the box empty, use the app | More shows the switch off; nothing arrives in PostHog |
| V2 | Must | On | Turn it on, open Lists, put the app in the background | `screen_viewed` arrives within a minute, without name, date or IP |
| V3 | Must | Off again | Turn it off, use the app | Nothing new arrives |
| V4 | Should | Offline | Turn it on, flight mode, open Lists, go online and reopen | The event arrives later with its original time |

## W. Accounts

Do [ACCOUNTS-SETUP.md](ACCOUNTS-SETUP.md) first. To skip the wait, set the phone's date 6 days ahead, reopen the app, and set it back afterwards.

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| W1 | Must | Update from 0.7.0 | Install over it, agree to the notice | All entries there; More says 5 more days |
| W2 | Must | Sign in with the link | Profile → Create your free account → an email outside your Supabase team → tap the link on the phone | "You're signed in" with your email |
| W3 | Must | Sign in with the code | Same, but read the email on another device and type the code | Signed in |
| W4 | Must | After 5 days | Not signed in, date 6 days ahead, reopen | The app asks to sign in. Contractions (while pregnant), help numbers, export and delete still open |
| W5 | Must | Nothing is interrupted | Start the contraction timer or a kick session, put the app away, date 6 days ahead, return | The timer or session is still there |
| W6 | Must | Email doesn't work | On the sign-in screen: flight mode, ask for a link, then Continue for today | The app opens; asks again the next day |
| W7 | Must | Signed in and offline | Sign in, close the app, flight mode, wait over an hour, open | The app opens normally |
| W8 | Must | Partner | Sign in on phone B with another email → Join my partner → scan the QR | Same family on both |
| W9 | Must | Delete the account | Profile → Your account → Delete my account | Data still on the phone; the email is gone from Supabase → Authentication → Users |
| W11 | Must | Sign up at first start | Fresh install → agree → enter your email → tap the link | "You're signed in", then Set up my family. No 5-day notice afterwards |
| W12 | Must | Try it first | Fresh install → agree → Try it for 5 days first | Setup continues without an email; More says 5 more days |
| W10 | Should | Numbers | `select * from reports.overview` | Registered and active go up after W2; down after W9 |

## X. Baby tracking, timers and kind notes

Install the same version on both phones first. 0.8.0 does not know activities.

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| X1 | Must | Feed timer | Eat → Left, wait, Stop left | Saved with its length; "Last: Left breast" is shown |
| X2 | Must | Switch sides | Left running → Right | Left ends, Right runs |
| X3 | Must | Side by side | Tummy time running → Bottle | Bottle saved, tummy time still runs |
| X4 | Must | Closed app | Start sleep, close the app, reopen later | Timer shows the full time |
| X5 | Must | Other phone stops it | Phone A starts sleep, sync, phone B taps Woke up | Ended on both |
| X6 | Must | Undo | Tap Wet → Undo | Gone from today, counts and strip |
| X7 | Must | Forgotten timer | Leave Left running for over 1.5 hours → Stop | Asks if that is right; "Change the time" opens the entry |
| X8 | Must | Nap or night | Sleep at 2 pm and at 9 pm | "Nap" and "Night sleep"; can be changed in the entry |
| X9 | Must | Details later | Tap Dirty → Add details / That's all | Form opens / the offer goes away for good |
| X10 | Must | Kind note | Say yes to notes, log a bottle, wait 45 min | One note without baby's name or what was logged; a tap opens that entry |
| X11 | Must | Details added early | As X10, but add details before | No note |
| X12 | Must | Night | Log at 2 am | No note at night; "Good morning" when quiet time ends |
| X13 | Must | Feed reminder | Baby reminders → 2 h, log a feed | Comes 2 h after the feed began; a new feed moves it |
| X14 | Must | Medicine reminder | Log a medicine with 4 h | Comes after 4 h, not if the same medicine is logged again |
| X15 | Should | Notes left alone | Ignore three notes | They stop; the switch says "Taking a break" |
| X16 | Should | Own activity | Play → Name your own → Singing | Singing has its own button |
| X17 | Should | Exact times | Baby reminders → Come at the exact minute | Phone settings open; the row is gone after allowing |
| X18 | Should | Day strip | Log a few things | Colours appear at the right time; a sleep over midnight starts at the left edge |

## Y. Expecting together: roles, names, letters, ready for the day

Install the same version on both phones first. Y4 to Y9 need no sync unless it says so.

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| Y1 | Must | Choose a role | Today → Who's using this phone? → Dad-to-be | Ready for the day comes first; the question is gone |
| Y2 | Must | Skip and change | Skip, then Profile → Who are you? → Mom-to-be | Kicks come first on Today |
| Y3 | Must | Same parent, new phone | Join the family on another phone, pick a role that is taken → Yes, it's me | Earlier names and letters say "you" |
| Y4 | Must | Suggest and answer on one phone | Names together → suggest Tara → Hand over → swipe right | Hearts meet, vibration, "You both love Tara" |
| Y5 | Must | Swipes | Swipe up; swipe left; a short swipe | Maybe; Not this one; the card springs back. The page does not scroll under the card |
| Y6 | Must | Buttons do the same | Answer three names with the buttons | Same lists as with swipes |
| Y7 | Must | Two phones | Phone A suggests, sync, phone B answers Love it, sync, open Names on A | Today says "something new for you two"; A sees the match once |
| Y8 | Must | Change an answer | Our list → a name → another answer | Moves to the other group |
| Y9 | Must | Same name twice | Suggest "tara" when Tara is on the list | Own: already on your list. The partner's: it is a match |
| Y10 | Should | Maybe comes back | Answer Maybe, set the date 8 days ahead, reopen | The card is back |
| Y11 | Must | Private letter | Write a letter, Only me, sync | Not on the other phone; in the export |
| Y12 | Must | Share it, then take it back | Open it → Both of us → sync; then Only me → sync | Appears on phone B; disappears again |
| Y13 | Must | Call the hospital | Ready for the day → add the hospital's number → Call | The dialler opens with the number; nothing is called by itself |
| Y14 | Must | Open without an account | Date 6 days ahead, not signed in | Ready for the day still opens |
| Y15 | Must | Hidden with the pregnancy view | Family → Hide the pregnancy view | No roles, names, letters or ready rows; back when shown again |
| Y16 | Must | After the birth | Add the baby | More says Mom, Dad or Parent; names and letters are still there |
| Y17 | Should | Animations off | Phone setting "Remove animations" | No flying cards; answers still work |

## Z. Plans and free access

Z1–Z6 need the plans script in Supabase. Z7–Z12 need a build with `EXPO_PUBLIC_PLAN_LIMITS=on`.

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| Z1 | Must | Nothing is closed | Profile → Your plan, no gift | "Everything is open"; names, months, trends and themes all work |
| Z2 | Must | Give access | `give_access` with your own email, open Your plan | "Family plan, a gift" |
| Z3 | Must | The partner has it too | Partner's phone in the same family → Your plan | Also a gift |
| Z4 | Must | Take it back | `take_back`, open Your plan | "Everything is open" |
| Z5 | Should | With an end date | Give access until today | Says until today; gone tomorrow |
| Z6 | Must | Offline | With a gift, flight mode, restart | Still the Family plan |
| Z7 | Must | Sixth name | Suggest 6 names as one parent | The sixth shows the Family plan; what you typed is still there |
| Z8 | Must | A place comes back | Partner answers "Not for me" to one, try again | The name is added |
| Z9 | Must | Older weeks | Baby of 3 weeks or more: Highlights → Earlier, twice | Last week opens; the one before shows the Family plan. Baby history shows everything |
| Z10 | Must | First two weeks | Baby of 1 week: Month and Trends | Open |
| Z11 | Must | 30 days | Your plan → Try it for 30 days | Everything opens, on both phones; it can't be started again |
| Z12 | Must | Never in the way | Contractions, kicks, Ready for the day, export, without the plan | No mention of a plan |

## AA. Ready for the store (0.12.0)

AA4 needs the two-parents script in Supabase, AA5 an account with a password (see ACCOUNTS-SETUP.md).

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| AA1 | Gate | Update keeps everything | Install 0.12.0 over the app you have | All entries are still there; the icon is two baby footprints |
| AA2 | Must | Write to us | More → Write to us | Your email app opens with the address and the version, nothing about you |
| AA3 | Must | Privacy page | Profile → Privacy & consent → Open this notice as a web page | The page opens with the same text |
| AA4 | Must | No third parent | With both parents in the family, scan an invite with a third account | "This family already has two parents." |
| AA5 | Must | Sign in with a password | Your account → "Given a password to sign in? Use it here" | Signed in. A wrong password says the two don't match |
| AA6 | Should | Reminder icon | Wait for any reminder | Two small footprints, not a grey square |

## AB. Screen styles (0.13.0)

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| AB1 | Gate | Kick counter, Little steps | Start counting, tap anywhere on the path 3 times | 3 footprints fill in, the count says 3, Undo takes the last one away |
| AB2 | Must | Contractions, Breathe with it | Tap the circle, wait 10 seconds, tap again | The circle grows for 4 s and shrinks for 6 s; the hill and the bar appear |
| AB3 | Must | Baby, Living tiles | Tap Sleep, then Left, then Wet | Night sky with a timer; Left fills with colour; Wet saved with Undo |
| AB4 | Must | Mood, Inner weather | Tap a sky, write a word, Save | The sky at the top changes; the entry shows the same sky |
| AB5 | Must | Change a style | Profile → Screen styles → pick the other style for each screen | Still water, See the rhythm, the day as a clock, a soft shape. Nothing logged changes |
| AB6 | Must | Closed without a plan | With limits on and no plan, open Screen styles | The other style says "In the Family plan" and opens the plan page |
| AB7 | Should | Kept after a plan ends | Choose another style, then let the plan end | The chosen style stays |
| AB8 | Should | Remove animations | Turn on the phone's remove animations setting | Nothing moves; everything still works |

## AC. New family or join (0.13.2)

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| AC1 | Gate | Start a new family | Fresh install → privacy → Start our family here | Sign up or try it first, then the family questions, then Today |
| AC2 | Gate | Join a partner | Second phone: fresh install → privacy → Join my partner → email link → scan the invite | No trial offer and no family questions; the shared family opens with the partner's plan |
| AC3 | Must | Email link while joining | On AC2, open the email link | The app comes back to Join your partner, signed in, at the scan step |
| AC4 | Must | New phone | Fresh install → privacy → Moving to a new phone? | Join opens on Recovery code |
| AC5 | Should | Changed mind | Join my partner → Start a new family instead | Back on the choice screen |

## AD. Usage statistics, suggestions and gentle questions (0.14.0)

AD3–AD5 need `20261216000001_suggestions.sql` in Supabase. AD6–AD8 need a PostHog key in the build.

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| AD1 | Gate | Asked again after the update | Install 0.14.0 over 0.13.x | The changed privacy notice is shown once; then Today opens with everything still there |
| AD2 | Gate | Suggest an idea | More → Suggest an idea → An idea → write a line → Send | "Thank you"; it shows as Sent below; it appears in `reports.suggestion_list` |
| AD3 | Must | Offline | Airplane mode → send a suggestion → turn internet on → reopen the app | It shows "Waiting for internet", then Sent |
| AD4 | Must | Email only if allowed | Signed in: send one with "You may email me" and one without | Only the first shows the email in `suggestion_list` |
| AD5 | Should | Without an account | During the 5-day trial, send a suggestion | It arrives, with no email |
| AD6 | Gate | Statistics question | Statistics off → close and reopen the app (not right after setup) → open Today | The card "Help us make Little Steps better" with Yes / Remind me later / Don't show again |
| AD7 | Must | Later and never | Tap Remind me later; reopen. Then Don't show again | Gone for 7 days; never again after Don't show again |
| AD8 | Must | What is sent | Turn statistics on, open the kick counter for 40 s, go to Lists, put the app in the background | PostHog shows `screen_left` kick_counter s30_2m, `screen_viewed` lists, `session_ended`, each with `account` and `plan`, and nothing typed |
| AD9 | Must | Backup question | Sync off, from the second day | "Keep your entries safe … we can't read it"; Turn on backup opens Backup & partner sync |
| AD11 | Gate | Keyboard never covers the text box | Type in a box low on the screen: Suggest an idea, a visit note, a list item, a baby note | The screen moves up and what you type stays visible above the keyboard; the button at the bottom sits above it; the tab bar hides while typing |
| AD10 | Should | One at a time | Sync off and statistics off | Only one question shows; the other comes after it is answered |

## AE. Each parent their own, and the QA fixes (0.15.0)

AE1–AE5 need two phones and sync. Install over 0.14.0; don't uninstall. (These were planned as 0.14.1 and ship in 0.15.0.)

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| AE1 | Gate | Dad joins and is himself | Mom's phone: Invite partner. Dad's new phone: Join my partner → sign in → agree → scan | Camera fits on the screen without scrolling. After the scan: "Welcome to the family" asks his name, who he is, reminders and app lock. Today greets him by his own name, not Mom's |
| AE2 | Gate | Not merged by mistake | On Dad's phone, tap Mom-to-be on the "Who are you?" step | "Your family already has a Mom-to-be." with **No, someone else** as the main button; it doesn't merge unless "Yes, that's me" is tapped |
| AE3 | Gate | Joining from More doesn't wipe without asking | A phone with its own entries: Profile → Backup & partner sync → join → scan | "Replace what's on this phone?" with Export a copy first, Join and replace, Cancel. Cancel keeps everything; the same code can be scanned again |
| AE4 | Must | Reminders for the joiner | Dad turns on reminders on the welcome step; Mom adds a visit for tomorrow | Dad gets the reminder too |
| AE5 | Must | Baby-stage family | Join a family whose baby is here | The welcome step asks who you are as Mom, Dad or Parent |
| AE6 | Gate | Phones set up before 0.15.0 | Install 0.15.0 over 0.14.0 | Today shows "About you" once: name and (if not chosen) who you are. Skip hides it. The greeting uses the name; Profile → Who are you shows and changes it |
| AE7 | Must | Family nickname | New family → "Tell us a little" | The field is "Your family's nickname", e.g. Team Bump; the next step asks your own name |
| AE8 | Must | One question at a time | Fresh install, finish setup | Today shows "About you" and no statistics card; the statistics card comes on a later app start |
| AE9 | Must | Visits in the past | Add a visit after 10:00 | It starts tomorrow at 10:00. Set it for later today with "1 day" before: "no reminder will come" shows. A visit earlier than an hour ago isn't the "Next visit" or on Today |
| AE10 | Should | Skip all tips | Tap "Skip all tips" on any tip | No tips on other screens; More → Show tips again brings them back |
| AE11 | Should | Invite with sync off | Profile → Backup & partner sync off → open Invite partner | "First turn on Backup & partner sync" with a Turn on sync button, no error |
| AE12 | Should | Wording | Visit → Questions to ask; Lists → Hospital bag; sign-in screens | Placeholder "e.g. When is the next scan?"; "mom" not "mum"; the reviewer password is a small link |

## AF. Family circle (0.15.0)

Needs the three family circle SQL files run (docs/ACCOUNTS-SETUP.md), sync on for the parents, and a second phone for the
relative (a phone of your own or a tester's, with its own email address). AF1–AF4 are the core; do them first.

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| AF1 | Gate | Turn it on | Mom: Profile → Family circle. If there's no plan yet, start the trial there | "In your circle · 0 of 6", the invite buttons, "What they see" with all extras off, and Love and blessings on |
| AF2 | Gate | Join in person | Mom: Show a QR code. Relative's phone: fresh install → I'm family → privacy → sign in → Nani + first name → Scan their code | The relative sees the family screen with the week (or baby's age) and nothing else. On Mom's and Dad's phones, after a sync: "Nani (Sushila)" in the circle |
| AF3 | Gate | Join from afar | Mom: Send an invite link, over WhatsApp. Relative: open the link in Chrome → Open in Little Steps → sign in, who you are → Ask to join | The relative sees a 4-digit number and "Waiting for them to let you in". Mom sees the request under "Waiting for you" with the same number. Let them in → within about 20 seconds the relative's phone opens the family screen |
| AF4 | Gate | Choose what they see | Mom turns on Next visit and Firsts; adds a first. Relative pulls down or reopens | The next visit (day and kind) and the first appear. Turn Firsts off again → it disappears on the relative's phone after the next sync |
| AF5 | Gate | Never shared | Mom logs kicks, a contraction, a mood entry, a private letter and a baby-name suggestion | Nothing of these on the relative's phone, whatever is ticked |
| AF6 | Gate | Love | Relative: Send a ❤️, then a blessing | Mom's Today: "Love from your family" with both; Dad's too after sync. Seen hides the card; Profile → Family circle → Love from family lists them; Hide removes one from both parents' phones |
| AF7 | Must | Blessings off | Mom turns off Love and blessings | The relative's card says the parents turned off messages; sending is refused |
| AF8 | Gate | Remove someone | Mom: tap a relative in the circle → remove | They see "You're no longer in this circle" with what they had; new things Mom shares don't reach them. Their name and messages disappear from the server; the other relatives still update |
| AF9 | Must | Leave | Relative: More → Leave this family circle | The family is gone from their phone; Mom's circle no longer lists them after a refresh |
| AF10 | Must | Plan ends | Let the trial run out (or take back a gift) | The relative sees "Updates are paused" with what they had; parents keep using the app; turning the plan back on resumes updates |
| AF11 | Must | Two relatives | Add a second relative; both send blessings | Each relative sees only their own messages under "You sent", never the other's |
| AF12 | Must | Six at most | Try to let in a 7th person | Refused: "Your family circle already has six people." |
| AF13 | Should | Link on the wrong phone | Open an invite link on Mom's phone, and on a laptop | Mom's phone: "This invite is for family"; laptop: "Open this link on your Android phone" |
| AF14 | Should | Old or cut-off link | Open a link after 2 days, and one with its end cut off | Expired: "This invite is invalid or has expired" in the app. Cut off: the website says the link isn't complete |
| AF15 | Should | One more family | Relative: More → Follow one more family → join a second family | Both families show, with Family 1 / Family 2 to switch |
| AF16 | Must | Privacy notice | Install over 0.14.0 | The app asks to agree to the new notice once; it has a Family circle section. The relative's phone shows the same notice at first start |
| AF17 | Must | Delete a relative's account | Relative: More → Delete my account | Their phone starts fresh; the family keeps going; their name leaves the parents' circle list |

## AG. Notifications you can answer, and "Needs you" (0.16.0)

Buttons only work on a phone. Install over 0.15.0; don't uninstall. App lock off unless the step says so. For quick tests,
set a visit or diary time a few minutes ahead.

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| AG1 | Gate | Choose once | Phone set up before 0.16.0: open Today the next day | "Needs you" shows "New: reminders you can answer". **Turn on suggested** turns reminders on; **Choose myself** opens Profile → Notifications; **Done** hides it and the night diary stays off |
| AG2 | Must | Notifications screen | Profile → Notifications | Reminders switch, four groups, Night diary with a time, kick count (pregnancy only), monthly letter and firsts, "Time for a copy" (backup off only) |
| AG3 | Must | Night diary from the notification | Set the diary 2 min ahead. When it comes, **Write a line**, type, send. Close the app first for a second try | The line is in the mood journal, with the app open or closed. The notification goes away |
| AG4 | Must | Question before a visit | Add a visit 3 days ahead; wait for "Anything to ask?" (7 pm) or set a visit reminder. **Add a question** | The question is on the visit |
| AG5 | Must | After a visit | Two hours after a visit: **Add a note** | The note is added below the visit's note |
| AG6 | Must | Feed | Baby reminders → feed reminder; log a feed; when the reminder comes, **Log feed now** | A feed, given the same way as the last, is logged; "In 30 min" brings it back in 30 minutes |
| AG7 | Must | Medicine | Log a medicine with "Remind me again"; when it comes, **Given** | The same medicine and dose are logged now, and the next reminder is set from it |
| AG8 | Should | Vaccine due | On a due day at 6 pm: **Mark as done** | The item is done in Calendar. **Remind me tomorrow** brings it back at 9 am |
| AG9 | Should | Long sleep | Start a sleep timer in the morning; 4 hours later **Woke up** | The timer stops. Nothing comes for a sleep that passes 4 hours in quiet hours |
| AG10 | Must | App lock | Turn app lock on, then wait for any reminder | No buttons; a tap opens the app behind the lock |
| AG11 | Must | Lock screen | Look at any reminder on the lock screen | No name, baby name, medicine or visit kind; the content shows only after unlocking |
| AG12 | Should | Groups | Turn off "Daily diary" | No diary, letter or firsts reminders; the others still come. Android's own app notification settings list the same groups |
| AG13 | Should | Diary pauses itself | Leave three diary notes alone | It stops; "Needs you" offers to turn it back on |
| AG14 | Must | Needs you | A visit today, something due, a medicine reminder that came, a name from the partner, love from family | Each shows with one button and Done; today's things first; more than three shows "See all"; Done hides it on this phone only |
| AG15 | Gate | Trial on sign-up | New phone: Start our family here → the account screen | "30 days of Family, free" card. Sign up with a new email: Today says "You have 30 days of Family"; Profile → Your plan shows the trial |
| AG16 | Must | No trial when joining | Second parent joins with a new email; a relative joins the family circle with a new email | Neither starts a trial; the family keeps the first one's end date |
| AG17 | Must | Signing in again | On a new phone, sign in to an account older than a day that never had a trial | No trial starts by itself; the plan screen still offers it |
| AG18 | Should | Countdown | With 7 days or fewer left | "Your Family trial ends in N days" with **Keep Family**; Done hides it for today. A notification 2 days before at 11 am. Neither within 14 days after the birth |

## AH. Alerts from the partner and family circle (0.17.0)

Needs the Step 8 setup in SUPABASE-SETUP.md, two phones in one family, and an APK (not Expo Go).

| # | Priority | What | Steps | Expected |
|---|---|---|---|---|
| AH1 | Gate | Name idea | Phone A adds a baby name; phone B is closed | Within a minute B gets "A new name idea"; tapping opens Names. The name itself is not in the alert |
| AH2 | Must | Letter and visit | A writes a shared letter, then adds a visit | B gets "A new letter" and "A new visit". A private letter sends nothing |
| AH3 | Must | Not too many | A adds 5 names in 2 minutes | B gets one alert, not five |
| AH4 | Must | Edits are quiet | A edits a name, logs a feed, counts kicks | No alert on B |
| AH5 | Must | Turned off | B turns off Partner in Profile → Notifications; A adds a name | No alert on B. Turn it on again: the next one comes |
| AH6 | Must | Family circle | A relative sends love; someone opens an invite link and asks to join | Both parents get "Love from your family" / "Someone asked to join" |
| AH7 | Should | Relatives | A parent shares something new with the circle twice in a day | The relative gets "News from the family" once that day |
| AH8 | Must | Sign out | B signs out; A adds a name | No alert on B |
| AH9 | Must | Lock screen | With the phone locked | The alert shows only "Little Steps" until unlocked (private on the lock screen) |
| AH10 | Should | No Firebase | A build without google-services.json | The app works; no alerts, no errors |

## AI. Buying the Family plan (0.18.0)

Needs docs/PAYMENTS-SETUP.md done, `EXPO_PUBLIC_PLAN_LIMITS=on`, the app installed from the closed test, and
a license tester's Google account (test purchases are free).

| # | Priority | What | Steps | Expected |
|---|---|---|---|---|
| AI1 | Gate | Price | Free plan → Profile → Your plan | "₹499 for the first year, then ₹999 a year", in Google Play's format |
| AI2 | Gate | Buy | Get the Family plan → pay in Google's sheet | "Thank you!", the plan screen says "You have the Family plan", relatives and names open |
| AI3 | Must | Whole family | Look at the partner's phone | "Your partner bought it", the plan is open there too, no buy button |
| AI4 | Must | Cancel the sheet | Open the sheet and close it | Nothing changes, no error |
| AI5 | Must | Restore | Same account on another phone: I already bought it | The plan shows as bought |
| AI6 | Must | Manage | Manage in Google Play → cancel | Back in the app later: "won't renew", the plan stays open until its end |
| AI7 | Should | Renewal | Leave a test subscription to renew (about 30 minutes) | Still open after the first end date |
| AI9 | Gate | Comparison | Free plan: add a 6th name, open last month's highlights, tap a Family look, open Family circle | Each opens the Free vs Family sheet with its own headline; "Not now" goes back |
| AI10 | Must | More | Free plan, or during the trial → More | The Family card is the first thing under "More"; tapping it opens the comparison |
| AI11 | Should | Today | Free plan, 3+ days after first use | "Free or Family?" in Needs you; Done hides it for 14 days. Never in the 14 days after a birth |
| AI12 | Must | Trial ended | Let a trial end, open Today | The comparison opens once by itself ("Your Family trial has ended"), not again after closing |
| AI8 | Should | Ended | Let a cancelled test subscription end | Back to Free after the 3 extra days; nothing deleted |

## AJ. Family, sessions, lists and profile (0.19.0)

AJ1–AJ8 need `20261219000001_leave_family.sql` in Supabase and two phones with **made-up data**.

| ID | Priority | Scenario | Steps | Expected |
|---|---|---|---|---|
| AJ1 | Gate | Upgrade | Install 0.19.0 over 0.18.0 (don't uninstall) | Everything is still there; the notice explains what is new and asks once |
| AJ2 | Gate | Delete everything asks clearly | Phone A, sharing: Profile → Delete everything | "…for the entire family?" with Cancel and Proceed. Cancel changes nothing |
| AJ3 | Gate | The other parent decides | A: Proceed. Open B with internet | B says the shared family was deleted: keep, keep and back up again, export, or delete. Nothing was deleted on B by itself |
| AJ4 | Gate | The code works again | On B: Keep it and back it up again → turn on the backup → Profile → Partner → Invite partner | A QR code appears; phone A can join with it |
| AJ5 | Gate | Leave and come back | B: Profile → Partner → Leave this family | B goes to the start and can join again by code. A keeps everything |
| AJ6 | Gate | Remove partner | A: Profile → Partner → Remove partner. Then open B | B says it is no longer in the family; its copy stays. A can invite again |
| AJ7 | Must | Last parent | Alone in the family: Profile → Partner | Invite is offered; no Leave button |
| AJ8 | Must | Remove a relative | Profile → Family circle | A Remove button on each person |
| AJ9 | Gate | Scan | Join as a partner, and as a relative | One button opens the camera on the full screen, frame in the upper part; it closes by itself after the scan. Back and ✕ close it |
| AJ10 | Must | Code first | Invite partner; Family circle → Show a QR code | The code is at the top, readable without scrolling |
| AJ11 | Gate | Forgotten session | Start counting, tap 2 or 3 times, close the app for 15+ minutes, open it | The session has ended at the last tap. Continue counting goes on without the gap |
| AJ12 | Must | Still counting? | Keep the counting screen open for 15 minutes without a tap | The question appears; Yes keeps it going, no answer ends it after 5 more |
| AJ13 | Must | Finish | Count, then Finish | Save, Discard and Cancel. Discard with movements asks once more |
| AJ14 | Must | Contraction left on | Start the contraction timer, come back after 15+ minutes | "The timer was left on": choose a length or delete it |
| AJ15 | Gate | Ready-made list | Lists → a ready-made list: delete one, open ⓘ, set a number, add an item → Add this to My lists | It is under My lists as you left it, and gone from Ready-made lists |
| AJ16 | Must | Edit a kept list | Change, delete (Undo), add, rename, delete the list | All work; a deleted list is offered again as ready-made |
| AJ17 | Gate | Profile | Tap the picture on every tab | Profile with Your family, Look, Preferences, Your data. More is short |
| AJ18 | Must | Picture | Profile → Change → a photo, then an emoji, then remove | It shows top left on every tab, only on this phone. No photo permission is asked |

## AK. New tabs, your own entries, trends and Little Sky (0.19.0)

Update **both parents' phones** before AK5 to AK8.

| # | Priority | What | How | Expected |
|---|---|---|---|---|
| AK1 | Gate | Tabs while expecting | Open the app | Today, Pregnancy, Organise, More. Kicks come first on Pregnancy |
| AK2 | Gate | Organise | Tap Visits, Vaccines, Lists | All three open, with what was there before |
| AK3 | Must | Old reminders | Tap a visit, shopping or kick reminder planned before the update | It opens the right place |
| AK4 | Must | Hidden pregnancy | Profile → Your family → hide the pregnancy view | Second tab is Journal; nothing mentions a pregnancy |
| AK5 | Gate | Baby is here | Profile → Baby is here (or Today from week 34), choose Later for the circle | Both parents' phones change to 5 tabs after syncing. A relative still sees the pregnancy |
| AK6 | Gate | Tell them | Today → Tell them baby is here | The relative sees baby's name and age after their next sync |
| AK7 | Gate | Switch back | Profile → Back to the pregnancy view | Both phones are back at 4 tabs; nothing was deleted |
| AK8 | Gate | And again | Profile → Baby is here | Baby and every entry are back |
| AK9 | Gate | Private by default | Add weight, activity, sleep, water and a mood. Look at the partner's phone | The partner sees none of it |
| AK10 | Gate | Share one kind | What I share → Sleep on. Partner: My trends | The partner can pick you and sees sleep only. A relative sees nothing |
| AK11 | Gate | Stop sharing | Switch Sleep off, sync both | It is gone on the partner's phone, still on yours |
| AK12 | Must | Mom or Dad tab | With a baby, on both phones | Titled by role; pumping first for mom, paperwork first for dad; both open everything |
| AK13 | Must | Trends | Pregnancy, Baby and My trends, with and without the Family plan | This week is free. A day without entries is a gap, never zero |
| AK14 | Must | Little Sky | Profile → Theme → Little Sky, then add a letter or a glass of water | One more star. Tap the moon and the heart |
| AK15 | Must | Sunrise | Little Sky, baby is here, in the daytime | The sun rises once; lanterns instead of stars. After 19:00 it is night |
| AK16 | Must | Journey so far | Baby here: Mom or Dad tab → See the whole journey | Pregnancy chapters, the birth, then baby's months up to today, without gaps. Tap a visit, letter or first: it opens |
| AK17 | Gate | Journey is private | Note a mood on phone A, open Journey so far on phone B | B never sees A's mood or numbers. No words from the journal or letters on either phone |
| AK18 | Must | Journey on the free plan | Free plan, after the first weeks | All moments are there; the line over time and the totals need Family |

## Automated checks (run by the developer on every change)

`npm run typecheck`, `npm run lint` and `npm test` cover:

- duration with pauses, time to reach 10, 7-day grid and busiest time slot (`src/features/kicks`, `src/features/observations`)
- time and date formatting, including midnight and noon (`src/lib/__tests__/dates.test.ts`)
- the write queue that keeps rapid taps from clashing (`src/lib/__tests__/serial.test.ts`)
- theme colours are readable, the path ends on the due date, and scenes grow on schedule (`src/theme`, `src/components/looks`)
- the upgrade from older databases, and that the journal never enters the sync queue (`src/db/__tests__/m1.test.ts`)
- ready-made lists and schedules: unique entries, valid dates, sources present (`src/content`)
- contraction, baby-log and shopping totals, and the reminder plan (`src/features/*/__tests__`)
- new-parent flows, growth, corrections and kicks added later, against a real database (`src/db/__tests__/parent.test.ts`)
- baby timers, details later, and feed and medicine reminders, against a real database (`src/db/__tests__/tracking.test.ts`)
- roles, names, letters and people to call, against a real database (`src/db/__tests__/together.test.ts`)
- plans: what is free, the end of a trial or gift, five names, offline and odd answers (`src/features/plan`)
- weekly ideas: no health advice, nothing about boy or girl, every week has one (`src/content`)
- kind notes: at most two a day, never in quiet hours, and wording that never says forgot or missing (`src/features/reminders`)
- highlights never judge, gaps stay gaps, look-ahead dates (`src/features/highlights`)
- usage statistics: nothing without consent, only listed events, offline queue, opt-out (`src/features/analytics`)
- sessions that end by themselves, and ready-made lists changed before they are added, against a real database (`src/db/__tests__/sessionsAndLists.test.ts`)
- a shared family that was deleted or left, seen from the other phone (`src/sync/__tests__/account.test.ts`)
- private entries stay out of sync, sharing and unsharing, switching to baby mode and back, held news (`src/db/__tests__/stages.test.ts`)
- a parent's trends: gaps stay gaps, moods are never averaged (`src/features/me`)
- pregnancy week maths, ID generation and the sync clock (from 0.1)
