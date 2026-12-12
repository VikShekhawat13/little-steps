import { Screen } from '@/components/ui';
import { AccountView } from '@/features/account/AccountView';

export default function Account() {
  return (
    <Screen noTopInset>
      <AccountView />
    </Screen>
  );
}
