import { useState } from 'react';

import { EmptyState, Screen, Segmented, Text } from '@/components/ui';
import { QuickLogRow, SessionRow } from '@/features/kicks/components';
import { useKickHistory } from '@/features/kicks/repo';

export default function KickHistory() {
  const { data } = useKickHistory();
  const [tab, setTab] = useState<'sessions' | 'single'>('sessions');
  const sessions = data?.sessions ?? [];
  const quickLogs = data?.quickLogs ?? [];

  return (
    <Screen noTopInset>
      <Segmented
        accessibilityLabel="Show"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'sessions', label: `Sessions (${sessions.length})` },
          { value: 'single', label: `Single (${quickLogs.length})` },
        ]}
      />
      {tab === 'sessions' ? (
        sessions.length ? (
          sessions.map((s) => <SessionRow key={s.id} s={s} />)
        ) : (
          <EmptyState icon="footsteps" title="No sessions yet" body="Finished counting sessions will be listed here." />
        )
      ) : quickLogs.length ? (
        <>
          <Text variant="small" tone="muted">
            Tap a movement to change or delete it.
          </Text>
          {quickLogs.map((m) => (
            <QuickLogRow key={m.id} m={m} />
          ))}
        </>
      ) : (
        <EmptyState icon="pulse" title="No single movements yet" body="Movements logged outside a session appear here." />
      )}
    </Screen>
  );
}
