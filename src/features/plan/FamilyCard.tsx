import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { space, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

import { usePlan } from './store';

const PERKS: { icon: keyof typeof Ionicons.glyphMap; text: string }[] = [
  { icon: 'people-circle', text: 'Grandparents follow along' },
  { icon: 'heart', text: 'Unlimited names' },
  { icon: 'stats-chart', text: 'Every week and trend' },
];

/**
 * The Family plan, easy to find at the top of More and in the profile: while on Free, and during the trial. Opens the comparison.
 * Hidden when the plan is bought or a gift, and when everything is open for everyone.
 */
export function FamilyCard() {
  const { c } = useTheme();
  const plan = usePlan();
  if (!plan.limited || (plan.family && plan.source !== 'trial')) return null;
  const trial = plan.source === 'trial';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/plans', params: { reason: 'explore' } })}
      accessibilityRole="button"
      style={({ pressed }) => [styles.card, { backgroundColor: c.primarySoft, borderColor: c.primary, opacity: pressed ? 0.85 : 1 }]}
    >
      <View style={styles.row}>
        <Ionicons name="sparkles" size={22} color={c.primary} />
        <Text variant="heading" style={[styles.flex, { color: c.primary }]}>
          {trial ? `Family: ${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'} left of your trial` : 'Little Steps Family'}
        </Text>
        <Ionicons name="chevron-forward" size={20} color={c.primary} />
      </View>
      <View style={styles.perks}>
        {PERKS.map((p) => (
          <View key={p.icon} style={[styles.perk, { backgroundColor: c.surface }]}>
            <Ionicons name={p.icon} size={14} color={c.primary} />
            <Text variant="small">{p.text}</Text>
          </View>
        ))}
      </View>
      <Text variant="small" tone="muted">
        {trial ? 'Compare Free and Family, and keep it if you like it.' : 'Compare Free and Family. Free stays free.'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: radius.md, padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  perks: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.sm, paddingVertical: 4, borderRadius: radius.pill },
});
