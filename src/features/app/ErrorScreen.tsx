import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { emailUs } from '@/features/app/contact';
import { CONTACT_EMAIL } from '@/features/privacy/notice';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = { title: string; body: string; detail?: string | null; onRetry: () => void };

/**
 * Uses as little of the app as possible, because it shows when something in the app failed.
 * The detail stays on the screen: it is never sent, and never put into the email.
 */
export function ErrorScreen({ title, body, detail, onRetry }: Props) {
  const { c } = useTheme();
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.bg }]}>
      <ScrollView contentContainerStyle={styles.wrap}>
        <Text variant="title" align="center">
          {title}
        </Text>
        <Text tone="muted" align="center">
          {body} If it keeps happening, close the app and open it again. Please don’t uninstall it: that would delete what is only on this phone.
        </Text>
        <Button label="Try again" icon="refresh" onPress={onRetry} />
        <Button label="Write to us" icon="mail" variant="ghost" onPress={emailUs} />
        <Text variant="small" tone="muted" align="center" selectable>
          {CONTACT_EMAIL}
          {detail ? `\n\nWhat the app reported: ${detail}` : ''}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  wrap: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.lg },
});
