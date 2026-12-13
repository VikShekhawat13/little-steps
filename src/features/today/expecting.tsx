import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, showToast, Text } from '@/components/ui';
import { ideaFor, type IdeaLink } from '@/content/weekIdeas';
import { addPack } from '@/features/checklists/repo';
import { useLetters } from '@/features/letters/repo';
import { nameLists } from '@/features/names/names';
import { useNames } from '@/features/names/repo';
import { RolePicker } from '@/features/people/RolePicker';
import { useSettings } from '@/features/settings/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export async function openHospitalBag() {
  // Adding a list that is already there changes nothing, so this also just opens it.
  router.push({ pathname: '/care/list', params: { id: await addPack('hospital_bag') } });
}

/** Asked once on each phone, also after joining a partner's family. */
export function RoleCard() {
  const asked = useSettings((s) => s.roleAsked);
  const set = useSettings((s) => s.set);
  if (asked) return null;
  return (
    <Card style={styles.card}>
      <Text variant="heading">Who’s using this phone?</Text>
      <Text variant="small" tone="muted">
        It only changes what you see first. You can both do everything, and change this any time in More.
      </Text>
      <RolePicker expecting onDone={() => showToast('Lovely. This is your Today now', 'heart')} />
      <Button label="Skip" variant="ghost" size="md" onPress={() => void set('roleAsked', true)} />
    </Card>
  );
}

const links: Record<IdeaLink, { label: string; open: () => void }> = {
  letters: { label: 'Write it here', open: () => router.push('/care/letters') },
  names: { label: 'Open the names', open: () => router.push('/care/names') },
  bag: { label: 'Open the bag list', open: () => void openHospitalBag() },
  ready: { label: 'Open Ready for the day', open: () => router.push('/care/ready') },
  journal: { label: 'Open my journal', open: () => router.push('/care/journal') },
  visit: { label: 'Add a visit', open: () => router.push('/care/visit-edit') },
  lists: { label: 'Open the lists', open: () => router.push('/lists') },
};

export function WeekIdea({ week }: { week: number }) {
  const role = useSettings((s) => s.role);
  const idea = ideaFor(week, role);
  const link = idea.go ? links[idea.go] : null;
  return (
    <Card tone="secondary" style={styles.card}>
      <Text variant="label" tone="secondary">
        THIS WEEK, IF YOU LIKE
      </Text>
      <Text variant="heading">{idea.text}</Text>
      {link ? <Button label={link.label} variant="ghost" size="md" onPress={link.open} style={styles.start} /> : null}
    </Card>
  );
}

export function ReadyCard() {
  return <LinkCard emoji="🎒" title="Ready for the day" body="Timer, hospital, bag and who to call, in one place" to="/care/ready" />;
}

export function NamesCard() {
  const rows = useNames().data;
  const me = useSettings((s) => s.personId);
  const seen = useSettings((s) => s.namesSeen);
  const [now] = useState(() => Date.now());
  const lists = nameLists(rows ?? [], me ?? '', now);
  const news = lists.deck.length > 0 || lists.agreed.some((r) => !seen.includes(r.id));
  const n = lists.agreed.length;
  return (
    <LinkCard
      emoji="💌"
      tone={news ? 'primary' : 'surface'}
      title="Names together"
      body={news ? 'There’s something new for you two' : n ? `${n} name${n === 1 ? '' : 's'} you both love` : 'Swipe until you both love one'}
      to="/care/names"
    />
  );
}

export function LettersCard() {
  const n = useLetters().data?.length ?? 0;
  return (
    <LinkCard
      emoji="✍️"
      title="Letters to baby"
      body={n ? `${n} letter${n === 1 ? '' : 's'} to read together one day` : 'A few words to read together one day'}
      to="/care/letters"
    />
  );
}

type LinkCardProps = {
  emoji: string;
  title: string;
  body: string;
  to: '/care/ready' | '/care/names' | '/care/letters';
  tone?: 'surface' | 'primary';
};

function LinkCard({ emoji, title, body, to, tone }: LinkCardProps) {
  const { c } = useTheme();
  return (
    <Card style={styles.row} tone={tone} onPress={() => router.push(to)} accessibilityLabel={`${title}. ${body}`}>
      <Text variant="title">{emoji}</Text>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="small" tone="muted">
          {body}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  start: { alignSelf: 'flex-start', marginTop: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
});
