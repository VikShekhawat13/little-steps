import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProfileButton } from '@/components/Avatar';
import { HeroBackdrop } from '@/components/looks/HeroBackdrop';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = {
  children: ReactNode;
  compact?: boolean;
  /** Full-width artwork under the text. It replaces the bottom padding and the decoration. */
  scene?: ReactNode;
};

/** Header of the main tabs: bleeds under the status bar, decorated to match the chosen look, with the way to the profile. */
export function Hero({ children, compact, scene }: Props) {
  const { c, look } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.bleed}>
      <LinearGradient
        colors={c.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.hero, { paddingTop: insets.top + (compact ? space.lg : space.xl) }, scene ? styles.withScene : null]}
      >
        {look === 'classic' ? (
          <>
            <View style={[styles.bubble, styles.b1]} />
            <View style={[styles.bubble, styles.b2]} />
            <View style={[styles.bubble, styles.b3]} />
          </>
        ) : scene ? null : (
          <HeroBackdrop />
        )}
        <View style={styles.row}>
          <ProfileButton />
          <View style={styles.text}>{children}</View>
        </View>
        {scene}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -space.lg },
  hero: {
    paddingBottom: space.xxl + space.lg,
    borderBottomLeftRadius: radius.lg + 8,
    borderBottomRightRadius: radius.lg + 8,
    overflow: 'hidden',
  },
  withScene: { paddingBottom: 0, gap: space.md },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg },
  text: { flex: 1, gap: space.xs },
  bubble: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)' },
  b1: { width: 180, height: 180, right: -50, top: -40 },
  b2: { width: 90, height: 90, right: 90, bottom: -30 },
  b3: { width: 40, height: 40, left: 30, bottom: 18, backgroundColor: 'rgba(255,255,255,0.18)' },
});
