import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Text } from './Text';

type Action = { label: string; run: () => void };
type ToastState = { message: string | null; icon: keyof typeof Ionicons.glyphMap; action: Action | null; key: number };

const useToastStore = create<ToastState>(() => ({ message: null, icon: 'sparkles', action: null, key: 0 }));

/** With an action (Undo) it stays a little longer. */
export function showToast(message: string, icon: keyof typeof Ionicons.glyphMap = 'sparkles', action: Action | null = null) {
  useToastStore.setState((s) => ({ message, icon, action, key: s.key + 1 }));
}

/** Mounted once at the root. Short, friendly confirmations. */
export function ToastHost() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { message, icon, action, key } = useToastStore();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!message) return;
    anim.setValue(0);
    Animated.sequence([
      Animated.spring(anim, { toValue: 1, useNativeDriver: true }),
      Animated.delay(action ? 5000 : 2200),
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (finished) useToastStore.setState({ message: null });
    });
  }, [key, message, action, anim]);

  if (!message) return null;
  return (
    <Animated.View
      pointerEvents={action ? 'box-none' : 'none'}
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          bottom: insets.bottom + 96,
          backgroundColor: c.text,
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
        },
      ]}
    >
      <Ionicons name={icon} size={18} color={c.bg} />
      <Text variant="bodyStrong" style={{ color: c.bg, flexShrink: 1 }}>
        {message}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => {
            useToastStore.setState({ message: null });
            action.run();
          }}
          style={styles.action}
        >
          <Text variant="bodyStrong" style={[styles.underline, { color: c.bg }]}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  action: { marginLeft: space.sm },
  underline: { textDecorationLine: 'underline' },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '88%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
  },
});
