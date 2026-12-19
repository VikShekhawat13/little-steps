import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Share, StyleSheet, View } from 'react-native';

import { Button, Card, ListRow, Screen, showToast, Text } from '@/components/ui';
import {
  approveRequest,
  createCircleLink,
  declineRequest,
  getCircleSetting,
  loadCircle,
  removeFromCircle,
  setCircleBlessings,
  setCircleShare,
  type CirclePerson,
  type CircleRequest,
} from '@/features/circle/repo';
import { ArrivalNewsCard } from '@/features/circle/ArrivalNews';
import { NOTHING_EXTRA, type CircleShare } from '@/features/circle/items';
import { CIRCLE_MAX, personLabel } from '@/features/circle/people';
import { stageOf, useHousehold } from '@/features/household/repo';
import { TRIAL_PLAN_DAYS } from '@/features/plan/plan';
import { startPlanTrial, usePlan } from '@/features/plan/store';
import { confirm } from '@/lib/confirm';
import { dayOf, relativeDay } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Loaded = { people: CirclePerson[]; requests: CircleRequest[]; share: CircleShare; blessings: boolean };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Family circle for parents: who follows the family, invites, and what relatives see. */
export default function FamilyCircle() {
  const { c } = useTheme();
  const plan = usePlan();
  const syncOn = useSync((s) => s.status === 'on');
  const householdId = useSync((s) => s.householdId);
  const circleError = useSync((s) => s.circleError);
  const expecting = stageOf(useHousehold().data) === 'pregnant';
  const [data, setData] = useState<Loaded | null>(null);
  const [started, setStarted] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!syncOn || !householdId) return;
    setError(null);
    try {
      // A family without the plan only sees its circle if it had one before: nothing is created for it.
      const existing = await getCircleSetting(householdId);
      if (!plan.family && !existing) {
        setStarted(false);
        return;
      }
      const { people, requests } = await loadCircle(householdId);
      const s = (await getCircleSetting(householdId))!;
      setStarted(true);
      setData({ people, requests, share: s.share, blessings: s.blessings });
    } catch (e) {
      setError(message(e));
    }
  }, [syncOn, householdId, plan.family]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    setError(null);
    try {
      await fn();
    } catch (e) {
      haptic.warning();
      setError(message(e));
    } finally {
      setBusy(null);
    }
  };

  const intro = (
    <Text tone="muted">
      Let grandparents and family follow along on their own phones. They see only what you choose, can’t change anything, and can send you love.
    </Text>
  );

  if (!syncOn || !householdId) {
    return (
      <Screen noTopInset>
        {intro}
        <Text>Family circle works through your encrypted backup. Turn on the backup first.</Text>
        <Button label="Turn on sync" icon="cloud-upload" onPress={() => router.push('/settings/sync')} />
      </Screen>
    );
  }

  const tryPlan = () =>
    run('trial', async () => {
      const ok = await confirm({
        title: `Start your ${TRIAL_PLAN_DAYS} days now?`,
        message: 'They run once for your family. Nothing to pay, and nothing is deleted afterwards.',
        confirmLabel: 'Start now',
        cancelLabel: 'Not now',
      });
      if (!ok) return;
      await startPlanTrial();
      haptic.success();
      showToast('Family circle is open', 'sparkles');
    });

  const planCard = !plan.family ? (
    <Card tone="accent" style={styles.gap}>
      <Text variant="heading">{data?.people.length ? 'Family circle is paused' : 'Part of the Family plan'}</Text>
      <Text>
        {data?.people.length
          ? 'Your family keeps what they could already see, but gets no new updates until the Family plan is back. Nothing is deleted.'
          : 'Family circle comes with the Family plan. It covers your whole family, and relatives never pay.'}
      </Text>
      {plan.trialAvailable ? (
        <Button label={`Try it for ${TRIAL_PLAN_DAYS} days`} icon="sparkles" loading={busy === 'trial'} onPress={() => void tryPlan()} />
      ) : (
        <Button label="Compare Free and Family" icon="sparkles" variant="secondary" onPress={() => router.push({ pathname: '/plans', params: { reason: 'circle' } })} />
      )}
    </Card>
  ) : null;

  if (!started) {
    return (
      <Screen noTopInset>
        {intro}
        {planCard}
        {error ? <Text tone="danger">{error}</Text> : null}
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen noTopInset>
        {intro}
        {error ? <Text tone="danger">{error}</Text> : <ActivityIndicator color={c.primary} />}
        {error ? <Button label="Try again" icon="refresh" variant="secondary" onPress={() => void reload()} /> : null}
      </Screen>
    );
  }

  const full = data.people.length >= CIRCLE_MAX;
  const share = data.share ?? NOTHING_EXTRA;

  const toggle = (k: keyof CircleShare, v: boolean) =>
    run(`share-${k}`, async () => {
      await setCircleShare(householdId, { [k]: v });
      setData((d) => (d ? { ...d, share: { ...d.share, [k]: v } } : d));
      void useSync.getState().syncNow();
    });

  const approve = (r: CircleRequest) =>
    run(`ok-${r.id}`, async () => {
      if (!r.check) {
        const ok = await confirm({
          title: 'Let them in?',
          message: 'This phone can’t read who is asking yet. Only let them in if you’re sure the link reached the right person.',
          confirmLabel: 'Let them in',
        });
        if (!ok) return;
      }
      await approveRequest(householdId, r);
      haptic.success();
      showToast(`${personLabel(r.profile)} is in your family circle`, 'heart');
      await reload();
    });

  const decline = (r: CircleRequest) =>
    run(`no-${r.id}`, async () => {
      await declineRequest(r.id);
      await reload();
    });

  const remove = (p: CirclePerson) =>
    run(`rm-${p.userId}`, async () => {
      const ok = await confirm({
        title: `Remove ${personLabel(p.profile)}?`,
        message: 'They stop getting updates at once. What their phone already shows stays on it. You can invite them again later.',
        confirmLabel: 'Remove',
        destructive: true,
      });
      if (!ok) return;
      await removeFromCircle(householdId, p.userId);
      showToast('Removed from your family circle', 'checkmark-circle');
      await reload();
    });

  const shareLink = () =>
    run('link', async () => {
      const { url } = await createCircleLink(householdId);
      await Share.share({
        message: `Join our family circle on Little Steps, to follow along with us: ${url}\n\nThe link works once, for 2 days. We’ll let you in from our phone.`,
      });
    });

  const shareRow = (k: keyof CircleShare, icon: Parameters<typeof ListRow>[0]['icon'], title: string, subtitle: string) => (
    <ListRow key={k} icon={icon} title={title} subtitle={subtitle} toggle={{ value: share[k], onChange: (v) => void toggle(k, v) }} />
  );

  return (
    <Screen noTopInset>
      {intro}
      {planCard}
      <ArrivalNewsCard />

      {data.requests.length > 0 ? (
        <Card style={styles.gap}>
          <Text variant="heading">Waiting for you</Text>
          {data.requests.map((r) => (
            <View key={r.id} style={styles.request}>
              <Text variant="bodyStrong">{personLabel(r.profile)} asked to join</Text>
              <Text variant="small" tone="muted">
                {relativeDay(dayOf(r.createdAt))}
              </Text>
              {r.check ? (
                <Text>
                  Check number <Text variant="bodyStrong">{r.check}</Text>. Their phone shows a number too: if you like, ask them to read it to you. If it’s the same, it’s really them.
                </Text>
              ) : (
                <Text variant="small" tone="muted">
                  This phone can’t read who is asking. If you invited them from your partner’s phone, let it sync first.
                </Text>
              )}
              <View style={styles.buttons}>
                <View style={styles.flex}>
                  <Button label="Let them in" icon="checkmark" size="md" loading={busy === `ok-${r.id}`} disabled={full || !plan.family} onPress={() => void approve(r)} />
                </View>
                <View style={styles.flex}>
                  <Button label="Decline" variant="ghost" size="md" loading={busy === `no-${r.id}`} onPress={() => void decline(r)} />
                </View>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      <Card style={styles.gap}>
        <Text variant="heading">
          In your circle · {data.people.length} of {CIRCLE_MAX}
        </Text>
        {data.people.length === 0 ? (
          <Text tone="muted">No one yet. Invite a grandparent, an aunt or a close friend.</Text>
        ) : (
          data.people.map((p) => (
            <ListRow
              key={p.userId}
              icon="person"
              iconTone="accent"
              title={personLabel(p.profile)}
              subtitle={`Joined ${relativeDay(dayOf(p.joinedAt))}`}
              right={<Button label="Remove" variant="danger" size="md" loading={busy === `rm-${p.userId}`} onPress={() => void remove(p)} accessibilityHint={personLabel(p.profile)} />}
            />
          ))
        )}
      </Card>

      {plan.family ? (
        full ? (
          <Text tone="muted">Your circle is full. Remove someone to invite another person.</Text>
        ) : (
          <>
            <Button label="Show a QR code" icon="qr-code" onPress={() => router.push('/settings/circle-qr')} />
            <Button label="Send an invite link" icon="share-social" variant="secondary" loading={busy === 'link'} onPress={() => void shareLink()} />
            <Text variant="small" tone="muted" align="center">
              Together? Let them scan the QR. Far away? Send the link, then let them in here.
            </Text>
          </>
        )
      ) : null}

      <Card style={styles.gap}>
        <Text variant="heading">What they see</Text>
        <ListRow icon="calendar" title={expecting ? 'The week and days to go' : 'Baby’s name and age'} subtitle="Always shared, with your family’s nickname" />
        {shareRow('visits', 'medkit', 'Next visit', 'Only the day and the kind of visit')}
        {expecting ? shareRow('bag', 'bag-handle', 'Hospital bag', 'How much is packed, like 14 of 20') : null}
        {!expecting ? shareRow('firsts', 'star', 'Firsts', 'The first smile, the first steps…') : null}
        {!expecting ? shareRow('growth', 'resize', 'Growth', 'Weight and length') : null}
        {!expecting ? shareRow('vaccines', 'shield-checkmark', 'Next vaccine', 'Its name and date') : null}
        {shareRow('letters', 'mail', 'Letters to baby', 'Your shared letters, to read')}
        <Text variant="small" tone="muted">
          Never shared: kicks, contractions, baby’s day, notes, visit questions, names you’re choosing, your mood journal and your own weight, activity, sleep and water.
        </Text>
      </Card>

      <Card style={styles.gap}>
        <ListRow
          icon="heart"
          iconTone="accent"
          title="Love and blessings"
          subtitle="Let them send a ❤️ or a few kind words"
          toggle={{
            value: data.blessings,
            onChange: (v) =>
              void run('blessings', async () => {
                await setCircleBlessings(householdId, v);
                setData((d) => (d ? { ...d, blessings: v } : d));
              }),
          }}
        />
        <ListRow icon="chatbubble-ellipses" title="Love from family" subtitle="Everything they sent you" onPress={() => router.push('/settings/blessings')} />
      </Card>

      {circleError ? <Text tone="danger">Couldn’t update what your family sees: {circleError}</Text> : null}
      {error ? <Text tone="danger">{error}</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: space.sm },
  request: { gap: space.xs, paddingVertical: space.sm },
  buttons: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
});
