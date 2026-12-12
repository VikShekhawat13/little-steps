import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** The line under the week, said by the scene. Room for two lines so the scenery doesn't jump. */
export function SpeechBubble({ text }: { text: string }) {
  const { c, shape } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.bubble,
        { backgroundColor: c.surface, borderColor: c.cardBorder, borderRadius: shape.card, borderWidth: shape.cardBorder },
      ]}
    >
      <Text variant="bodyStrong">{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { minHeight: 68, justifyContent: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm },
});
