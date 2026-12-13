import { Card, Screen, showToast, Text } from '@/components/ui';
import { stageOf, useHousehold } from '@/features/household/repo';
import { RolePicker } from '@/features/people/RolePicker';

export default function RoleSettings() {
  const expecting = stageOf(useHousehold().data) !== 'parent';
  return (
    <Screen noTopInset>
      <Text variant="heading">Who’s using this phone?</Text>
      <Text tone="muted">
        {expecting ? 'It only changes what you see first on Today.' : 'It is shown next to the names and letters you write.'} You can both do everything.
      </Text>
      <Card>
        <RolePicker expecting={expecting} onDone={() => showToast('Saved', 'checkmark-circle')} />
      </Card>
    </Screen>
  );
}
