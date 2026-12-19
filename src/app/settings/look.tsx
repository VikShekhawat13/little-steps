import { LookPicker } from '@/components/looks/LookPicker';
import { ScreenStylePicker } from '@/components/looks/ScreenStylePicker';
import { Screen, Text } from '@/components/ui';

/** Themes and screen styles together: everything about how the app looks. */
export default function Look() {
  return (
    <Screen noTopInset>
      <Text variant="heading">Theme</Text>
      <LookPicker />
      <Text variant="heading">Screen styles</Text>
      <ScreenStylePicker />
      <Text variant="small" tone="muted">
        Only changes this phone, so you can each pick your own. Everything you logged stays the same, and you can switch back any time.
      </Text>
    </Screen>
  );
}
