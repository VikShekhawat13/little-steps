import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useSettings } from '@/features/settings/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { authenticate } from './lock';

/** Covers the app with a lock screen when app lock is on: at launch and after time in the background. */
export function LockGate({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const appLock = useSettings((s) => s.appLock);
  const lockAfterSec = useSettings((s) => s.lockAfterSec);
  const [locked, setLocked] = useState(appLock);
  const backgroundedAt = useRef<number | null>(null);
  const busy = useRef(false);

  const unlock = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (await authenticate()) setLocked(false);
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        backgroundedAt.current = Date.now();
      } else if (state === 'active' && backgroundedAt.current != null) {
        const away = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (appLock && !busy.current && away > lockAfterSec * 1000) setLocked(true);
      }
    });
    return () => sub.remove();
  }, [appLock, lockAfterSec]);

  const showLock = locked && appLock;

  useEffect(() => {
    if (showLock) void unlock();
  }, [showLock, unlock]);

  return (
    <View style={styles.fill}>
      {children}
      {showLock ? (
        <LinearGradient colors={c.gradient} style={[StyleSheet.absoluteFill, styles.lock]}>
          <View style={styles.icon}>
            <Ionicons name="lock-closed" size={40} color="#FFFFFF" />
          </View>
          <Text variant="title" tone="onPrimary" align="center">
            Little Steps is locked
          </Text>
          <Text variant="body" tone="onPrimary" align="center" style={styles.sub}>
            Use your fingerprint, face or phone PIN to open it.
          </Text>
          <Button label="Unlock" icon="finger-print" onPress={unlock} variant="secondary" style={styles.button} />
        </LinearGradient>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  lock: { alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.md },
  icon: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.md,
  },
  sub: { opacity: 0.9 },
  button: { marginTop: space.xl, alignSelf: 'stretch', backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
});
