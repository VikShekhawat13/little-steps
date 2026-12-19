import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { skyMorning, space } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';
import { Plant } from './art';
import { crayons } from './crayons';
import { Moon, Star, Sun } from './SkyScene';

/** Quiet decoration for the smaller headers, kept to the top corner so it never sits behind text. Classic keeps its bubbles instead. */
export function HeroBackdrop() {
  const { look, scheme, c } = useTheme();
  const insets = useSafeAreaInsets();
  const light = scheme === 'light';
  if (look === 'jungle') {
    return (
      <View style={styles.layer}>
        <View style={[styles.hanging, { right: 74, transform: [{ rotate: '172deg' }] }]}>
          <Plant size={56} kind="fern" light={light} />
        </View>
        <View style={[styles.hanging, { right: 8, transform: [{ rotate: '196deg' }] }]}>
          <Plant size={76} kind="monstera" light={light} />
        </View>
        <View style={styles.ground}>
          <Svg width="100%" height={50} viewBox="0 0 360 50" preserveAspectRatio="none">
            <Path d="M0 26Q80 2 180 18T360 12V50H0Z" fill={light ? '#4FA96C' : '#2B6A47'} />
          </Svg>
        </View>
      </View>
    );
  }
  if (look === 'sky') {
    const day = c === skyMorning;
    return (
      <View style={styles.layer}>
        <View style={[styles.hanging, { top: insets.top + space.sm, right: space.lg }]}>{day ? <Sun size={62} /> : <Moon size={58} />}</View>
        {day
          ? null
          : [
              [96, 10, 12],
              [130, 44, 9],
              [104, 66, 8],
              [170, 18, 8],
            ].map(([right, top, size]) => (
              <View key={right} style={[styles.hanging, { right, top: insets.top + top }]}>
                <Star size={size} />
              </View>
            ))}
      </View>
    );
  }
  if (look === 'crayon') {
    return (
      <View style={styles.layer}>
        <View style={[styles.hanging, { top: insets.top + space.md, right: space.lg }]}>
          <Svg width={92} height={60} viewBox="0 0 150 98">
            {crayons.slice(0, 4).map((color, i) => (
              <Path
                key={color}
                d={`M${8 + i * 34} ${84 - i * 6}L${22 + i * 34} 22L${28 + i * 34} ${78 - i * 6}L${42 + i * 34} 14`}
                stroke={color}
                strokeWidth={8}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ))}
          </Svg>
        </View>
      </View>
    );
  }
  return null;
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, pointerEvents: 'none' },
  hanging: { position: 'absolute', top: -4 },
  ground: { position: 'absolute', left: 0, right: 0, bottom: -2 },
});
