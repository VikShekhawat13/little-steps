import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CoachTarget, HelpTip } from '@/components/coachmarks/Coachmarks';
import { Button, Card, CheckRow, ChipGroup, EmptyState, showToast, Text } from '@/components/ui';
import { CATEGORY_LABEL, hintFor, schedulePacks, type ScheduleCategory, type SchedulePack } from '@/content/schedules';
import { confirm } from '@/lib/confirm';
import { formatDate, today } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { groupByTime, splitSchedule } from './group';
import { addSchedulePack, packOf, removeSchedulePack, setScheduleStatus, useSchedule, type ScheduleItem, type ScheduleSubject } from './repo';

export function CategoryTag({ category }: { category: ScheduleCategory }) {
  const { c } = useTheme();
  const bg = {
    national_uip: c.accentSoft,
    recommended_iap: c.secondarySoft,
    recommended_fogsi: c.secondarySoft,
    test: c.surfaceAlt,
    custom: c.primarySoft,
  }[category];
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <Text variant="label">{CATEGORY_LABEL[category]}</Text>
    </View>
  );
}

function ItemRow({ item }: { item: ScheduleItem }) {
  const hint = hintFor(item.template_ref);
  const toggle = async () => {
    const done = item.status !== 'done';
    await setScheduleStatus(item.id, done ? 'done' : 'planned', today());
    if (done) showToast('Marked as done today. Tap the name to change the date', 'checkmark-circle');
  };
  const status =
    item.status === 'done' ? `Done${item.done_date ? ` on ${formatDate(item.done_date)}` : ''}` : item.status === 'skipped' ? 'Not needed' : null;
  return (
    <CheckRow
      checked={item.status === 'done'}
      strike={false}
      onToggle={() => void toggle()}
      title={item.name}
      subtitle={status ?? hint ?? undefined}
      tag={<CategoryTag category={item.category} />}
      onPress={() => router.push({ pathname: '/care/vaccine', params: { id: item.id } })}
    />
  );
}

function Groups({ items }: { items: ScheduleItem[] }) {
  return groupByTime(items).map((g) => (
    <View key={g.key} style={styles.group}>
      <Text variant="bodyStrong">
        {g.title}
        {g.date ? (
          <Text variant="small" tone="muted">
            {'  '}from {formatDate(g.date)}
          </Text>
        ) : null}
      </Text>
      <Card style={styles.list}>
        {g.items.map((i) => (
          <ItemRow key={i.id} item={i} />
        ))}
      </Card>
    </View>
  ));
}

/** The Vaccines & tests half of the Calendar tab. */
export function ScheduleView() {
  const { c } = useTheme();
  const { data } = useSchedule();
  const [picked, setPicked] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  if (!data) return null;

  const subject = data.subjects.find((s) => s.id === picked) ?? data.subjects[0];
  if (!subject) return null;
  const mine = data.items.filter((i) => i.subject_id === subject.id);
  const packs = schedulePacks.filter((p) => p.subject === subject.subject);
  const used = new Set(mine.map((i) => packOf(i)?.id));
  const missing = subject.over ? [] : packs.filter((p) => !used.has(p.id));
  const { started, ahead, settled } = splitSchedule(mine, today());
  const bothChildPacks = used.has('child-uip') && used.has('child-iap');

  const add = async (pack: SchedulePack) => {
    setAdding(pack.id);
    try {
      await addSchedulePack(pack, subject.id);
      haptic.success();
      showToast(`${pack.title} added`, 'checkmark-circle');
    } finally {
      setAdding(null);
    }
  };

  return (
    <>
      {data.subjects.length > 1 ? (
        <ChipGroup
          label="For"
          compact
          options={data.subjects.map((s) => ({ value: s.id, label: s.name }))}
          value={subject.id}
          onChange={(v) => v && setPicked(v)}
        />
      ) : null}

      {missing.length ? (
        <CoachTarget id="schedule.packs" style={styles.packs}>
          <View style={styles.head}>
            <Text variant="heading" style={styles.flex}>
              Ready-made lists
            </Text>
            {subject.subject === 'child' ? (
              <HelpTip
                id="schedule.which"
                title="National or Recommended?"
                body="National (UIP) is the government’s list, free at government centres. Recommended (IAP) is the paediatricians’ list, usual at private clinics, with some extra vaccines. Ask your baby’s doctor which one they follow, and add that one."
              />
            ) : null}
          </View>
          {missing.map((p) => (
            <Card key={p.id} style={styles.pack}>
              <Text variant="bodyStrong">{p.title}</Text>
              <Text variant="small" tone="muted">
                {p.about}
              </Text>
              <Button
                label={`Add ${p.items.length} items`}
                icon="add"
                variant="secondary"
                size="md"
                loading={adding === p.id}
                onPress={() => void add(p)}
                style={styles.left}
                accessibilityHint={`Adds ${p.title}`}
              />
            </Card>
          ))}
        </CoachTarget>
      ) : null}

      {bothChildPacks ? (
        <Card tone="secondary" style={styles.notice}>
          <Ionicons name="information-circle" size={20} color={c.secondary} />
          <Text variant="small" style={styles.flex}>
            You added both lists, so some vaccines appear twice. Ask your baby’s doctor which list they follow. You can remove the other one below.
          </Text>
        </Card>
      ) : null}

      {started.length ? (
        <>
          <Text variant="heading">Now or earlier</Text>
          <Text variant="small" tone="muted" style={styles.lead}>
            The usual time for these has started. Tick what’s already done, and ask your doctor about the rest.
          </Text>
          <Groups items={started} />
        </>
      ) : null}

      {ahead.length ? (
        <>
          <Text variant="heading">Coming up</Text>
          <Groups items={ahead} />
        </>
      ) : null}

      {!mine.length ? (
        <EmptyState icon="medkit-outline" title="Nothing here yet" body="Add a ready-made list, or add your own vaccine or test." />
      ) : null}

      <Button
        label="Add your own"
        icon="add-circle-outline"
        variant="secondary"
        onPress={() => router.push({ pathname: '/care/vaccine', params: { subject: subject.id } })}
      />

      {settled.length ? (
        <>
          <Button
            label={showDone ? 'Hide done' : `Show done (${settled.length})`}
            icon={showDone ? 'chevron-up' : 'chevron-down'}
            variant="ghost"
            size="md"
            onPress={() => setShowDone((s) => !s)}
          />
          {showDone ? (
            <Card style={styles.list}>
              {settled.map((i) => (
                <ItemRow key={i.id} item={i} />
              ))}
            </Card>
          ) : null}
        </>
      ) : null}

      <Sources packs={packs.filter((p) => used.has(p.id))} subject={subject} />
    </>
  );
}

function Sources({ packs, subject }: { packs: SchedulePack[]; subject: ScheduleSubject }) {
  const remove = async (pack: SchedulePack) => {
    const ok = await confirm({
      title: `Remove “${pack.title}”?`,
      message: 'Every item of this list is removed, also the ones you ticked or changed. Items you added yourself stay.',
      confirmLabel: 'Remove list',
      destructive: true,
    });
    if (!ok) return;
    await removeSchedulePack(pack.id, subject.id);
    showToast(`${pack.title} removed`, 'trash');
  };
  return (
    <View style={styles.sources}>
      <Text variant="small" tone="muted">
        Dates are only a guide, worked out from your {subject.subject === 'child' ? 'baby’s birth date' : 'due date'}. Your doctor decides what is right
        and when. Please don’t add results here.
      </Text>
      {packs.map((p) => (
        <Card key={p.id} style={styles.pack}>
          <Text variant="small" tone="muted">
            {p.title}. Source: {p.source}. List version {p.version}.
          </Text>
          <Button label={`Remove ${p.title}`} variant="ghost" size="md" onPress={() => void remove(p)} style={styles.left} />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, marginTop: 2 },
  group: { gap: space.sm },
  list: { padding: space.xs },
  lead: { marginTop: -space.md },
  packs: { gap: space.md },
  pack: { gap: space.sm },
  left: { alignSelf: 'flex-start' },
  head: { flexDirection: 'row', alignItems: 'center' },
  notice: { flexDirection: 'row', gap: space.md },
  sources: { gap: space.md },
  flex: { flex: 1 },
});
