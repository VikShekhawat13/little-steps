import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

/** All pictures are drawn here in code: original, tiny, and sharp at any size. */

type Sized = { size: number };

type ElephantProps = Sized & { body: string; ear: string; ink: string; wearing: 'flowers' | 'scarf' };

export function Elephant({ size, body, ear, ink, wearing }: ElephantProps) {
  return (
    <Svg width={size} height={size * 0.84} viewBox="0 0 100 84">
      <Path d="M12 42Q4 46 6 58" stroke={ear} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Rect x={17} y={52} width={14} height={30} rx={6} fill={ear} />
      <Rect x={46} y={52} width={14} height={30} rx={6} fill={ear} />
      <Ellipse cx={39} cy={44} rx={30} ry={24} fill={body} />
      <Rect x={25} y={54} width={14} height={29} rx={6} fill={body} />
      <Rect x={53} y={54} width={14} height={29} rx={6} fill={body} />
      <Path d="M78 40Q88 56 92 42Q94 30 88 22" stroke={body} strokeWidth={9} strokeLinecap="round" fill="none" />
      <Circle cx={68} cy={32} r={19} fill={body} />
      <Ellipse cx={56} cy={33} rx={13} ry={17} fill={ear} />
      <Ellipse cx={56} cy={34} rx={7} ry={11} fill="#F3B49B" />
      <Circle cx={75} cy={30} r={2.6} fill={ink} />
      <Path d="M71 40q4 3.5 8 1" stroke={ink} strokeWidth={2} strokeLinecap="round" fill="none" />
      {wearing === 'flowers' ? (
        <G>
          <Path d="M66 15Q62 4 72 2Q74 12 66 15Z" fill="#FFC54D" />
          <Path d="M67 15Q74 8 80 12Q75 18 67 15Z" fill="#FF8F4D" />
        </G>
      ) : (
        <G>
          <Path d="M52 50Q64 58 78 49" stroke="#F0663A" strokeWidth={7} strokeLinecap="round" fill="none" />
          <Path d="M57 53L53 67" stroke="#F0663A" strokeWidth={7} strokeLinecap="round" />
        </G>
      )}
    </Svg>
  );
}

export type PlantKind = 'fern' | 'palm' | 'flower' | 'monstera' | 'mushroom';

export function Plant({ size, kind, light }: Sized & { kind: PlantKind; light: boolean }) {
  const leaf = light ? '#9BDB76' : '#5FA65A';
  const deep = light ? '#2F8550' : '#3E8452';
  return (
    <Svg width={size} height={size} viewBox="0 0 50 50">
      {kind === 'fern' ? (
        <G stroke={leaf} strokeWidth={6} strokeLinecap="round" fill="none">
          <Path d="M25 47Q24 30 25 14" />
          <Path d="M25 47Q18 30 8 24" stroke={deep} />
          <Path d="M25 47Q32 30 42 24" stroke={deep} />
          <Path d="M25 47Q14 42 5 41" />
          <Path d="M25 47Q36 42 45 41" />
        </G>
      ) : null}
      {kind === 'palm' ? (
        <G fill="none" strokeLinecap="round">
          <Path d="M24 47Q28 34 25 17" stroke="#C58B52" strokeWidth={5} />
          <G stroke={leaf} strokeWidth={5}>
            <Path d="M25 16Q14 8 4 17" />
            <Path d="M25 16Q36 8 46 17" />
            <Path d="M25 16Q18 3 10 4" stroke={deep} />
            <Path d="M25 16Q32 3 40 4" stroke={deep} />
          </G>
        </G>
      ) : null}
      {kind === 'flower' ? (
        <G>
          <Path d="M25 48V24" stroke={deep} strokeWidth={4} strokeLinecap="round" />
          <Path d="M25 43Q36 42 38 32Q27 32 25 43Z" fill={leaf} />
          {[0, 72, 144, 216, 288].map((a) => (
            <Ellipse key={a} cx={25} cy={9} rx={5.5} ry={7.5} fill="#FF9A6B" transform={`rotate(${a} 25 17)`} />
          ))}
          <Circle cx={25} cy={17} r={5} fill="#FFE08A" />
        </G>
      ) : null}
      {kind === 'monstera' ? (
        <G>
          <Path d="M25 48V28" stroke={deep} strokeWidth={4} strokeLinecap="round" />
          <Path d="M25 38Q3 34 8 10Q20 10 25 4Q30 10 42 10Q47 34 25 38Z" fill={leaf} />
          <Path d="M25 36V12M25 28L13 20M25 28L37 20" stroke={deep} strokeWidth={2.5} strokeLinecap="round" />
        </G>
      ) : null}
      {kind === 'mushroom' ? (
        <G>
          <Rect x={19} y={28} width={12} height={21} rx={5} fill="#FFF0D2" />
          <Path d="M6 31Q8 11 25 11Q42 11 44 31Z" fill="#F0663A" />
          <Circle cx={17} cy={23} r={3} fill="#FFF0D2" />
          <Circle cx={29} cy={18} r={3.4} fill="#FFF0D2" />
          <Circle cx={36} cy={26} r={2.4} fill="#FFF0D2" />
        </G>
      ) : null}
    </Svg>
  );
}

export function LeafShape({ size, color, vein }: Sized & { color: string; vein: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 22Q2 14 12 2Q22 14 12 22Z" fill={color} />
      <Path d="M12 20V8" stroke={vein} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

export function HeartShape({ size, color }: Sized & { color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 21C4 15 2 11 2 8A5 5 0 0 1 12 6A5 5 0 0 1 22 8C22 11 20 15 12 21Z" fill={color} />
    </Svg>
  );
}

export function BlossomShape({ size }: Sized) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {[0, 72, 144, 216, 288].map((a) => (
        <Circle key={a} cx={12} cy={6} r={5} fill="#FF9A6B" transform={`rotate(${a} 12 12)`} />
      ))}
      <Circle cx={12} cy={12} r={4} fill="#FFE08A" />
    </Svg>
  );
}

export function StrokeShape({ size, color }: Sized & { color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M5 19L10 6L13 17L18 5" stroke={color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function Crayon({ size, color, ink }: Sized & { color: string; ink: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 30 30">
      <G transform="rotate(35 15 15)" stroke={ink} strokeWidth={1.6} strokeLinejoin="round">
        <Path d="M11 22L15 30L19 22Z" fill={color} />
        <Rect x={10} y={1} width={10} height={21} rx={1.5} fill={color} />
        <Path d="M10 6H20M10 17H20" />
      </G>
    </Svg>
  );
}

export type DrawingId = 'sun' | 'mug' | 'house' | 'tree' | 'books' | 'car' | 'pram' | 'balloon';

type DrawingProps = Sized & { id: DrawingId; ink: string; paper: string; color: string | null };

/** A sketchbook drawing: dashed pencil outline until it has a colour, then filled in with crayon. */
export function Drawing({ id, size, ink, paper, color }: DrawingProps) {
  const fill = color ?? paper;
  const line = {
    stroke: ink,
    strokeWidth: 2.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeDasharray: color ? undefined : '3 5',
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60">
      {id === 'sun' ? (
        <G {...line}>
          <Path d="M30 3v7M30 50v7M3 30h7M50 30h7M11 11l5 5M44 44l5 5M49 11l-5 5M16 44l-5 5" fill="none" />
          <Circle cx={30} cy={30} r={14} fill={fill} />
        </G>
      ) : null}
      {id === 'mug' ? (
        <G {...line}>
          <Path d="M41 28H48Q54 28 54 36T46 44H41" fill="none" />
          <Path d="M10 24H42V48Q42 56 34 56H18Q10 56 10 48Z" fill={fill} />
          <Path d="M20 16q-4-5 0-10M32 16q-4-5 0-10" fill="none" />
        </G>
      ) : null}
      {id === 'house' ? (
        <G {...line}>
          <Path d="M10 28V57H50V28" fill={paper} />
          <Path d="M3 30L30 5L57 30Z" fill={fill} />
          <Path d="M25 57V41H36V57" fill={fill} />
          <Path d="M15 36h6v6h-6zM40 36h6v6h-6z" fill="none" strokeWidth={2} />
        </G>
      ) : null}
      {id === 'tree' ? (
        <G {...line}>
          <Path d="M26 57V38H34V57Z" fill={paper} />
          <Path d="M30 4Q44 4 45 16Q56 20 52 31Q46 42 30 40Q14 42 8 31Q4 20 15 16Q16 4 30 4Z" fill={fill} />
        </G>
      ) : null}
      {id === 'books' ? (
        <G {...line}>
          <Path d="M8 45H52V56H8Z" fill={fill} />
          <Path d="M12 34H48V45H12Z" fill={paper} />
          <Path d="M9 23H45V34H9Z" fill={fill} />
          <Path d="M15 45v11M18 23v11" fill="none" />
        </G>
      ) : null}
      {id === 'car' ? (
        <G {...line}>
          <Path d="M4 46V34Q4 29 10 28L17 16Q18 14 21 14H38Q41 14 43 17L49 28Q56 29 56 35V46Z" fill={fill} />
          <Path d="M17 28L22 19H28V28ZM33 19H38L43 28H33Z" fill={paper} strokeWidth={2} />
          <Circle cx={17} cy={47} r={7} fill={paper} />
          <Circle cx={43} cy={47} r={7} fill={paper} />
        </G>
      ) : null}
      {id === 'pram' ? (
        <G {...line}>
          <Path d="M9 28H51Q49 44 34 44H26Q11 44 9 28Z" fill={fill} />
          <Path d="M30 28V8Q12 8 9 28Z" fill={fill} />
          <Path d="M51 28L57 18M22 44L18 50M38 44L42 50" fill="none" />
          <Circle cx={17} cy={52} r={5} fill={paper} />
          <Circle cx={43} cy={52} r={5} fill={paper} />
        </G>
      ) : null}
      {id === 'balloon' ? (
        <G {...line}>
          <Path d="M30 38Q22 46 30 50T28 59" fill="none" />
          <Path d="M30 3Q46 4 45 20Q43 32 30 38Q17 32 15 20Q14 4 30 3Z" fill={fill} />
        </G>
      ) : null}
    </Svg>
  );
}
