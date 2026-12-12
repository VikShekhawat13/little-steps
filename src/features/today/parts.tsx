import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { CoachTarget } from '@/components/coachmarks/Coachmarks';
import { Card, Text } from '@/components/ui';
import { useBoot } from '@/features/app/boot';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Building blocks shared by the versions of Today (expecting, new parent, paused). */
export type Action = { icon: keyof typeof Ionicons.glyphMap; label: string; status: string; run: () => void };

export function QuickActions({ actions }: { actions: Action[] }) {
  const { c, look } = useTheme();
  const playful = look !== 'classic';
  return (
    <>
      <View style={styles.sectionHead}>
        <Text variant="heading">Quick actions</Text>
      </View>
      <CoachTarget id="today.actions" style={styles.grid}>
        {actions.map((a, i) => {
          const [bg, fg] = c.tiles[i % 4];
          // The playful looks colour the whole tile; Classic only colours the icon.
          const ink = playful ? { color: fg } : null;
          return (
            <Card key={a.label} style={[styles.action, playful && { backgroundColor: bg }]} accessibilityLabel={a.label} onPress={a.run}>
              <View style={[styles.actionIcon, playful ? styles.actionIconBare : { backgroundColor: bg }]}>
                <Ionicons name={a.icon} size={playful ? 32 : 24} color={fg} />
              </View>
              <Text variant="bodyStrong" style={ink}>
                {a.label}
              </Text>
              <Text variant="label" tone="primary" style={ink}>
                {a.status}
              </Text>
            </Card>
          );
        })}
      </CoachTarget>
    </>
  );
}

export function JournalCard() {
  const { c } = useTheme();
  return (
    <Card style={styles.row} onPress={() => router.push('/care/journal')} accessibilityLabel="Mood journal">
      <Ionicons name="heart-circle" size={30} color={c.primary} />
      <View style={styles.flex}>
        <Text variant="bodyStrong">How are you, really?</Text>
        <Text variant="small" tone="muted">
          A private line or two in your mood journal
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
    </Card>
  );
}

export function PrivacyCard() {
  const { c } = useTheme();
  const encrypted = useBoot((s) => s.encrypted);
  return (
    <CoachTarget id="today.privacy">
      <Card tone="accent" style={styles.privacy} onPress={() => router.push('/settings/privacy')} accessibilityLabel="Privacy details">
        <Ionicons name={encrypted ? 'shield-checkmark' : 'warning'} size={22} color={encrypted ? c.accent : c.warning} />
        <Text variant="small" style={styles.flex}>
          {encrypted ? 'Private and encrypted on this phone. No ads, ever.' : 'Development mode: data on this phone is not encrypted.'}
        </Text>
        <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
      </Card>
    </CoachTarget>
  );
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: 'row', alignItems: 'center', marginBottom: -space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  action: { width: '47.5%', gap: space.sm, padding: space.lg },
  actionIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  actionIconBare: { width: 36, height: 36, alignItems: 'flex-start' },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  flex: { flex: 1 },
});
