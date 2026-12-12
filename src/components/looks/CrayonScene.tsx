import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useSettings } from '@/features/settings/store';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Drawing, StrokeShape, type DrawingId } from './art';
import { crayons } from './crayons';
import { colourWeek } from './journey';
import { crayonLines } from './lines';
import { Burst, Tappable } from './motion';
import { SpeechBubble } from './SpeechBubble';

/** In the order they can be coloured in; `crayon` is the colour each starts with. x and y (from the bottom) are in a 360-wide scene. */
const drawings: { id: DrawingId; x: number; y: number; size: number; name: string; crayon: number }[] = [
  { id: 'sun', x: 300, y: 124, size: 50, name: 'the sun', crayon: 3 },
  { id: 'mug', x: 178, y: 50, size: 36, name: 'the coffee mug', crayon: 1 },
  { id: 'house', x: 6, y: 58, size: 90, name: 'your home', crayon: 0 },
  { id: 'tree', x: 90, y: 60, size: 68, name: 'the tree', crayon: 2 },
  { id: 'books', x: 142, y: 50, size: 34, name: 'the bedtime books', crayon: 4 },
  { id: 'car', x: 278, y: 48, size: 74, name: 'the car', crayon: 1 },
  { id: 'pram', x: 216, y: 52, size: 58, name: 'the pram', crayon: 5 },
  { id: 'balloon', x: 206, y: 118, size: 52, name: 'the balloon', crayon: 0 },
];

const HEIGHT = 178;

/** A page from your own sketchbook. It gains a colour every five weeks, and you choose which crayon. */
export function CrayonScene({ weeks }: { weeks: number }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const s = Math.min(width, 460) / 360;
  const picks = useSettings((v) => v.crayonPicks);
  const setSetting = useSettings((v) => v.set);
  const [text, setText] = useState('This page is yours. Tap a drawing to switch its crayon.');
  const [splash, setSplash] = useState<{ id: DrawingId; n: number }>({ id: 'sun', n: 0 });

  const tap = (i: number) => {
    const d = drawings[i];
    const left = colourWeek(i) - weeks;
    if (left > 0) {
      setText(`You can colour in ${d.name} in ${left} week${left === 1 ? '' : 's'}.`);
      return;
    }
    const next = ((picks[d.id] ?? d.crayon) + 1) % crayons.length;
    void setSetting('crayonPicks', { ...picks, [d.id]: next });
    const lines = crayonLines[d.id];
    setText(lines[next % lines.length]);
    setSplash((p) => ({ id: d.id, n: p.n + 1 }));
  };

  return (
    <View>
      <View style={styles.bubble}>
        <SpeechBubble text={text} />
      </View>
      <View style={[styles.stage, { width: 360 * s, height: HEIGHT * s }]}>
        <View style={[StyleSheet.absoluteFill, styles.noTouch]}>
          <Svg width="100%" height="100%" viewBox="0 0 360 178">
            <Path
              d="M4 118Q60 113 120 117T240 115T356 118"
              stroke={c.onHero}
              strokeWidth={2.6}
              strokeLinecap="round"
              fill="none"
              opacity={0.55}
            />
          </Svg>
        </View>
        {drawings.map((d, i) => {
          const unlocked = weeks >= colourWeek(i);
          const color = unlocked ? crayons[(picks[d.id] ?? d.crayon) % crayons.length] : null;
          return (
            <View key={d.id} style={{ position: 'absolute', left: d.x * s, bottom: d.y * s }}>
              <Tappable
                label={unlocked ? `Change the colour of ${d.name}` : `${d.name}, ready to colour in week ${colourWeek(i)}`}
                onPress={() => tap(i)}
              >
                <Drawing id={d.id} size={d.size * s} ink={c.onHero} paper={c.surface} color={color} />
              </Tappable>
              {splash.id === d.id && color ? (
                <Burst trigger={splash.n} count={6} distance={40 * s} render={() => <StrokeShape size={16} color={color} />} />
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { paddingHorizontal: space.xl },
  stage: { alignSelf: 'center' },
  noTouch: { pointerEvents: 'none' },
});
