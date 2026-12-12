/**
 * Sends one test event to your PostHog project, so you can see the link works before building the app.
 *   npm run posthog:check
 * Prints no keys. Uses only the project key, which can send events but not read anything.
 */
import { randomUUID } from 'node:crypto';

const key = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const host = process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://eu.i.posthog.com';

if (!key) {
  console.error('EXPO_PUBLIC_POSTHOG_KEY is missing in .env.local. See docs/POSTHOG-SETUP.md, step 3.');
  process.exit(1);
}
if (key.startsWith('phx_')) {
  console.error('This is a personal API key. It can read your data and must never go into the app. Use the project token instead.');
  process.exit(1);
}

const id = randomUUID();
try {
  const response = await fetch(`${host}/batch/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: key,
      batch: [
        {
          event: 'setup_check',
          distinct_id: id,
          timestamp: new Date().toISOString(),
          properties: { distinct_id: id, $process_person_profile: false, $geoip_disable: true, platform: 'setup-script' },
        },
      ],
    }),
  });
  if (!response.ok) {
    console.error(`PostHog refused the event (HTTP ${response.status}). Check the key and that the project is on EU Cloud.`);
    process.exit(1);
  }
  console.log(`Sent to ${new URL(host).host}. Now open PostHog → Activity and look for "setup_check". If it is not there after a minute, the key belongs to another project or region.`);
} catch (e) {
  console.error(`Could not reach ${host}: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
}
