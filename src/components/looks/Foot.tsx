import Svg, { Circle, Ellipse } from 'react-native-svg';

/** A small baby footprint, the one from the app icon. `left` mirrors it. */
export function Foot({ size, color, left }: { size: number; color: string; left?: boolean }) {
  return (
    <Svg width={size * (22 / 32)} height={size} viewBox="0 0 22 32" style={left ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Ellipse cx={11} cy={21} rx={7} ry={10} fill={color} />
      <Circle cx={4.5} cy={6.5} r={2.6} fill={color} />
      <Circle cx={9} cy={4} r={2.2} fill={color} />
      <Circle cx={13} cy={4.3} r={2} fill={color} />
      <Circle cx={16.4} cy={6.4} r={1.8} fill={color} />
      <Circle cx={18.8} cy={9.4} r={1.6} fill={color} />
    </Svg>
  );
}
