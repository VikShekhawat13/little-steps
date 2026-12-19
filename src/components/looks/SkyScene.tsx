import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Polyline, Rect } from 'react-native-svg';

import { useSettings } from '@/features/settings/store';
import { today } from '@/lib/dates';
import { space } from '@/theme/tokens';
import { HeartShape } from './art';
import { useLightsToday } from './lights';
import { lineOfTheDay, skyLines } from './lines';
import { Burst, Tappable, useIdleLoop, useReducedMotion } from './motion';
import { heart, isNightHour, LIGHTS_MAX, lightPlace, lightsLine, WEEK_STARS, weekStars } from './sky';
import { SpeechBubble } from './SpeechBubble';

const HEIGHT = 176;
const native = Platform.OS !== 'web';

/**
 * Little Sky. Before the birth it is night, and everything the parents note lights a star; each finished week adds one
 * to a heart. After the birth the sun comes up and entries send up lanterns. In the evening it is dark again.
 */
export function SkyScene({ weeks, baby }: { weeks: number; baby: boolean }) {
  const { width } = useWindowDimensions();
  const s = Math.min(width, 460) / 360;
  const night = !baby || isNightHour(new Date().getHours());
  const lights = useLightsToday();
  const lit = weekStars(baby ? WEEK_STARS : weeks);
  const [line, setLine] = useState(() => lineOfTheDay(skyLines, today()));
  const [note, setNote] = useState<string | null>(null);
  const [hearts, setHearts] = useState(0);
  const drift = useIdleLoop(3200);
  const bob = useIdleLoop(2600);
  const sunrise = useSunrise(baby && !night);

  const talk = () => {
    // The first tap says how many lights there are; the next ones go through the notes.
    if (note) {
      setNote(null);
      setLine((i) => (i + 1) % skyLines.length);
    } else setNote(lightsLine(lights, baby));
    setHearts((n) => n + 1);
  };
  const aboutHeart = () =>
    setNote(
      lit >= WEEK_STARS
        ? 'Your heart is full of stars. You drew it together.'
        : `${lit} of ${WEEK_STARS} stars in your heart. One more lights up every week.`
    );

  return (
    <View>
      <View style={styles.bubble}>
        <SpeechBubble text={note ?? skyLines[line]} />
      </View>
      <View style={{ height: HEIGHT * s }}>
        <View style={[styles.stage, { width: 360 * s, height: HEIGHT * s }]}>
          {night ? (
            <Tappable label={baby ? 'A heart full of stars' : `A heart of stars, ${lit} of ${WEEK_STARS} lit`} onPress={aboutHeart} style={{ position: 'absolute', left: 28 * s, top: 0 }}>
              <Svg width={142 * s} height={120 * s} viewBox="28 0 142 120">
                <Polyline points={heart.slice(0, lit).map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#B9AEF0" strokeWidth={1} opacity={0.6} />
                {heart.map((p, i) => (
                  <Circle key={i} cx={p.x} cy={p.y} r={i < lit ? (i === lit - 1 ? 4 : 2.8) : 1.2} fill={i < lit ? '#FFE3A3' : '#8F84D6'} />
                ))}
              </Svg>
            </Tappable>
          ) : (
            <View style={[styles.noTouch, { left: 18 * s, top: 14 * s }]}>
              <Animated.View style={{ transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, 14] }) }] }}>
                <Svg width={150 * s} height={80 * s} viewBox="0 0 150 80">
                  <Cloud x={34} y={30} />
                  <Cloud x={104} y={56} small />
                </Svg>
              </Animated.View>
            </View>
          )}

          <Animated.View style={{ position: 'absolute', right: 26 * s, top: 2 * s, transform: [{ translateY: sunrise.interpolate({ inputRange: [0, 1], outputRange: [140 * s, 0] }) }] }}>
            <Tappable label={night ? 'The sleepy moon. Tap for a note for the two of you.' : 'The smiling sun. Tap for a note for the two of you.'} onPress={talk}>
              <Animated.View style={{ transform: [{ translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, 5] }) }] }}>
                {night ? <Moon size={82 * s} /> : <Sun size={92 * s} />}
              </Animated.View>
            </Tappable>
            <Burst trigger={hearts} count={7} distance={58 * s} render={() => <HeartShape size={14} color={night ? '#FFC9D8' : '#D4537E'} />} />
          </Animated.View>

          {Array.from({ length: Math.min(LIGHTS_MAX, lights) }, (_, i) => {
            const p = lightPlace(i);
            return (
              <Animated.View
                key={i}
                style={[
                  styles.noTouch,
                  {
                    left: p.x * s,
                    top: p.y * s,
                    opacity: baby ? 1 : drift.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? [0.55, 1] : [1, 0.55] }),
                    transform: baby ? [{ translateY: drift.interpolate({ inputRange: [0, 1], outputRange: i % 2 ? [3, -5] : [-4, 4] }) }] : [],
                  },
                ]}
              >
                {baby ? <Lantern size={(p.size + 5) * s} night={night} /> : <Star size={(p.size + 4) * s} />}
              </Animated.View>
            );
          })}

          <View style={[styles.noTouch, { left: 0, bottom: 0 }]}>
            <Svg width={360 * s} height={84 * s} viewBox="0 -22 360 84">
              <Path d="M0 30Q80 2 180 18T360 10V62H0Z" fill={night ? '#4A3FA3' : '#7CCB9E'} />
              <Path d="M0 46Q100 22 200 38T360 32V62H0Z" fill={night ? '#5D51BC' : '#4FAF80'} />
              <G transform="translate(34 -17)">
                <Path d="M0 14L12 3L24 14V28H0Z" fill={night ? '#6F64CF' : '#FFF4E4'} />
                <Path d="M-3 15L12 1L27 15" fill="none" stroke={night ? '#A79DF0' : '#C25A35'} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" />
                <Rect x={8.5} y={14} width={7} height={7} rx={1.5} fill={night ? '#FFD57E' : '#9AD4EA'} />
              </G>
            </Svg>
          </View>
        </View>
      </View>
    </View>
  );
}

/** Plays once, the first morning after baby arrived: the sun climbs up from behind the hills. */
function useSunrise(morning: boolean): Animated.Value {
  const seen = useSettings((x) => x.sunriseSeen);
  const reduced = useReducedMotion();
  const [first] = useState(morning && !seen);
  const [v] = useState(() => new Animated.Value(first ? 0 : 1));
  useEffect(() => {
    if (!first) return;
    void useSettings.getState().set('sunriseSeen', true);
    if (reduced) {
      v.setValue(1);
      return;
    }
    Animated.timing(v, { toValue: 1, duration: 2800, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [first, reduced, v]);
  return v;
}

export function Moon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 80 80">
      <Circle cx={40} cy={40} r={38} fill="#FFE9B8" opacity={0.18} />
      <Circle cx={40} cy={40} r={30} fill="#FFDD94" />
      <Circle cx={54} cy={26} r={4} fill="#F2C873" />
      <Circle cx={27} cy={56} r={3} fill="#F2C873" />
      <Path d="M26 38q5 5 10 0M44 38q5 5 10 0" stroke="#6B4510" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Path d="M35 49q5 4 10 0" stroke="#6B4510" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <Circle cx={25} cy={46} r={3.6} fill="#F5A98B" />
      <Circle cx={55} cy={46} r={3.6} fill="#F5A98B" />
    </Svg>
  );
}

export function Sun({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 90 90">
      {Array.from({ length: 12 }, (_, i) => (
        <Path key={i} d="M45 5V13" stroke="#F0902B" strokeWidth={4.5} strokeLinecap="round" transform={`rotate(${i * 30} 45 45)`} />
      ))}
      <Circle cx={45} cy={45} r={27} fill="#FFB53D" />
      <Circle cx={36} cy={42} r={2.8} fill="#4A2408" />
      <Circle cx={54} cy={42} r={2.8} fill="#4A2408" />
      <Path d="M36 51q9 9 18 0" stroke="#4A2408" strokeWidth={2.6} fill="none" strokeLinecap="round" />
      <Circle cx={30} cy={50} r={3.6} fill="#F27D5A" />
      <Circle cx={60} cy={50} r={3.6} fill="#F27D5A" />
    </Svg>
  );
}

export function Star({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0Z" fill="#FFE3A3" />
    </Svg>
  );
}

function Lantern({ size, night }: { size: number; night: boolean }) {
  return (
    <Svg width={size} height={size * 1.4} viewBox="0 0 20 28">
      <Path d="M4 4Q10 0 16 4L18 18Q10 23 2 18Z" fill={night ? '#FFB45E' : '#E0567F'} />
      <Ellipse cx={10} cy={14} rx={4.5} ry={5} fill={night ? '#FFEBB5' : '#FFC6A0'} />
      <Path d="M10 21V27" stroke={night ? '#FFB45E' : '#E0567F'} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

function Cloud({ x, y, small }: { x: number; y: number; small?: boolean }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${small ? 0.7 : 1})`}>
      <Circle cx={-14} cy={2} r={10} fill="#FFF6EC" />
      <Circle cx={0} cy={-5} r={14} fill="#FFF6EC" />
      <Circle cx={15} cy={2} r={10} fill="#FFF6EC" />
      <Rect x={-22} y={0} width={46} height={12} rx={6} fill="#FFF6EC" />
    </G>
  );
}

const styles = StyleSheet.create({
  bubble: { paddingHorizontal: space.xl },
  stage: { alignSelf: 'center' },
  noTouch: { position: 'absolute', pointerEvents: 'none' },
});
