import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HelpTip } from '@/components/coachmarks/Coachmarks';
import { Button, Card, EmptyState, NOTE_MAX, Screen, showToast, Text, TextField } from '@/components/ui';
import { MoodMark, ShapePicker, WeatherPicker } from '@/features/journal/MoodStyles';
import { addEntry, deleteEntry, moodOf, updateEntry, useJournal, type JournalEntry, type MoodValue } from '@/features/journal/repo';
import { useSettings } from '@/features/settings/store';
import { useScreenStyle } from '@/features/settings/useScreenStyle';
import { confirm } from '@/lib/confirm';
import { dayOf, formatTime, relativeDay } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

export default function Journal() {
  const { c } = useTheme();
  const style = useScreenStyle('mood');
  const { data } = useJournal();
  const sharing = useSettings((s) => s.meShare.includes('mood'));
  const [editing, setEditing] = useState<JournalEntry | null>(null);

  return (
    <Screen noTopInset>
      <View style={styles.head}>
        <Text tone="muted" style={styles.flex}>
          {sharing
            ? 'Your words stay on this phone, just for you. Your partner can see the face you pick, because you chose to share your mood.'
            : 'A quiet place just for you. It stays on this phone and is not shared with your partner, even when sync is on.'}
        </Text>
        <HelpTip
          id="journal.private"
          title="Only on this phone"
          body="Your words are never uploaded, so they can’t be restored from the backup if you lose this phone. Use Profile → Export my data to keep a copy."
        />
      </View>
      <Entry key={editing?.id ?? 'new'} existing={editing} style={style} onDone={() => setEditing(null)} />

      <Card tone="secondary" style={styles.help} onPress={() => router.push('/care/help')} accessibilityLabel="Numbers to call if you need someone to talk to">
        <Ionicons name="call" size={20} color={c.secondary} />
        <Text variant="small" style={styles.flex}>
          Feeling low, worried or overwhelmed? You don’t have to wait until it gets worse. Free help is a call away.
        </Text>
        <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
      </Card>

      <Text variant="heading">Earlier</Text>
      {data?.length ? (
        data.map((e) => {
          const mood = moodOf(e.mood);
          return (
            <Card
              key={e.id}
              style={styles.entry}
              onPress={() => setEditing(e)}
              accessibilityLabel={`${mood?.label ?? 'Note'}, ${relativeDay(dayOf(e.at))}. Edit`}
            >
              <MoodMark mood={e.mood} style={style} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{mood?.label ?? 'Note'}</Text>
                {e.note ? <Text>{e.note}</Text> : null}
                <Text variant="small" tone="muted">
                  {relativeDay(dayOf(e.at))}, {formatTime(e.at)}
                </Text>
              </View>
            </Card>
          );
        })
      ) : (
        <EmptyState icon="book-outline" title="Nothing written yet" body={style === 'standard' ? 'One word is enough. So is just a sky.' : 'One word is enough. So is just a shape.'} />
      )}
    </Screen>
  );
}

function Entry({ existing, style, onDone }: { existing: JournalEntry | null; style: 'standard' | 'other'; onDone: () => void }) {
  const [mood, setMood] = useState<MoodValue | null>((existing?.mood?.toString() as MoodValue | undefined) ?? null);
  const [note, setNote] = useState(existing?.note ?? '');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const value = mood ? Number(mood) : null;
      if (existing) await updateEntry(existing, value, note);
      else await addEntry(value, note);
      haptic.success();
      showToast('Saved', 'checkmark-circle');
      setMood(null);
      setNote('');
      onDone();
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const ok = await confirm({ title: 'Delete this entry?', message: 'It is removed from this phone.', confirmLabel: 'Delete', destructive: true });
    if (!ok) return;
    await deleteEntry(existing.id);
    onDone();
  };

  return (
    <Card style={styles.form}>
      {style === 'standard' ? (
        <WeatherPicker label={existing ? 'Change this entry' : 'How are you, really?'} value={mood} onChange={setMood} />
      ) : (
        <ShapePicker label={existing ? 'Change this entry' : 'Slide to how today feels'} value={mood} onChange={setMood} />
      )}
      <TextField label="A few words (optional)" placeholder="Whatever is on your mind" value={note} onChangeText={setNote} maxLength={NOTE_MAX} multiline />
      <Button label="Save" icon="checkmark" disabled={!mood && !note.trim()} loading={busy} onPress={() => void save()} />
      {existing ? (
        <View style={styles.row}>
          <Button label="Cancel" variant="ghost" size="md" style={styles.flex} onPress={onDone} />
          <Button label="Delete" variant="danger" size="md" style={styles.flex} onPress={() => void remove()} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  form: { gap: space.md },
  help: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  entry: { flexDirection: 'row', gap: space.md },
  row: { flexDirection: 'row', gap: space.md },
  flex: { flex: 1 },
});
