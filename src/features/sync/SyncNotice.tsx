import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { syncNoticePoints } from './notice';

export function SyncNotice() {
  const { c } = useTheme();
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
  row: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});
