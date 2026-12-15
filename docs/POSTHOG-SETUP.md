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

1. In the app: **More → Share anonymous usage statistics** → on. Each phone decides for itself.
2. Open Today, Lists and Calendar, then leave the app. Events are sent about 15 seconds after the first one, or when you leave the app.
3. In PostHog → **Activity** you should see `screen_viewed` events.

Nothing is sent from the browser preview or Expo Go. Only real builds count.

---

## How to use it

### What each event means

| Event | Sent when | Extra detail |
|---|---|---|
| `app_opened` | The app starts, or returns after 30 minutes | |
| `setup_finished` | Setup is complete | |
| `screen_viewed` | One of four tabs is opened | `screen`: today, calendar, lists, more |
| `visit_saved`, `list_opened` | A visit is added, a list is opened | |
| `look_changed` | Another theme is chosen | `look` |
| `screen_style_changed` | Another style is chosen for one of four screens | `screen`, `style` |
| `setting_changed` | App lock or reminders are switched | `setting`, `on` |
| `sync_turned_on`, `partner_joined` | Pairing steps | |
| `export_made`, `tips_replayed` | | |

Every event also has `app_version` and `platform`.

### Your first three charts

Click **Product analytics → New insight**. It starts as a *Trends* chart.

1. **Phones using the app each week.** Event `app_opened`, change *Total count* to **Unique users**, group by week.
2. **Which tabs are used.** Event `screen_viewed`, *Total count*, **Add breakdown** → `screen`.
3. **Which version people have.** Event `app_opened`, *Unique users*, breakdown → `app_version`.

Save each one and choose **Add to dashboard** → new dashboard `Little Steps`. That page is then all you need to open.

Filter out `platform = setup-script` if you send more test events.

### Reading the numbers honestly

- They count **phones that agreed**, not families and not installs. The real number is higher.
- "Unique users" are random ids. Reinstalling, or switching the statistics off and on, makes a new one.
- With two phones, charts only prove that it works. Patterns mean something from a few dozen phones.
- *Lifecycle* charts, cohorts and person filters don't work with anonymous events.
- It can't tell how many families are expecting or have a baby. That is on purpose.

### Adding an event later

1. Ask: is it about the **app**, not about the family or the baby? If not, don't add it.
2. Add it to `events.ts` (both the type and the list), then call `track('…')`.
3. Update the notice and PRIVACY.md §3a if it is a new *kind* of information, and bump the notice version.

## If something doesn't work

| Problem | Try |
|---|---|
| The check says it was sent, but nothing shows | The key belongs to another project or to the US region. Copy it again from the EU project |
| The switch isn't in More | That APK was built before step 5. Build again |
| Events from the phone are missing | Switch on? Online? Put the app in the background once |
| A key leaked | Settings → Project → reset the token, then repeat steps 3 and 5 and build again |
