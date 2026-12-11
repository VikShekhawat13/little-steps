import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Card, Hero, Screen, Text } from '@/components/ui';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  intro: string;
  arriving: string;
  features: string[];
};

/** Placeholder for tabs whose features land in the next milestone. */
export function ComingSoon({ icon, title, intro, arriving, features }: Props) {
  const { c } = useTheme();
  return (
    <Screen header={
      <Hero compact>
        <View style={styles.heroIcon}>
          <Ionicons name={icon} size={28} color="#FFFFFF" />
        </View>
        <Text variant="title" tone="onPrimary">
          {title}
        </Text>
        <Text tone="onPrimary" style={styles.dim}>
          {intro}
        </Text>
      </Hero>
    }>
      <Card style={styles.card}>
        <View style={[styles.badge, { backgroundColor: c.secondarySoft }]}>
          <Ionicons name="time" size={16} color={c.secondary} />
          <Text variant="label" tone="secondary">
            ARRIVING {arriving.toUpperCase()}
          </Text>
        </View>
        <Text variant="heading">What you’ll be able to do</Text>
        <View style={styles.list}>
          {features.map((f) => (
            <View key={f} style={styles.item}>
              <Ionicons name="checkmark-circle" size={20} color={c.accent} />
              <Text style={styles.flex}>{f}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  dim: { opacity: 0.92 },
  card: { marginTop: -space.xxl, gap: space.md },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: 999,
  },
  list: { gap: space.md },
  item: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
});
