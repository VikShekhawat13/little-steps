import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { syncNoticePoints } from './notice';

/** The sync notice. `short` folds it to one line with "Read again", once the parent has read it at sign-in. */
export function SyncNotice({ short = false }: { short?: boolean }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  if (short && !open) {
    return (
      <Card style={styles.short}>
        <Ionicons name="lock-closed" size={18} color={c.accent} />
        <Text variant="small" tone="muted" style={styles.flex}>
          Encrypted on this phone, stored in India, and shared only with your partner.{' '}
          <Text variant="small" tone="primary" accessibilityRole="link" onPress={() => setOpen(true)}>
            Read again
          </Text>
        </Text>
      </Card>
    );
  }
  return (
    <Card style={styles.card}>
      {syncNoticePoints.map((p) => (
        <View key={p.title} style={styles.row}>
          <View style={[styles.icon, { backgroundColor: c.accentSoft }]}>
            <Ionicons name={p.icon} size={18} color={c.accent} />
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{p.title}</Text>
            <Text variant="small" tone="muted">
              {p.body}
            </Text>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  short: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  row: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});
