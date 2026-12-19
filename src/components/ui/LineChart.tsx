import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { useTheme } from '@/theme/useTheme';

const HEIGHT = 120;
const PAD = 12;

/** A plain line through the family's own numbers. No "expected" range is ever drawn. */
export function LineChart({ points, label, mark }: { points: { x: number; y: number }[]; label: string; /** Draws a dashed upright line at this `x`. */ mark?: number }) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const place = (v: number, from: number, to: number, size: number) => (to === from ? size / 2 : PAD + ((v - from) / (to - from)) * (size - 2 * PAD));
  const at = points.map((p) => ({ cx: place(p.x, x0, x1, width), cy: HEIGHT - place(p.y, y0, y1, HEIGHT) }));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: HEIGHT }}>
      {width > 0 ? (
        <Svg width={width} height={HEIGHT}>
          <Line x1={0} x2={width} y1={HEIGHT - 1} y2={HEIGHT - 1} stroke={c.border} strokeWidth={1} />
          {mark == null ? null : (
            <Line x1={place(mark, x0, x1, width)} x2={place(mark, x0, x1, width)} y1={0} y2={HEIGHT} stroke={c.accent} strokeWidth={2} strokeDasharray="4 4" />
          )}
          <Polyline points={at.map((p) => `${p.cx},${p.cy}`).join(' ')} fill="none" stroke={c.primary} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
          {at.map((p, i) => (
            <Circle key={i} cx={p.cx} cy={p.cy} r={5} fill={c.surface} stroke={c.primary} strokeWidth={3} />
          ))}
        </Svg>
      ) : null}
    </View>
  );
}
