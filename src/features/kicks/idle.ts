import { AppState } from 'react-native';

import { closeIdleSession } from './repo';
import { IDLE_ASK_MS, IDLE_MS } from './stats';

let started = false;
let counting = 0;

/** The counting screen is open: it asks "Still counting?" first, so the session gets a little longer. */
export function holdWhileCounting(): () => void {
  counting += 1;
  return () => {
    counting -= 1;
  };
}

const check = () => void closeIdleSession(counting ? IDLE_MS + IDLE_ASK_MS : IDLE_MS).catch((e) => console.warn('[kicks] idle check failed', e));

/** Ends a forgotten kick session: when the app opens, comes back, and once a minute while it is in use. */
export function watchIdleSession() {
  check();
  if (started) return;
  started = true;
  AppState.addEventListener('change', (s) => {
    if (s === 'active') check();
  });
  setInterval(() => {
    if (AppState.currentState === 'active') check();
  }, 60_000);
}
