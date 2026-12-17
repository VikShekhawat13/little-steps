import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet } from 'react-native';

import { Button, Card, ChipGroup, ListRow, Screen, showToast, Text, TextField } from '@/components/ui';
import { useQuery } from '@/db/useQuery';
import { useBoot } from '@/features/app/boot';
import { RELATIONS, type Relation } from '@/features/circle/people';
import { leaveCircle, listFollows, syncCircles } from '@/features/circle/viewer';
import { CONTACT_EMAIL, PRIVACY_PAGE } from '@/features/privacy/notice';
import { useSettings } from '@/features/settings/store';
import { confirm } from '@/lib/confirm';
import { space } from '@/theme/tokens';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A relative's More: who they are, privacy, leaving a family and deleting their account. */
export default function FamilyMore() {
  const relation = useSettings((s) => s.circleRelation) as Relation | null;
  const savedName = useSettings((s) => s.myName);
  const refreshGate = useBoot((s) => s.refreshGate);
  const wipe = useBoot((s) => s.wipe);
  const follows = useQuery(['circle_follow'], () => listFollows()).data ?? [];
  const [pick, setPick] = useState<Relation | null>(relation);
  const [name, setName] = useState(savedName ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(null);
    }
  };

  const save = () =>
    run('save', async () => {
      await useSettings.getState().set('circleRelation', pick);
      await useSettings.getState().set('myName', name.trim() || null);
      await syncCircles();
      showToast('Saved. The parents see it next time they look', 'checkmark-circle');
    });

  const leave = (householdId: string) =>
    run(`leave-${householdId}`, async () => {
      const ok = await confirm({
        title: 'Leave this family circle?',
        message: 'You stop getting updates, and what they shared is deleted from this phone. To follow again, ask the parents for a new invite.',
        confirmLabel: 'Leave',
        destructive: true,
      });
      if (!ok) return;
      await leaveCircle(householdId);
      await refreshGate();
      if (!useBoot.getState().hasCircle) router.replace('/onboarding');
    });

  const deleteAll = () =>
    run('delete', async () => {
      const ok = await confirm({
        title: 'Delete your account?',
        message: 'Your sign-in and everything on this phone are deleted, and you leave every family circle. The families’ own data isn’t touched. This can’t be undone.',
        confirmLabel: 'Delete',
        destructive: true,
      });
      if (!ok) return;
      await wipe();
    });

  return (
    <Screen noTopInset>
      <Card style={styles.gap}>
        <Text variant="heading">Who you are to them</Text>
        <ChipGroup<Relation> options={RELATIONS.map((r) => ({ value: r.id, label: r.label }))} value={pick} onChange={setPick} compact />
        <TextField label="Your name (optional)" value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" placeholder="Your first name" />
        <Button label="Save" icon="checkmark" size="md" disabled={!pick} loading={busy === 'save'} onPress={() => void save()} />
      </Card>

      <Card style={styles.gap}>
        <Text variant="heading">Families you follow</Text>
        <ListRow icon="add-circle" title="Follow one more family" subtitle="With their QR code or invite link" onPress={() => router.push('/family/join')} />
        {follows.map((f, i) => (
          <ListRow
            key={f.householdId}
            icon="exit-outline"
            danger
            title={follows.length > 1 ? `Leave family ${i + 1}` : 'Leave this family circle'}
            subtitle={f.removed ? 'They already took you out' : 'Stops updates and deletes what they shared from this phone'}
            onPress={() => void leave(f.householdId)}
          />
        ))}
      </Card>

      <Card style={styles.gap}>
        <ListRow icon="shield-checkmark" title="Privacy notice" subtitle="What is kept, and your rights" onPress={() => void Linking.openURL(PRIVACY_PAGE)} />
        <ListRow icon="mail" title="Write to us" subtitle={CONTACT_EMAIL} onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAIL}`)} />
        <Text variant="small" tone="muted">
          For you, Little Steps keeps only your email address to sign in, and which families you follow. Who you are (like “Nani”) is encrypted, so only the parents can read it.
        </Text>
      </Card>

      <ListRow icon="trash" danger title="Delete my account" subtitle="And everything on this phone" onPress={() => void deleteAll()} />
      {busy === 'delete' ? <Text tone="muted">Deleting…</Text> : null}
      {error ? <Text tone="danger">{error}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
});
