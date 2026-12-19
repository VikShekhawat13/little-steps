import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { track } from '@/features/analytics/usage';
import { usePlan } from '@/features/plan/store';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { palettes, radius, space, type Look } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Drawing, Elephant, HeartShape, Plant } from './art';
import { crayons } from './crayons';
import { Moon, Star } from './SkyScene';

const looks: { id: Look; name: string; about: string; family?: boolean }[] = [
  { id: 'classic', name: 'Classic', about: 'Soft, simple and calm' },
  { id: 'jungle', name: 'Little Jungle', about: 'Two elephants in a jungle that grows with your weeks', family: true },
  { id: 'sky', name: 'Little Sky', about: 'What you note lights up the sky, and morning comes in its own time', family: true },
  { id: 'crayon', name: 'Crayon Box', about: 'A sketchbook of your life that you colour in' },
];

/** Choose the look of the app. It changes straight away, on this phone only. */
export function LookPicker() {
  const { c, look, scheme, shape } = useTheme();
  const setSetting = useSettings((s) => s.set);
  const { open } = usePlan();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Theme" style={styles.list}>
      {looks.map((l) => {
        const selected = l.id === look;
        // Somebody who already uses it keeps it when a plan ends.
        const closed = !!l.family && !open && !selected;
        return (
          <Pressable
            key={l.id}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            accessibilityLabel={`${l.name}. ${l.about}${closed ? '. In the Family plan' : ''}`}
            onPress={() => {
              if (selected) return;
              if (closed) return router.push({ pathname: '/plans', params: { reason: 'looks' } });
              void haptic.success();
              void setSetting('look', l.id);
              track('look_changed', { look: l.id });
            }}
            style={({ pressed }) => [
              styles.row,
              {
                borderRadius: shape.card,
                backgroundColor: selected ? c.primarySoft : c.surface,
                borderColor: selected ? c.primary : c.border,
              },
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.preview, { backgroundColor: palettes[l.id][scheme].gradient[1] }]}>
              <Preview look={l.id} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{l.name}</Text>
              <Text variant="small" tone="muted">
                {closed ? 'In the Family plan' : l.about}
              </Text>
            </View>
            <Ionicons
              name={selected ? 'checkmark-circle' : closed ? 'sparkles' : 'ellipse-outline'}
              size={24}
              color={selected ? c.primary : c.textMuted}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

function Preview({ look }: { look: Look }) {
  const { scheme } = useTheme();
  const p = palettes[look][scheme];
  if (look === 'jungle') {
    return (
      <>
        <Elephant size={46} body="#B7D3DE" ear="#8DB1C1" ink="#1B3A2B" wearing="flowers" />
        <Plant size={28} kind="fern" light={scheme === 'light'} />
      </>
    );
  }
  if (look === 'sky') {
    return (
      <>
        <Star size={14} />
        <Moon size={44} />
        <Star size={10} />
      </>
    );
  }
  if (look === 'crayon') {
    return (
      <>
        <Drawing id="house" size={42} ink={p.onHero} paper={p.surface} color={crayons[0]} />
        <Drawing id="tree" size={32} ink={p.onHero} paper={p.surface} color={crayons[2]} />
      </>
    );
  }
  return <HeartShape size={30} color={p.onHero} />;
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, paddingRight: space.md, borderWidth: 2 },
  pressed: { transform: [{ scale: 0.98 }] },
  preview: {
    width: 84,
    height: 60,
    borderRadius: radius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  flex: { flex: 1 },
});
