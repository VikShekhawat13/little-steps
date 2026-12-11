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
   - **Allow new users to sign up**: on for now (turn off in Step 7).
   - Click **Email**: *Enable Email provider* on, *Confirm email* on. Save.
   - Phone, Anonymous and all social providers: leave **off**.
2. **Allow the app's link**: Authentication → **CONFIGURATION → URL Configuration**
   (https://supabase.com/dashboard/project/_/auth/url-configuration).
   - **Site URL**: `littlesteps://auth-callback` → Save.
   - **Redirect URLs** → *Add URL* → `littlesteps://auth-callback` → Save.

> **Email delivery:** Supabase's built-in sender is for small use and only sends a few emails per
> hour. That's enough for two parents. If an email doesn't arrive, wait a few minutes and check
> spam.
>
> **If a link says it has expired straight away**, your email provider may be "pre-opening" links
> to scan them. Ask for a new link and tap it quickly; if it keeps happening, connect your own email
> sender (Authentication → Emails → SMTP Settings) and switch the app back to 6-digit codes.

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

## Step 7: After both parents have signed in

1. **Authentication → Sign In / Providers → Allow new users to sign up: off.**
   Now nobody else can create an account in your project, even if they find the URL.
2. **Authentication → Users** should list exactly your two emails.

## Keeping it healthy

- **Pausing:** free projects pause after 7 days without any activity. Daily use of the app keeps it
  awake; if it pauses, open the dashboard and click **Restore**. Phones keep working offline
  meanwhile and catch up afterwards.
- **Backups:** the free plan has no automatic backups. The real copies are on the phones; use
  More → Export my data now and then, and keep the recovery code safe.
- **What the server can see:** sign-in emails, which family each email belongs to, how many rows
  exist and when they changed. It cannot see nicknames, dates, kicks or notes.
- **Deleting:** in the app, Backup & partner sync → *Delete the cloud copy* removes the family's
  data; More → *Delete everything* also removes the sign-in account. To remove everything at once,
  Project Settings → General → **Delete project**.
- **Data Processing Agreement:** Supabase's DPA applies automatically to all projects
  (https://supabase.com/legal/dpa). Note it in your records (docs/PRIVACY.md §2 lists Supabase as
  the processor).
