import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import type { Reason } from '@/features/plan/compare';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

/** Shown in place of something the Family plan opens, only after the parent tapped it. */
export function PlanHint({ title, body, reason }: { title: string; body: string; reason: Reason }) {
  const { c } = useTheme();
  return (
    <Card tone="secondary" style={styles.card}>
      <View style={styles.row}>
        <Ionicons name="sparkles" size={22} color={c.secondary} />
        <Text variant="heading" style={styles.flex}>
          {title}
        </Text>
      </View>
      <Text>{body}</Text>
      <Button label="Compare Free and Family" size="md" variant="secondary" onPress={() => router.push({ pathname: '/plans', params: { reason } })} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
});
