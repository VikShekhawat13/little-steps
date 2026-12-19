# Setting up accounts (0.8.0)

About 20 minutes, once, in your own browser. Do it **before** building 0.8.0. Type passwords and keys only into
Supabase or your email provider, never into a chat, an issue or a commit.

What you'll end up with: sign-in emails that reach everyone, and a page of numbers that shows how many people
registered and how many still use the app.

If you skip this, nobody is locked out: when the email can't be sent, the app offers *Continue for today*.

---

## Step 1: Add the accounts tables

1. Supabase → your project → **SQL Editor** → **New query**.
2. Paste all of [`supabase/migrations/20261212000001_accounts.sql`](../supabase/migrations/20261212000001_accounts.sql) and click **Run**.
   It should say *Success. No rows returned*. Run it only once.

It doesn't touch the families and backups that are already there.

## Step 2: Let people sign up

**Authentication → Sign In / Providers → Allow new users to sign up: on.** (An earlier version of the
Supabase guide told you to turn this off. With accounts it must be on.)

## Step 3: Connect an email sender

Supabase's own sender only delivers to members of your Supabase team, two emails an hour
([source](https://supabase.com/docs/guides/auth/auth-smtp)). Pick one:

| | Good for | Needs | Limit |
|---|---|---|---|
| **A. A Gmail account** | Testing with family and friends | A new Gmail address for the app, with 2-Step Verification | About 500 emails a day |
| **B. Resend** | Strangers, and the Play Store | Your own domain (costs a little per year) | Free: 100 a day, 3,000 a month |

Start with A. Switch to B before other families use the app: it looks more trustworthy and lands in spam less often.

**A. Gmail**

1. Create a new Gmail account just for the app. People will see this address as the sender.
2. In that Google account: turn on **2-Step Verification**, then create an **app password**
   (https://myaccount.google.com/apppasswords). Google recommends app passwords only where nothing better works,
   which is why this account should be used for nothing else.
3. Supabase → **Authentication → Emails → SMTP Settings** → *Enable custom SMTP*:

   | Field | Value |
   |---|---|
   | Sender email | the new Gmail address |
   | Sender name | Little Steps |
   | Host | `smtp.gmail.com` |
   | Port | `465` |
   | Username | the new Gmail address |
   | Password | the app password, without spaces |

**B. Resend**: add your domain at resend.com, create an API key for sending only, and use host `smtp.resend.com`,
port `465`, username `resend`, and the key as the password.

Then check **Authentication → Rate Limits**: 30 emails an hour is the usual start with your own sender. Raise it
when you need to.

## Step 4: Put a code in the emails

Some email apps open links by themselves to check them, which uses the link up. The app therefore also accepts a
code. Supabase → **Authentication → Emails → Templates**. Use the same text in **both** *Confirm sign up* (first
time) and *Magic link or OTP* (every time after that):

Subject: `Your Little Steps sign-in`

```html
<h2>Little Steps</h2>
<p>On the phone with the app, tap:</p>
<p><a href="{{ .ConfirmationURL }}">Sign in to Little Steps</a></p>
<p>Or type this code in the app:</p>
<p style="font-size:28px;letter-spacing:4px"><b>{{ .Token }}</b></p>
<p>It works once, for one hour. If you didn't ask for it, you can ignore this email.</p>
```

## Step 5: Forget addresses that were never confirmed

The privacy notice promises this. In the SQL Editor, run once:

```sql
create extension if not exists pg_cron;
select cron.schedule('forget-unfinished-sign-ups', '17 3 * * 1', 'select reports.forget_unfinished_sign_ups()');
```

It runs every Monday at 03:17 UTC.

## Step 6: Try it

1. Build and install 0.8.0. In the app: **Profile → Create your free account**.
2. Enter an email that is **not** in your Supabase team. The email should arrive within a minute or two.
3. Tap the link on the phone, or type the code. You should see *You're signed in*.

---

## Free access for family and friends

From 0.11.0 you can give people the Family plan without payment. First run
[`supabase/migrations/20261214000001_plans.sql`](../supabase/migrations/20261214000001_plans.sql) once, the same way as step 1.

Then, in the SQL Editor, change the example and **Run**:

```sql
select reports.give_access('cousin@example.com', 'cousin');                -- no end
select reports.give_access('friend@example.com', 'friend', '2027-12-31');  -- until and including this day
select reports.take_back('cousin@example.com');                            -- take it back
select * from reports.gift_list;                                           -- who has it, and whether they use it
```

- Use the email they sign in with. It also works before they have signed up.
- It covers their whole family. The app notices when it is opened with internet, or straight away under **Profile → Your plan**.
- Running `give_access` again for the same address changes the end date.
- **Ask people before you add them.** Being on this list suggests a pregnancy or a baby. Never put the list in a file, a chat or a commit.
- Somebody who deletes their account is taken off the list too.

Delete addresses that nobody signed up with after 90 days, as the privacy notice promises. Run once (needs step 5):

```sql
select cron.schedule('forget-unused-gifts', '23 3 * * 1', 'select reports.forget_unused_gifts()');
```

How many families are trying the plan: `select * from reports.trials;`

---

## Suggestions from the app (0.14.0)

Run [`supabase/migrations/20261216000001_suggestions.sql`](../supabase/migrations/20261216000001_suggestions.sql) once,
the same way as step 1. Until you do, the app keeps suggestions on the phone and sends them later.

Read them in the SQL Editor, or in **Table Editor** → schema `reports` → `suggestions`:

```sql
select * from reports.suggestion_list;                                        -- newest first; email only if they allowed it
update reports.suggestions set status = 'planned', owner_note = 'In 0.15' where id = 12;   -- new, planned, done, wont_do
select status, count(*) from reports.suggestions group by status;
```

Delete suggestions older than 12 months, as the privacy notice promises. Run once (needs step 5):

```sql
select cron.schedule('forget-old-suggestions', '41 3 * * 1', 'select reports.forget_old_suggestions()');
```

- Never copy messages into a file, a chat or a commit: they may hold personal details.
- To answer someone, write only to people whose email shows in the list, from the contact address.

## Family circle

Run these once, in this order, the same way as step 1. Each changes no existing family's data, and can be run again safely:

1. [`20261217000001_family_circle.sql`](../supabase/migrations/20261217000001_family_circle.sql): relatives, invites, the shared copy.
2. [`20261217000002_circle_profiles.sql`](../supabase/migrations/20261217000002_circle_profiles.sql): relatives can say who they are.
3. [`20261217000003_circle_privacy.sql`](../supabase/migrations/20261217000003_circle_privacy.sql): relatives don't see each
   other's messages, and what a relative wrote is deleted when they leave.

Forget old invites and unanswered requests, as the privacy notice promises. Run once (needs step 5):

```sql
select cron.schedule('forget-old-circle-invites', '47 3 * * *', 'select reports.forget_old_circle_invites()');
```

Your numbers now include `families_with_circle` and `circle_viewers` in `select * from reports.overview;`. They are counts
only: you can't see who is in anyone's circle, what is shared, or what anyone sent.

The invite link opens `https://vikshekhawat13.github.io/little-steps/join/`, which is published with the website when
`scripts/build-site.mjs` changes on `main`.

## Two parents, deletion by email, and the reviewers' account (0.12.0)

Run `supabase/migrations/20261214000002_two_parents.sql` once (SQL Editor → New query → paste → Run).
From then on the server lets at most two parents into a family.

**Someone asks by email to delete their account.** Check that the email comes from the address of the account. If in
doubt, write back to that address and wait for a yes. Then:

```sql
select reports.delete_account('parent@example.com');   -- can't be undone
```

**Google's reviewers** can't read emailed codes, so they need one account with a password:
Authentication → Users → **Add user** → a made-up address, a new password, **Auto Confirm User** on. Type both only
there and in Play Console → App content → Sign-in details. In the app: Your account → the small link **Given a password to sign in? Use it here**.

## Your numbers

SQL Editor → paste → **Run**. Save each as a query called "Numbers", "Weeks" and so on, to open it with one click.
They show totals only. The one list with email addresses is `reports.gift_list`, with those you typed in yourself.

```sql
select * from reports.overview;
```

| Column | Meaning |
|---|---|
| `registered` | People who confirmed their email |
| `new_last_7_days` | Of those, in the last 7 days |
| `started_but_not_finished` | Typed an email but never confirmed it. If this is high, the emails aren't arriving |
| `active_this_week`, `active_last_4_weeks` | Accounts that opened the app |
| `families_with_backup`, `families_with_two_parents` | Families with sync on, and with both parents in it |

```sql
select * from reports.weekly;     -- new and active accounts, week by week
select * from reports.retention;  -- of those who signed up in a week: how many came back 1, 4 and 12 weeks later
select * from reports.versions;   -- which app versions are in use this week
```

### What they can and can't tell you

- **People in their first 5 days without an account aren't counted.** Play Console shows installs once the app is
  there; PostHog shows phones that agreed to share statistics.
- Somebody who deletes their account disappears from every number, also from past weeks.
- A week starts on Monday (UTC). An account counts once a week, however often the app is opened.
- Until you run step 1, or when a phone is offline, nothing is counted; the app simply tries again later.
- Reinstalling the app starts the 5 days again. That is accepted: anything stricter would need an identifier of the phone.

## Before strangers use it

- Move Supabase to the **Pro** plan: the free plan has no backups and pauses after a week without use.
- Use your own domain for email (option B).
- Check that the website is up: `npm run site` builds it, GitHub Pages publishes it on every change of the notice.
- Sign in to Supabase with two-factor authentication. The list of accounts is a list of people who are expecting
  or have a baby: treat it as sensitive.

## If something doesn't work

| What you see | Cause |
|---|---|
| "We couldn't send an email to this address" | Step 3 isn't done, or the sender's password is wrong |
| "New accounts can't be created at the moment" | Step 2 |
| "A lot of sign-in emails were sent just now" | The hourly limit. Authentication → Rate Limits |
| The link says it has expired straight away | The email app opened it first. Use the code |
| Accounts show up but nobody is active | Step 1 wasn't run, or everyone still has 0.7.0 |
