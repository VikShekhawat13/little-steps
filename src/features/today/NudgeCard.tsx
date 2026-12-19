import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { setUsageStats, track, usageConfigured } from '@/features/analytics/usage';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { syncConfigured } from '@/sync/supabase';
import { useSync } from '@/sync/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { useAboutOpen } from './AboutCard';
import { laterFrom, pickNudge, type NudgeId } from './nudgeRules';

/** When this app session began: the module loads once per start of the app. */
const SESSION_START = Date.now();

const COPY: Record<NudgeId, { icon: keyof typeof Ionicons.glyphMap; title: string; body: string; yes: string; link?: string }> = {
  sync: {
    icon: 'cloud-done',
    title: 'Keep your entries safe',
    body: 'Turn on backup, so a lost or new phone doesn’t mean starting over. Everything is locked on your phone before it leaves, so we can’t read it. Only your family’s phones can.',
    yes: 'Turn on backup',
  },
  usage: {
    icon: 'stats-chart',
    title: 'Help us make Little Steps better',
    body: 'Share anonymous usage statistics: which screens you open and for how long. Never what you write, never your name or email. You can turn it off any time in your profile.',
    yes: 'Yes, share anonymously',
    link: 'What exactly is shared?',
  },
  suggest: {
    icon: 'bulb',
    title: 'How is it going?',
    body: 'Tell us one thing that would make Little Steps better for you. We read every message.',
    yes: 'Suggest an idea',
  },
};

/** One gentle question at a time, near the top of Today. Each can be put off or turned off for good. */
export function NudgeCard() {
  const { c } = useTheme();
  const answers = useSettings((s) => s.nudges);
  const firstUsedAt = useSettings((s) => s.firstUsedAt);
  const usageOn = useSettings((s) => s.usageStats);
  const set = useSettings((s) => s.set);
  const syncOn = useSync((s) => s.status === 'on');
  const [now] = useState(() => Date.now());
  // One question at a time: "About you" comes first.
  const aboutOpen = useAboutOpen();
  // The new reminders are asked about in "Needs you" first.
  const choosing = useSettings((s) => s.notifyChoice == null && !s.attentionDone.includes('choose'));
  const id = aboutOpen || choosing ? null : pickNudge({ now, firstUsedAt, sessionStart: SESSION_START, answers, syncConfigured, syncOn, usageConfigured, usageOn });

  useEffect(() => {
    if (id) track('nudge', { nudge: id, answer: 'shown' });
  }, [id]);

  if (!id) return null;
  const copy = COPY[id];

  const answer = async (a: 'yes' | 'later' | 'never') => {
    haptic.tap();
    // Turning statistics on first, so this answer is the first thing they count.
    if (id === 'usage' && a === 'yes') await setUsageStats(true);
    track('nudge', { nudge: id, answer: a });
    const next = a === 'later' ? { later: laterFrom(id, Date.now()) } : a === 'never' || id !== 'sync' ? { never: true } : {};
    await set('nudges', { ...answers, [id]: next });
    if (a === 'yes' && id === 'sync') router.push('/settings/sync');
    if (a === 'yes' && id === 'suggest') router.push('/settings/suggest');
  };

  return (
    <Card tone="accent" style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
          <Ionicons name={copy.icon} size={22} color={c.accent} />
        </View>
        <Text variant="heading" style={styles.flex}>
          {copy.title}
        </Text>
      </View>
      <Text variant="small">{copy.body}</Text>
      {copy.link ? (
        <Text variant="small" tone="primary" accessibilityRole="link" onPress={() => router.push('/settings/privacy')}>
          {copy.link}
        </Text>
      ) : null}
      <Button label={copy.yes} size="md" onPress={() => void answer('yes')} />
      <View style={styles.row}>
        <Button label="Remind me later" variant="ghost" size="md" style={styles.flex} onPress={() => void answer('later')} />
        <Button label="Don’t show again" variant="ghost" size="md" style={styles.flex} onPress={() => void answer('never')} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
