import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from '@/theme/tokens';
import { Card } from './Card';
import { Text } from './Text';

/** A titled group of rows, as on More and the profile. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="label" tone="muted" style={styles.title} accessibilityRole="header">
        {title.toUpperCase()}
      </Text>
      <Card style={styles.card}>{children}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  title: { marginLeft: space.sm },
  card: { padding: space.xs },
});
