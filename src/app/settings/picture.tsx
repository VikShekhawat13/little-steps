import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { Button, Card, Screen, Text } from '@/components/ui';
import { pickPhoto } from '@/features/profile/photo';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const EMOJI = ['😊', '🥰', '😎', '🤗', '🌸', '🌻', '🌙', '⭐', '🌈', '☕', '🎧', '📚', '🐘', '🦁', '🐼', '🦊', '🐢', '🦋', '🍓', '🥑'];

/** Your picture: a photo or an emoji, kept on this phone only. */
export default function Picture() {
  const { c } = useTheme();
  const avatar = useSettings((s) => s.avatar);
  const set = useSettings((s) => s.set);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emoji = avatar && 'emoji' in avatar ? avatar.emoji : null;

  const choose = async () => {
    setBusy(true);
    setError(null);
    try {
      const photo = await pickPhoto();
      if (photo) {
        await set('avatar', { photo });
        haptic.success();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen noTopInset>
      <View style={styles.preview}>
        <View style={[styles.ring, { borderColor: c.primarySoft }]}>
          <Avatar size={120} />
        </View>
      </View>
      <Button label="Choose a photo" icon="image" loading={busy} onPress={() => void choose()} />
      {error ? <Text tone="danger">{error}</Text> : null}
      <Text variant="bodyStrong">Or an emoji</Text>
      <Card>
        <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel="Emoji">
          {EMOJI.map((e) => (
            <Pressable
              key={e}
              accessibilityRole="radio"
              accessibilityLabel={e}
              accessibilityState={{ selected: e === emoji, checked: e === emoji }}
              onPress={() => {
                haptic.tap();
                void set('avatar', { emoji: e });
              }}
              style={[styles.cell, { borderColor: e === emoji ? c.primary : 'transparent', backgroundColor: e === emoji ? c.primarySoft : c.surfaceAlt }]}
            >
              <Text variant="title">{e}</Text>
            </Pressable>
          ))}
        </View>
      </Card>
      {avatar ? <Button label="Remove picture" icon="trash" variant="ghost" size="md" onPress={() => void set('avatar', null)} /> : null}
      <Text variant="small" tone="muted">
        Your picture stays on this phone. It isn’t uploaded, and your partner and family don’t see it.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: 'center' },
  ring: { borderWidth: 4, borderRadius: 64 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: 'center' },
  cell: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
