# Setting up Supabase for Little Steps

About 15 minutes, once. You do every step yourself in your own browser. Nobody else needs your
Supabase password, and no secret key ever goes into the app or this repository.

What you'll end up with: a free Supabase project in Mumbai that stores only **encrypted** family
data plus the parents' sign-in emails, and two values (URL + publishable key) for the app build.

---

## Step 1: Create the account and organization

1. Go to **https://supabase.com** → **Start your project** → sign up (GitHub sign-in is easiest).
2. When asked to create an organization:

   | Field | Value |
   |---|---|
   | Name | `Little Steps` |
   | Type | `Personal` |
   | Plan | `Free – $0/month` |

## Step 2: Create the project

**New project**, then:

| Field | Value | Why |
|---|---|---|
| Organization | `Little Steps` | |
| Project name | `little-steps` | |
| Database password | **Generate a password** → save it in your password manager | Needed only for direct database access. The app never uses it |
| Region | **South Asia (Mumbai)** (`ap-south-1`) | Data stays in India (DPDPA); closest to you |
| Security options | Keep defaults (Data API on, "Use public schema" on) | The app talks to the Data API |

Click **Create new project** and wait ~2 minutes until it shows as healthy.

> **Already made tables?** If you created your own `profiles` / data tables earlier, either create
> this fresh project instead (simplest), or delete those tables first (Table Editor → table → ⋯ →
> Delete). The app does **not** use per-feature tables on the server on purpose: every row is
> stored encrypted in one `records` table, so the server can never read health data.

## Step 3: Create the schema

1. Left sidebar → **SQL Editor** → **New query**.
2. Open [`supabase/migrations/20261211000001_init.sql`](../supabase/migrations/20261211000001_init.sql)
   from this repo, copy **all** of it, paste it in, and click **Run**.
3. You should see *Success. No rows returned*.
4. Check: **Table Editor** shows `households`, `household_members`, `household_invites` and
   `records`, each with a **RLS enabled** label.

## Step 4: Email sign-in with a link

The app signs you in with a link in an email: tap it on your phone and the app opens, signed in.
Supabase's **default** email templates already do this, so there is nothing to edit there
(editing templates needs your own email sender, which you don't need).

1. **Sign-in settings**: Authentication → **CONFIGURATION → Sign In / Providers**
   (https://supabase.com/dashboard/project/_/auth/providers).
   - **Allow new users to sign up**: on for now (keep it on).
   - Click **Email**: *Enable Email provider* on, *Confirm email* on. Save.
   - Phone, Anonymous and all social providers: leave **off**.
2. **Allow the app's link**: Authentication → **CONFIGURATION → URL Configuration**
   (https://supabase.com/dashboard/project/_/auth/url-configuration).
   - **Site URL**: `littlesteps://auth-callback` → Save.
   - **Redirect URLs** → *Add URL* → `littlesteps://auth-callback` → Save.

> **Email delivery:** Supabase's built-in sender only delivers to members of your Supabase team, at most
> two emails an hour. It is **not** enough for your partner or anyone else. Connect your own sender:
> [ACCOUNTS-SETUP.md](ACCOUNTS-SETUP.md), step 3.
>
> **If a link says it has expired straight away**, your email provider may be "pre-opening" links
> to scan them. Put a code in the email as well: [ACCOUNTS-SETUP.md](ACCOUNTS-SETUP.md), step 4.

## Step 5: Copy the two app values

**Project Settings → API Keys** (or the **Connect** button at the top):

| Value | Where to find it | Example |
|---|---|---|
| Project URL | Project Settings → Data API → *Project URL* | `https://abcdefghijkl.supabase.co` |
| Publishable key | Project Settings → API Keys → *Publishable key* (`sb_publishable_…`). On older dashboards: the `anon` `public` key | `sb_publishable_…` |

**Do not copy** the *Secret key* / `service_role` key. It bypasses all security and is never needed.

## Step 6: Give the values to the app

**For local development** (the browser preview / dev server), in the project folder:

1. Copy `.env.example` to `.env.local` (this file is git-ignored).
2. Fill in the two values.

**For the APK built by EAS**, run these in the project folder (paste your own values):

```powershell
npx -y eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value "https://YOUR-REF.supabase.co" --visibility plaintext
```

```powershell
npx -y eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "sb_publishable_YOUR_KEY" --visibility plaintext
```

Values starting with `EXPO_PUBLIC_` are built into the app, which is intended for these two.

## Step 7: Accounts (from 0.8.0)

Everyone gets an account, so **Allow new users to sign up** stays **on**. Do the steps in
[ACCOUNTS-SETUP.md](ACCOUNTS-SETUP.md): the accounts tables, an email sender, the email text and your numbers.

## Step 8: Alerts from the partner and family circle (from 0.17.0)

Without these steps the app works the same, only without these alerts. Keys and files stay out of this repo
and out of chats: you add them yourself.

1. **SQL:** run `supabase/migrations/20261218000001_push.sql` in the SQL editor, once.
2. **Function:** Supabase → Edge Functions → Deploy a new function → via editor. Name it `family-alerts`,
   paste `supabase/functions/family-alerts/index.ts`, and turn **Verify JWT** off (the function checks the
   sign-in itself). Deploy.
3. **Firebase:** at console.firebase.google.com create a project (Analytics not needed), add an Android app
   with the package name from `app.json` (`android.package`), and download `google-services.json`.
   - Add it to EAS as a file variable, in the environments you build with (the GitHub build uses `preview`):
     `npx eas-cli@latest env:create --environment preview --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json`
   - Keep a copy in the project folder for local builds; `.gitignore` keeps it out of the repo.
4. **FCM key for Expo:** Firebase → Project settings → Service accounts → Generate new private key. Upload it
   with `npx eas-cli@latest credentials` → Android → production → Google Service Account → FCM V1. Then delete
   the downloaded key file from your computer; it is a secret.
5. **Optional:** Expo's "enhanced push security" (expo.dev → Access tokens). If you turn it on, add the token
   as the secret `EXPO_ACCESS_TOKEN` under Edge Functions → Secrets.
6. Build a new APK. Expo Go can't get push alerts.

Cost: Expo push and FCM are free. Each upload with news calls the function once (5 seconds after the last
change); Supabase Free includes 500,000 calls a month.

## Step 9: Leaving, removing and deleting a family (from 0.19.0)

Run `supabase/migrations/20261219000001_leave_family.sql` in the SQL editor, once. Run it **before** installing 0.19.0.
Without it the app keeps working, but Leave this family and Remove partner show an error, and the other phone
isn't told when a family was deleted.

## Keeping it healthy

- **Pausing:** free projects pause after 7 days without any activity. Daily use of the app keeps it
  awake; if it pauses, open the dashboard and click **Restore**. Phones keep working offline
  meanwhile and catch up afterwards.
- **Backups:** the free plan has no automatic backups. The real copies are on the phones; use
  Profile → Export my data now and then, and keep the recovery code safe.
- **What the server can see:** sign-in emails, which family each email belongs to, how many rows
  exist and when they changed. It cannot see nicknames, dates, kicks or notes.
- **Deleting:** in the app, Backup & partner sync → *Delete the cloud copy* removes the family's
  data; Profile → *Delete everything* also removes the sign-in account. To remove everything at once,
  Project Settings → General → **Delete project**.
- **Data Processing Agreement:** Supabase's DPA applies automatically to all projects
  (https://supabase.com/legal/dpa). Note it in your records (docs/PRIVACY.md §2 lists Supabase as
  the processor).
