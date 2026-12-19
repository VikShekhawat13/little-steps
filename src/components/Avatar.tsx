import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/useTheme';

/** The parent's picture: a photo, an emoji, or a plain person until they choose one. Only on this phone. */
export function Avatar({ size }: { size: number }) {
  const { c } = useTheme();
  const avatar = useSettings((s) => s.avatar);
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (avatar && 'photo' in avatar) {
    return <Image source={{ uri: `data:image/jpeg;base64,${avatar.photo}` }} style={round} accessibilityIgnoresInvertColors />;
  }
  return (
    <View style={[styles.center, round, { backgroundColor: c.primarySoft }]}>
      {avatar ? (
        // A fixed size: the circle doesn't grow with the phone's text size.
        <Text allowFontScaling={false} style={{ fontSize: size * 0.54, lineHeight: size * 0.72 }}>
          {avatar.emoji}
        </Text>
      ) : (
        <Ionicons name="person" size={size * 0.5} color={c.primary} />
      )}
    </View>
  );
}

/** Top left on every main tab: opens the profile. */
export function ProfileButton() {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Your profile"
      accessibilityHint="Family, look, preferences and your data"
      hitSlop={8}
      onPress={() => {
        haptic.tap();
        router.push('/settings');
      }}
      style={({ pressed }) => [styles.button, { borderColor: c.primarySoft, backgroundColor: c.primarySoft }, pressed && styles.pressed]}
    >
      <Avatar size={44} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  button: { borderWidth: 2, borderRadius: 24 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.95 }] },
});
