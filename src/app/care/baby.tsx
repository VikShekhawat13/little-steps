import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { Button, Card, DateField, Screen, showToast, Text, TextField } from '@/components/ui';
import { VaccinePicker } from '@/features/baby/VaccinePicker';
import { welcomeBaby, type VaccineChoice } from '@/features/baby/welcome';
import { oldestBirthDate } from '@/features/household/child';
import { holdArrivalNews } from '@/features/circle/repo';
import { TellCircle, useCircleNews, type Tell } from '@/features/circle/ArrivalNews';
import { addChild, removeChild, switchToBabyAgain, updateChild, useHousehold, type Child } from '@/features/household/repo';
import { confirm } from '@/lib/confirm';
import { today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { goBackOr } from '@/lib/nav';

/** Baby is here (no ?id=), or edit a baby's name and birth date. */
export default function Baby() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data } = useHousehold();
  if (!data) return <Screen noTopInset>{null}</Screen>;
  const child = data.children.find((x) => x.id === id) ?? null;
  if (id && !child) {
    return (
      <Screen noTopInset>
        <Text tone="muted">This baby’s details were removed.</Text>
      </Screen>
    );
  }
  if (!id && data.kept.length) return <Again kept={data.kept} />;
  return <Form key={id ?? `new-${data.children.length}`} existing={child} siblings={data.children} />;
}

/** The parents had switched back to the pregnancy view: the baby and everything logged are still here. */
function Again({ kept }: { kept: Child[] }) {
  const news = useCircleNews();
  const [tell, setTell] = useState<Tell>('later');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      if (news) await holdArrivalNews(news.householdId, tell === 'later');
      await switchToBabyAgain();
      haptic.success();
      router.dismissTo('/');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen noTopInset footer={<Button label="Switch to baby mode" icon="heart" loading={busy} onPress={() => void go()} />}>
      <Stack.Screen options={{ title: 'Baby is here' }} />
      <Card tone="primary">
        <Text variant="heading">{kept.map((b) => b.nickname).join(' & ')}</Text>
        <Text>You switched back to the pregnancy view. Everything you logged for baby was kept, and comes back when you switch.</Text>
      </Card>
      {news ? <TellCircle value={tell} onChange={setTell} /> : null}
    </Screen>
  );
}

function Form({ existing, siblings }: { existing: Child | null; siblings: Child[] }) {
  const [name, setName] = useState(existing?.nickname ?? '');
  // A twin most likely shares the birthday.
  const [birthDate, setBirthDate] = useState(existing?.birth_date ?? siblings[0]?.birth_date ?? today());
  const [saving, setSaving] = useState(false);
  const [vaccines, setVaccines] = useState<VaccineChoice>(null);
  const first = !existing && siblings.length === 0;
  const news = useCircleNews();
  const [tell, setTell] = useState<Tell>('later');

  const save = async () => {
    setSaving(true);
    try {
      if (existing) {
        await updateChild(existing.id, { nickname: name, birthDate });
        showToast('Saved', 'checkmark-circle');
        goBackOr('/');
        return;
      }
      // First the choice, then the baby: no phone may share the news before it knows.
      if (first && news) await holdArrivalNews(news.householdId, tell === 'later');
      const id = await addChild({ nickname: name, birthDate });
      await welcomeBaby(id, vaccines, first);
      haptic.success();
      showToast(`Welcome to the world, ${name.trim()}!`, 'heart');
      router.dismissTo('/');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({
      title: `Remove ${existing.nickname}?`,
      message:
        siblings.length === 1
          ? 'Everything logged for them (feeds, nappies, sleep, medicines, notes, growth, firsts and vaccines) is deleted too, and the app leaves baby mode.'
          : 'Everything logged for them (feeds, nappies, sleep, medicines, notes, growth, firsts and vaccines) is deleted too.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    await removeChild(existing.id);
    showToast('Removed', 'trash');
    router.dismissTo('/');
  };

  return (
    <Screen
      noTopInset
      footer={
        <Button label={existing ? 'Save' : first ? 'Baby is here!' : 'Add baby'} icon={existing ? 'checkmark' : 'heart'} disabled={!name.trim()} loading={saving} onPress={() => void save()} />
      }
    >
      <Stack.Screen options={{ title: existing ? 'Baby’s details' : first ? 'Baby is here' : 'Add another baby' }} />
      {first ? (
        <Card tone="primary">
          <Text variant="heading">Congratulations 💗</Text>
          <Text>The app now switches to baby mode: feeds, nappies, sleep, growth and firsts. A tab just for you comes with it, and a “Home after birth” list is waiting in Organise. Everything from the pregnancy is kept.</Text>
        </Card>
      ) : null}
      <TextField label="What do you call baby?" placeholder="A nickname is fine" value={name} onChangeText={setName} maxLength={40} autoCapitalize="words" />
      <DateField label="Birth date" value={birthDate} onChange={setBirthDate} minimumDate={oldestBirthDate()} maximumDate={today()} />
      {first && news ? <TellCircle value={tell} onChange={setTell} /> : null}
      {existing ? null : <VaccinePicker value={vaccines} onChange={setVaccines} />}
      <Text variant="small" tone="muted">
        {first ? 'Twins? Save the first baby, then add the other one from Profile → Your family.' : 'Vaccine dates are worked out from the birth date.'}
      </Text>
      {existing ? <Button label="Remove baby" icon="trash" variant="danger" size="md" onPress={() => void remove()} /> : null}
    </Screen>
  );
}
