# Setting up PostHog for Little Steps

About 15 minutes, once. You do every step in your own browser and editor. Never paste the key into a chat,
an issue or a commit.

What you'll end up with: a free PostHog project in the EU that counts how the app is used, without knowing who
uses it. What may be sent is fixed in `src/features/analytics/events.ts` and explained in
[PRIVACY.md](PRIVACY.md) §3a.

PostHog moves its menus now and then. If a name below differs, use the search in PostHog.

---

## Step 1: Create the account (EU)

1. Open **https://eu.posthog.com/signup**. Check that the address starts with `eu.`: the region can't be changed afterwards.
2. Sign up with your own email. Organization `Little Steps`, project `little-steps`.
3. Choose the **free** plan and don't add a card. Without a card it simply stops counting at the free limit
   (1 million events a month).
4. It may offer to install something in an app or website. Skip that: the app already has its own code.

## Step 2: Make it private, before any event arrives

| Where | What | Why |
|---|---|---|
| Settings → Project → General → **IP data capture configuration** | Discard the IP address | The app's privacy notice promises this. EU organizations normally start this way; check it |
| [Transformations](https://eu.posthog.com/data-management/transformations) → **GeoIP** | Switch it off | No city or country. The app also asks for this with every event |
| [posthog.com/dpa](https://posthog.com/dpa) | Fill in and sign the data processing agreement | Needed under GDPR before other families use the app. Can wait while it's only you |

Session replay, autocapture, surveys and heatmaps don't apply: the app doesn't contain PostHog's SDK.

## Step 3: Put the project key on your computer

1. In PostHog: **Settings → Project**, find **Project token** (also called project API key) and copy it. It usually starts with `phc_`.
   It can only send events, not read them. Never use a *personal* API key.
2. Open `.env.local` in the project folder and add two lines:

   ```
   EXPO_PUBLIC_POSTHOG_KEY=your project token
   EXPO_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com
   ```

3. Save. Git ignores this file, so the key stays on your computer.

## Step 4: Check the link

```powershell
npm run posthog:check
```

It sends one test event named `setup_check` and prints no keys. In PostHog open **Activity**: the event should
appear within a minute or so. Open it and check there is **no IP address, city or country**.

## Step 5: Give the key to the APK build

The build runs on Expo's servers and can't see `.env.local`. Run this in your own terminal. It asks for the value,
so the key doesn't end up in your command history:

```powershell
npx -y eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_POSTHOG_KEY --visibility plaintext
```

The address needs no extra step, because the app uses the EU one by default. Check the names with:

```powershell
npx -y eas-cli@latest env:list --environment preview
```

This prints the values too, so don't share its output.

## Step 6: After the new APK is installed

1. In the app: **Profile → Share anonymous usage statistics** → on. Each phone decides for itself.
2. Open Today, Lists and Calendar, then leave the app. Events are sent about 15 seconds after the first one, or when you leave the app.
3. In PostHog → **Activity** you should see `screen_viewed`, `screen_left` and `feature_used` events, each with `account` and `plan`.

Nothing is sent from the browser preview or Expo Go. Only real builds count.

---

## How to use it

### What each event means

| Event | Sent when | Extra detail |
|---|---|---|
| `app_opened` | The app starts, or returns after 30 minutes | |
| `session_ended` | The app goes to the background | `time` (band), `screens` (how many, as a band) |
| `screen_viewed` | Any screen opens (also when the app comes back to it) | `screen`, such as today, kick_counter, baby_day, settings pages. Unknown paths are `other` |
| `screen_left` | Another screen opens, or the app goes to the background | `screen`, `time`: under_10s, s10_30, s30_2m, m2_10, over_10m |
| `feature_used` | Something is saved or started | `feature` and `action`, e.g. kicks / started, contractions / timed, visit / saved, lists / item_added, journal / saved, names / suggested, baby / logged |
| `onboarding_path` | The first-run choice | `path`: new, join, restore |
| `setup_finished` | Setup is complete | |
| `nudge` | A question on Today is shown or answered | `nudge`: sync, usage, suggest. `answer`: shown, yes, later, never |
| `suggestion_sent` | Suggest an idea is sent | `kind`: idea, problem, love |
| `visit_saved`, `list_opened` | Older events, still sent | |
| `look_changed`, `screen_style_changed`, `setting_changed` | A theme, screen style, app lock or reminders change | `look`, `screen`, `style`, `setting`, `on` |
| `sync_turned_on`, `partner_joined`, `export_made`, `tips_replayed` | | |

Every event also has:
- `account`: none (a build without accounts), trial, signed_in, needed (the trial is over and sign-in is due)
- `plan`: free, family_trial, family_gift, family
- `trial_day`: 1–5, only while `account` is trial
- `app_version` and `platform`

### The Little Steps dashboard (0.14.0)

**Product analytics → New insight**, then **Add to dashboard** → `Little Steps`. Set the date range to *Last 30 days*.

1. **Phones each week, by account.** Trends · `app_opened` · *Unique users* · weekly · breakdown `account`. Trial against signed-up use.
2. **Which features are used.** Trends · `feature_used` · *Total count* · breakdown `feature`, then a second breakdown `action`. Shown as a *Table*.
3. **Most-used screens.** Trends · `screen_viewed` · *Unique users* · breakdown `screen` · *Table*.
4. **Time on each screen.** Trends · `screen_left` · *Total count* · breakdown `screen`, then `time` · *Table*. Many over_10m on a screen means it holds people; many under_10s means they leave fast.
5. **How long a visit lasts.** Trends · `session_ended` · breakdown `time` · *Pie*.
6. **First run.** Funnel · `onboarding_path` → `setup_finished` (or `partner_joined`) · breakdown `path`. Where new families drop off.
7. **Trial to account.** Funnel · `app_opened` with `account = trial` → `app_opened` with `account = signed_in`, within 14 days.
8. **Answers to the questions on Today.** Trends · `nudge` · breakdown `nudge`, then `answer` · *Table*.

Filter out `platform = setup-script` if you send more test events.

### Reading the numbers honestly

- They count **phones that agreed**, not families and not installs. The real number is higher.
- "Unique users" are random ids. Reinstalling, or switching the statistics off and on, makes a new one.
- With two phones, charts only prove that it works. Patterns mean something from a few dozen phones.
- *Lifecycle* charts, cohorts and person filters don't work with anonymous events.
- Screen names can show whether a phone is used while expecting or with a baby. Use that only in totals, and never try to pick out one phone.
- Times are bands, not seconds, on purpose.

### Adding an event later

1. Ask: is it about how the **app** is used, not about the family or the baby? Never add what a parent typed or recorded, or what and when something happened to the baby.
2. Add it to `events.ts` (both the type and the list), then call `track('…')`.
3. Update the notice and PRIVACY.md §3a if it is a new *kind* of information, and bump the notice version.

## If something doesn't work

| Problem | Try |
|---|---|
| The check says it was sent, but nothing shows | The key belongs to another project or to the US region. Copy it again from the EU project |
| The switch isn't in the profile | That APK was built before step 5. Build again |
| Events from the phone are missing | Switch on? Online? Put the app in the background once |
| A key leaked | Settings → Project → reset the token, then repeat steps 3 and 5 and build again |
