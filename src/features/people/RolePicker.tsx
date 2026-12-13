import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { chooseRole, continueAs, usePeople, type Person } from './repo';
import { roleLabel, ROLES, type Role } from './roles';

/** Three friendly choices. Asks once more when someone in the family already has that role. */
export function RolePicker({ expecting, onDone }: { expecting: boolean; onDone?: () => void }) {
  const { c } = useTheme();
  const { role } = usePeople();
  const [same, setSame] = useState<Person | null>(null);

  const pick = async (value: Role, isNew = false) => {
    haptic.tap();
    const person = await chooseRole(value, isNew);
    setSame(person);
    if (!person) onDone?.();
  };
  const itsMe = async (person: Person) => {
    await continueAs(person);
    setSame(null);
    onDone?.();
  };

  if (same) {
    return (
      <View style={styles.wrap}>
        <Text variant="bodyStrong">Your family already has a {roleLabel(same.role, expecting)}. Is that you?</Text>
        <Text variant="small" tone="muted">
          Say yes if you used the app on another phone, or answered name cards on your partner’s phone.
        </Text>
        <View style={styles.row}>
          <Button label="Yes, it’s me" size="md" style={styles.flex} onPress={() => void itsMe(same)} />
          <Button label="No, I’m new" variant="ghost" size="md" style={styles.flex} onPress={() => void pick(same.role, true)} />
        </View>
      </View>
    );
  }

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Who are you?" style={styles.row}>
      {ROLES.map((r) => {
        const selected = role === r.value;
        const label = roleLabel(r.value, expecting);
        return (
          <Pressable
            key={r.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            accessibilityHint={expecting ? r.about : undefined}
            onPress={() => void pick(r.value)}
            style={({ pressed }) => [
              styles.choice,
              { backgroundColor: selected ? c.primarySoft : c.surface, borderColor: selected ? c.primary : c.border },
              pressed && { transform: [{ scale: 0.96 }] },
            ]}
          >
            <Text style={styles.emoji}>{r.emoji}</Text>
            <Text variant="small" align="center">
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  flex: { flex: 1 },
  choice: { flex: 1, alignItems: 'center', gap: space.xs, borderWidth: 1.5, borderRadius: radius.md, paddingVertical: space.md, paddingHorizontal: space.xs },
  emoji: { fontSize: 30, lineHeight: 38 },
});
