import fs from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json, plus Firebase's google-services.json for push alerts when it is there. It isn't in the repo: on EAS
 * it comes from the file variable GOOGLE_SERVICES_JSON, on this computer from ./google-services.json.
 * Without it the app works the same, only without alerts from the partner and family circle.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const file = process.env.GOOGLE_SERVICES_JSON ?? (fs.existsSync('./google-services.json') ? './google-services.json' : undefined);
  return {
    ...(config as ExpoConfig),
    android: { ...config.android, ...(file ? { googleServicesFile: file } : {}) },
  };
};
