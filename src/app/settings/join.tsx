import { router } from 'expo-router';

import { Screen } from '@/components/ui';
import { JoinFlow } from '@/features/sync/JoinFlow';

export default function JoinPartnerFamily() {
  return (
    <Screen noTopInset>
      <JoinFlow replacesData onJoined={() => router.dismissTo('/settings/sync')} />
    </Screen>
  );
}
