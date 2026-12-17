import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HelpTip } from '@/components/coachmarks/Coachmarks';
import { Button, Card, ListRow, Screen, showToast, Text, TextField } from '@/components/ui';
import { stageOf, useHousehold } from '@/features/household/repo';
import { MatchCard, NameDeck } from '@/features/names/NameDeck';
import { NAME_MAX, nameLists, type Answer, type BabyName, type NameLists } from '@/features/names/names';
import { answerName, suggestName, useNames } from '@/features/names/repo';
import { addPartner, myId, usePeople } from '@/features/people/repo';
import { otherRole, roleLabel } from '@/features/people/roles';
import { FREE_NAMES } from '@/features/plan/plan';
import { PlanHint } from '@/features/plan/PlanHint';
import { usePlan } from '@/features/plan/store';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

const GROUPS: { key: keyof Omit<NameLists, 'deck'>; title: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'agreed', title: 'You both love', icon: 'heart' },
  { key: 'maybe', title: 'Maybe', icon: 'cloud' },
  { key: 'waiting', title: 'Waiting for an answer', icon: 'hourglass' },
  { key: 'passed', title: 'Not this one', icon: 'paper-plane' },
];

export default function Names() {
  const { c } = useTheme();
  const expecting = stageOf(useHousehold().data) !== 'parent';
  const { me, role, people, partner } = usePeople();
  const rows = useNames().data;
  const namesSeen = useSettings((s) => s.namesSeen);
  const setSetting = useSettings((s) => s.set);
  /** Set while the other parent holds this phone. */
  const [guest, setGuest] = useState<string | null>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    void myId();
  }, []);

  if (!rows || !me) return <Screen noTopInset>{null}</Screen>;

  const viewer = guest ?? me;
  const lists = nameLists(rows, viewer, now);
  // Also catches names the partner said yes to on their own phone.
  const news = lists.agreed.filter((r) => !namesSeen.includes(r.id));
  const partnerLabel = partner ? roleLabel(partner.role, expecting) : 'your partner';
  const who = (id: string) => {
    if (id === viewer) return 'you';
    const person = people.find((p) => p.id === id);
    if (person) return roleLabel(person.role, expecting);
    return id === me && role ? roleLabel(role, expecting) : 'your partner';
  };

  const hand = async () => {
    haptic.press();
    if (guest) return setGuest(null);
    setGuest(partner?.id ?? (await addPartner(otherRole(role))));
  };

  const onAnswer = async (row: BabyName, answer: Answer) => {
    await answerName(row, answer, viewer);
    if (answer === 'maybe') showToast(`${row.name} floats back in a week`, 'cloud');
    if (answer === 'no') showToast('Off it flies. You can change your mind any time', 'paper-plane');
  };

  return (
    <Screen noTopInset>
      <Card tone="secondary" style={styles.row}>
        <Ionicons name={guest ? 'swap-horizontal' : 'people'} size={22} color={c.secondary} />
        <View style={styles.flex}>
          <Text variant="bodyStrong">{guest ? `Hello, ${partner ? partnerLabel : 'there'}!` : 'One phone, two parents?'}</Text>
          <Text variant="small">{guest ? 'These are your cards now.' : 'Hand it over, and your partner answers here.'}</Text>
        </View>
        <Button label={guest ? 'Hand back' : 'Hand over'} size="md" variant="ghost" onPress={() => void hand()} />
      </Card>

      {news.length ? (
        <MatchCard key={news.map((r) => r.id).join()} names={news.map((r) => r.name)} onDone={() => void setSetting('namesSeen', [...namesSeen, ...news.map((r) => r.id)])} />
      ) : lists.deck.length ? (
        <NameDeck key={viewer} deck={lists.deck} from={(r) => who(r.suggested_by)} onAnswer={(r, a) => void onAnswer(r, a)} />
      ) : (
        <Card style={styles.empty}>
          <Text variant="display">💌</Text>
          <Text variant="heading" align="center">
            {rows.length ? 'No cards for you right now' : 'Find a name you both love'}
          </Text>
          <Text tone="muted" align="center">
            {rows.length
              ? 'Suggest one, and your partner gets a card to answer.'
              : 'One of you suggests a name. The other swipes: right for “Love it”, up for “Maybe”, left for “Not for me”.'}
          </Text>
        </Card>
      )}

      <Suggest viewer={viewer} key={`suggest-${viewer}`} />

      {rows.length ? (
        <View style={styles.head}>
          <Text variant="title" style={styles.flex}>
            Our list
          </Text>
          <HelpTip
            id="names.list"
            title="How names get here"
            body="A name is on “You both love” when one suggested it and the other said “Love it”. Tap a name to change your answer, edit it or take it off the list."
          />
        </View>
      ) : null}
      {GROUPS.map((g) =>
        lists[g.key].length ? (
          <View key={g.key} style={styles.group}>
            <View style={styles.head}>
              <Ionicons name={g.icon} size={18} color={g.key === 'agreed' ? c.primary : c.textMuted} />
              <Text variant="heading">{g.title}</Text>
            </View>
            <Card style={styles.list}>
              {lists[g.key].map((r) => (
                <ListRow
                  key={r.id}
                  icon={g.icon}
                  iconTone={g.key === 'agreed' ? 'primary' : g.key === 'maybe' ? 'secondary' : 'accent'}
                  title={r.name}
                  subtitle={`Suggested by ${who(r.suggested_by)}${r.reason ? ` · ${r.reason}` : ''}`}
                  onPress={() => router.push({ pathname: '/care/name', params: { id: r.id, as: viewer } })}
                />
              ))}
            </Card>
          </View>
        ) : null
      )}
    </Screen>
  );
}

function Suggest({ viewer }: { viewer: string }) {
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(false);
  const { open } = usePlan();

  const send = async () => {
    setBusy(true);
    try {
      const result = await suggestName(viewer, name, reason, open ? undefined : FREE_NAMES);
      setFull(result === 'full');
      if (result === 'full') return;
      if (result === 'already') return showToast(`${name.trim()} is already on your list`, 'list');
      if (result === 'sent') {
        haptic.success();
        showToast('Your partner has a new card', 'heart');
      }
      setName('');
      setReason('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.form}>
      <Text variant="heading">Suggest a name</Text>
      <TextField label="Name" value={name} onChangeText={setName} maxLength={NAME_MAX} autoCapitalize="words" autoCorrect={false} />
      <TextField label="Why I like it (optional)" value={reason} onChangeText={setReason} maxLength={120} placeholder="e.g. it means star" />
      <Button label="Add to the pile" icon="add" disabled={!name.trim()} loading={busy} onPress={() => void send()} />
      {full && !open ? (
        <PlanHint
          reason="names"
          title={`Your ${FREE_NAMES} places are taken`}
          body="A name gives its place back when the answer is “Not for me”, or when you take it off the list. With the Family plan there is no limit."
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  group: { gap: space.sm },
  list: { padding: space.xs },
  form: { gap: space.sm },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl },
  flex: { flex: 1 },
});
