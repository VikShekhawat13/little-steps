# Selling the Family plan in Google Play (0.18.0)

The app sells one yearly subscription through Google Play. RevenueCat sits in between: the app asks it for the
price and opens Google's payment sheet, and our server asks it whether a family has paid.

**Keys never go into this repo or into a chat.** The public Google key goes into EAS, the secret key into
Supabase. Check that things are there on the websites, not with commands that print values.

Names used in the app and the server (keep them exactly):

| What | Name |
|---|---|
| Google Play subscription (product id) | `family` |
| Base plan | `yearly`, auto-renewing, 1 year, ₹999 |
| Launch offer | `launch`: ₹499 for the first year, new customers only |
| RevenueCat entitlement | `family` |
| RevenueCat offering | `default` (current), with the **Annual** package |

Cost: RevenueCat is free until about $2,500 of sales a month, then 1%. Google keeps 15% of subscriptions.

## 1. Google Play Console

1. **Payments profile:** Settings → Payments profile. Needed to sell anything (a merchant account, bank details:
   you enter them yourself in Google's page).
2. **A build with billing:** upload the 0.18.0 build (AAB, from the Build Android workflow with kind `aab`) to
   your closed testing track. Google may not let you create subscriptions before a build that includes billing.
3. **The subscription:** Monetize with Play → Products → Subscriptions → Create subscription.
   - Product ID `family`, name "Family plan".
   - Add a base plan: ID `yearly`, Auto-renewing, billing period 1 year, price ₹999 (let Google convert for
     other countries, or set India only). Activate it.
   - Add an offer to `yearly`: ID `launch`, eligibility **New customer acquisition**, one phase: discounted
     price ₹499 for 1 year (1 billing period). Activate it.
   - **Put a reminder in your calendar** for 3 months after the public launch, to end the `launch` offer.
     Families who took it keep their first year at ₹499; after that, ₹999.
4. **Testers pay nothing:** Settings → License testing → add the testers' Google accounts. Their purchases are
   free test purchases, and a year renews every 30 minutes or so.

## 2. RevenueCat

1. Create an account at revenuecat.com and a project "Little Steps".
2. Add an app: Google Play, package name `com.littlesteps.parenting`.
3. **Let RevenueCat read Google Play** (their guide "Creating Play Service Credentials"): a Google Cloud service
   account with a JSON key, invited in Play Console → Users and permissions with the app's financial and
   order permissions. Upload the JSON in RevenueCat → the app → Service Account Credentials. Then delete the
   JSON file from your computer. It can take up to a day before RevenueCat sees the products.
4. Optional but good: Real-time developer notifications (RevenueCat → app settings → Connect to Google, then
   paste the topic in Play Console → Monetization setup). Renewals and cancellations then reach RevenueCat at once.
5. **Product catalog:**
   - Entitlements → New → `family`.
   - Products → import `family` (`family:yearly`) from Google Play and attach it to `family`.
   - Offerings → New → `default`, make it current, add the **Annual** package with that product.
6. **Keys** (Project settings → API keys):
   - The public **Google** key (starts with `goog_`): add it to EAS yourself as
     `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` in the `preview` environment (and `production` later). It is built
     into the app, as intended.
   - A **secret** key (starts with `sk_`), choose API version **v1**: add it in Supabase → Edge Functions →
     Secrets as `REVENUECAT_SECRET_KEY`. Never in the app, EAS or the repo.

## 3. Supabase

1. SQL editor: run `supabase/migrations/20261218000002_purchases.sql` once.
2. Edge Functions → Deploy a new function → via editor: name `plan-check`, paste
   `supabase/functions/plan-check/index.ts`, turn **Verify JWT** off, deploy.
3. Check it's live: a POST without sign-in answers `Not signed in` (or `Payments aren't set up yet` before
   the secret is added).

## 4. Try it

1. In EAS, set `EXPO_PUBLIC_PLAN_LIMITS` to `on` in `preview`, so the free plan's limits and the buy button
   show. Build an APK or AAB and install it from the closed test (purchases need the Play-installed app).
2. With a license tester account: Profile → Your plan shows "₹499 for the first year, then ₹999 a year".
3. Run AI1–AI8 in TEST-SCENARIOS.md.
