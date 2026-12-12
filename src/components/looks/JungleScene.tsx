import { useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { today } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Elephant, HeartShape, LeafShape, Plant, type PlantKind } from './art';
import { GROW_EVERY_WEEKS, PLANT_COUNT, plantsGrown } from './journey';
import { jungleLines, lineOfTheDay } from './lines';
import { Burst, Tappable, useIdleLoop } from './motion';
import { SpeechBubble } from './SpeechBubble';

/** Order they grow in. x and y (from the bottom) are in a 360-wide scene. */
const garden: { kind: PlantKind; x: number; y: number; size: number; name: string }[] = [
  { kind: 'fern', x: 22, y: 44, size: 46, name: 'a fern' },
  { kind: 'flower', x: 296, y: 46, size: 44, name: 'a flower' },
  { kind: 'palm', x: 266, y: 72, size: 70, name: 'a palm tree' },
  { kind: 'mushroom', x: 66, y: 44, size: 30, name: 'a mushroom' },
  { kind: 'monstera', x: 314, y: 72, size: 46, name: 'a big leafy plant' },
  { kind: 'palm', x: 34, y: 76, size: 62, name: 'another palm tree' },
  { kind: 'flower', x: 0, y: 66, size: 40, name: 'another flower' },
  { kind: 'fern', x: 264, y: 44, size: 36, name: 'another fern' },
  { kind: 'mushroom', x: 330, y: 44, size: 28, name: 'another mushroom' },
  { kind: 'monstera', x: -6, y: 44, size: 34, name: 'one last leafy plant' },
];

const drifters = [
  [24, 24],
  [88, 10],
  [196, 4],
  [322, 30],
] as const;

const HEIGHT = 176;

/** Two elephants in a jungle that fills up as the weeks go by. Everything reacts to a tap. */
export function JungleScene({ weeks }: { weeks: number }) {
  const { scheme } = useTheme();
  const { width } = useWindowDimensions();
  const s = Math.min(width, 460) / 360;
  const light = scheme === 'light';
  const grown = plantsGrown(weeks);
  const newest = garden[grown - 1];
  const justGrew = weeks > 0 && weeks < PLANT_COUNT * GROW_EVERY_WEEKS && weeks % GROW_EVERY_WEEKS === 0;
  const hour = new Date().getHours();
  const night = hour < 6 || hour >= 19;

  const [line, setLine] = useState(() => lineOfTheDay(jungleLines, today()));
  const [note, setNote] = useState<string | null>(
    justGrew ? `New this week: ${newest.name} just grew. Can you spot it?` : null
  );
  const [hearts, setHearts] = useState(0);
  const breathe = useIdleLoop(2200);
  const drift = useIdleLoop(3600);

  const nextLine = () => {
    setNote(null);
    setLine((i) => (i + 1) % jungleLines.length);
    setHearts((n) => n + 1);
  };

  const aboutPlants = () => {
    const left = GROW_EVERY_WEEKS - (weeks % GROW_EVERY_WEEKS);
    setNote(
      grown >= PLANT_COUNT
        ? 'Your jungle is in full bloom. You grew all of this together.'
        : `${grown} of ${PLANT_COUNT} plants grown. The next one arrives in ${left} week${left === 1 ? '' : 's'}.`
    );
  };

  const lean = (deg: number) => ({
    transform: [
      { rotate: breathe.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${deg}deg`] }) },
      { translateY: breathe.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) },
    ],
  });

  return (
    <View>
      <View style={styles.bubble}>
        <SpeechBubble text={note ?? jungleLines[line]} />
      </View>
      <View style={{ height: HEIGHT * s }}>
        <View style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" viewBox="0 0 360 176" preserveAspectRatio="none">
            <Path d="M0 84Q60 40 130 74T262 62T360 78V176H0Z" fill={light ? '#3B915F' : '#1F5338'} />
            <Path d="M0 120Q80 92 180 112T360 108V176H0Z" fill={light ? '#4FA96C' : '#2B6A47'} />
          </Svg>
        </View>
        <View style={[styles.stage, { width: 360 * s, height: HEIGHT * s }]}>
          <View style={[styles.noTouch, { right: 92 * s, top: 6 * s }]}>
            <Svg width={34 * s} height={34 * s} viewBox="0 0 34 34">
              {night ? (
                <Path d="M22 4A13 13 0 1 0 30 22A11 11 0 0 1 22 4Z" fill="#FFF0C2" />
              ) : (
                <Circle cx={17} cy={17} r={13} fill="#FFC54D" />
              )}
            </Svg>
          </View>
          {garden.slice(0, grown).map((p, i) => (
            <Tappable
              key={i}
              move="sway"
              label={`Plant ${i + 1} of ${PLANT_COUNT}: ${p.name}`}
              onPress={aboutPlants}
              style={{ position: 'absolute', left: p.x * s, bottom: p.y * s }}
            >
              <Plant size={p.size * s} kind={p.kind} light={light} />
            </Tappable>
          ))}
          <View style={[styles.pair, { left: 90 * s, bottom: 46 * s, width: 180 * s }]}>
            <Tappable label="Elephant with flowers. Tap for a note for the two of you." onPress={nextLine}>
              <Animated.View style={lean(1.6)}>
                <Elephant size={94 * s} body="#B7D3DE" ear="#8DB1C1" ink="#1B3A2B" wearing="flowers" />
              </Animated.View>
            </Tappable>
            <Tappable
              label="Elephant with a scarf. Tap for a note for the two of you."
              onPress={nextLine}
              style={{ marginLeft: -8 * s }}
            >
              <Animated.View style={lean(-1.6)}>
                <View style={styles.mirror}>
                  <Elephant size={94 * s} body="#E3C9AE" ear="#C6A384" ink="#1B3A2B" wearing="scarf" />
                </View>
              </Animated.View>
            </Tappable>
            <Burst
              trigger={hearts}
              count={7}
              distance={70 * s}
              render={(i) =>
                i % 2 ? <HeartShape size={16} color="#FFB09C" /> : <LeafShape size={16} color="#C9EDA6" vein="#57B368" />
              }
            />
          </View>
          {drifters.map(([x, y], i) => (
            <Animated.View
              key={i}
              style={[
                styles.noTouch,
                {
                  left: x * s,
                  top: y * s,
                  opacity: night ? drift.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? [0.35, 1] : [1, 0.35] }) : 0.9,
                  transform: [
                    { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? [0, 12] : [8, -4] }) },
                    { translateX: drift.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? [0, 8] : [6, -4] }) },
                  ],
                },
              ]}
            >
              {night ? <View style={styles.firefly} /> : <LeafShape size={11} color="#BFE39A" vein="#57B368" />}
            </Animated.View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { paddingHorizontal: space.xl },
  stage: { alignSelf: 'center' },
  pair: { position: 'absolute', flexDirection: 'row', justifyContent: 'center' },
  mirror: { transform: [{ scaleX: -1 }] },
  noTouch: { position: 'absolute', pointerEvents: 'none' },
  firefly: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFE694' },
});
