import Svg, { Circle, Ellipse, Path, Rect, G, Defs, LinearGradient, Stop } from 'react-native-svg';
import { View } from 'react-native';

export type AvatarConfig = {
  bg?: string;
  skin?: string;
  eyes?: string;
  mouth?: string;
  hat?: string;
};

const BG_COLORS: Record<string, [string, string]> = {
  violet: ['#A855F7', '#6B21A8'],
  pink: ['#F472B6', '#9D174D'],
  cyan: ['#22D3EE', '#0E7490'],
  amber: ['#FBBF24', '#92400E'],
  emerald: ['#10B981', '#065F46'],
  ruby: ['#F43F5E', '#9F1239'],
  midnight: ['#4F46E5', '#1E1B4B'],
  gold: ['#FBBF24', '#B45309'],
};

const SKIN_COLORS: Record<string, [string, string]> = {
  fair: ['#FDE5C8', '#E8C7A0'],
  medium: ['#E8B594', '#C68863'],
  tan: ['#C68863', '#9C6E4B'],
  brown: ['#8D5A3C', '#6B4226'],
  dark: ['#5D3A22', '#3D2614'],
  ghost: ['#E0DEF7', '#A5A2C7'],
  ember: ['#FF7847', '#C04A1F'],
  frost: ['#A5F3FC', '#67E8F9'],
};

type Props = {
  config: AvatarConfig;
  size?: number;
  fullBody?: boolean;
};

export function Avatar({ config, size = 120, fullBody = false }: Props) {
  if (fullBody) return <FullBody config={config} size={size} />;
  return <HeadOnly config={config} size={size} />;
}

function HeadOnly({ config, size }: Required<Pick<Props, 'config' | 'size'>>) {
  const bg = BG_COLORS[config.bg || 'violet'] || BG_COLORS.violet;
  const skin = SKIN_COLORS[config.skin || 'medium'] || SKIN_COLORS.medium;
  const eyes = config.eyes || 'round';
  const mouth = config.mouth || 'smile';
  const hat = config.hat || 'none';

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor={bg[0]} />
            <Stop offset="100%" stopColor={bg[1]} />
          </LinearGradient>
          <LinearGradient id="skin" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={skin[0]} />
            <Stop offset="100%" stopColor={skin[1]} />
          </LinearGradient>
        </Defs>
        <Circle cx={50} cy={50} r={50} fill="url(#bg)" />
        <Path d="M 18 100 Q 18 78 38 70 L 62 70 Q 82 78 82 100 Z" fill="url(#skin)" opacity={0.85} />
        <Ellipse cx={50} cy={52} rx={28} ry={32} fill="url(#skin)" />
        <Eyes variant={eyes} />
        <Mouth variant={mouth} />
        <Hat variant={hat} />
        <Circle cx={32} cy={58} r={2.4} fill="#F472B6" opacity={0.55} />
        <Circle cx={68} cy={58} r={2.4} fill="#F472B6" opacity={0.55} />
      </Svg>
    </View>
  );
}

function FullBody({ config, size }: Required<Pick<Props, 'config' | 'size'>>) {
  const bg = BG_COLORS[config.bg || 'violet'] || BG_COLORS.violet;
  const skin = SKIN_COLORS[config.skin || 'medium'] || SKIN_COLORS.medium;
  const eyes = config.eyes || 'round';
  const mouth = config.mouth || 'smile';
  const hat = config.hat || 'none';

  return (
    <View style={{ width: size, height: size * 1.6 }}>
      <Svg width={size} height={size * 1.6} viewBox="0 0 100 160">
        <Defs>
          <LinearGradient id="bgFb" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={bg[0]} stopOpacity={0.4} />
            <Stop offset="100%" stopColor={bg[1]} stopOpacity={0.05} />
          </LinearGradient>
          <LinearGradient id="skinFb" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={skin[0]} />
            <Stop offset="100%" stopColor={skin[1]} />
          </LinearGradient>
          <LinearGradient id="cloth" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={bg[0]} />
            <Stop offset="100%" stopColor={bg[1]} />
          </LinearGradient>
          <LinearGradient id="pants" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#1F2937" />
            <Stop offset="100%" stopColor="#0F172A" />
          </LinearGradient>
        </Defs>

        {/* Soft background halo */}
        <Ellipse cx={50} cy={50} rx={45} ry={42} fill="url(#bgFb)" />

        {/* Ground shadow */}
        <Ellipse cx={50} cy={155} rx={26} ry={4} fill="#000" opacity={0.4} />

        {/* Legs */}
        <Path d="M 38 110 Q 36 130 38 152 L 46 152 L 48 110 Z" fill="url(#pants)" />
        <Path d="M 52 110 Q 54 130 56 152 L 62 152 L 62 110 Z" fill="url(#pants)" />

        {/* Shoes */}
        <Ellipse cx={42} cy={154} rx={7} ry={3} fill="#0B1220" />
        <Ellipse cx={58} cy={154} rx={7} ry={3} fill="#0B1220" />

        {/* Torso (shirt) */}
        <Path d="M 30 76 Q 32 70 50 68 Q 68 70 70 76 L 72 112 Q 50 116 28 112 Z" fill="url(#cloth)" />
        {/* Shirt highlight */}
        <Path d="M 35 78 Q 40 75 50 75 L 50 110 Q 38 110 32 110 Z" fill="#FFFFFF" opacity={0.1} />

        {/* Arms */}
        <Path d="M 30 78 Q 22 90 24 112 L 30 112 L 32 90 Z" fill="url(#cloth)" />
        <Path d="M 70 78 Q 78 90 76 112 L 70 112 L 68 90 Z" fill="url(#cloth)" />
        {/* Hands */}
        <Circle cx={26} cy={114} r={5} fill="url(#skinFb)" />
        <Circle cx={74} cy={114} r={5} fill="url(#skinFb)" />

        {/* Neck */}
        <Rect x={45} y={62} width={10} height={10} fill="url(#skinFb)" />

        {/* Head */}
        <G transform="translate(0, -10)">
          <Ellipse cx={50} cy={50} rx={22} ry={26} fill="url(#skinFb)" />
          <Eyes variant={eyes} />
          <Mouth variant={mouth} />
          <Hat variant={hat} />
          <Circle cx={34} cy={56} r={2} fill="#F472B6" opacity={0.55} />
          <Circle cx={66} cy={56} r={2} fill="#F472B6" opacity={0.55} />
        </G>
      </Svg>
    </View>
  );
}

function Eyes({ variant }: { variant: string }) {
  const cx1 = 41, cx2 = 59, cy = 50;
  const black = '#1F1B30';
  switch (variant) {
    case 'dots': return (<G><Circle cx={cx1} cy={cy} r={2.5} fill={black} /><Circle cx={cx2} cy={cy} r={2.5} fill={black} /></G>);
    case 'happy': return (<G stroke={black} strokeWidth={2.2} fill="none" strokeLinecap="round"><Path d={`M ${cx1 - 4} ${cy + 1} Q ${cx1} ${cy - 4} ${cx1 + 4} ${cy + 1}`} /><Path d={`M ${cx2 - 4} ${cy + 1} Q ${cx2} ${cy - 4} ${cx2 + 4} ${cy + 1}`} /></G>);
    case 'sleepy': return (<G stroke={black} strokeWidth={2.2} strokeLinecap="round"><Path d={`M ${cx1 - 4} ${cy} L ${cx1 + 4} ${cy}`} /><Path d={`M ${cx2 - 4} ${cy} L ${cx2 + 4} ${cy}`} /></G>);
    case 'wink': return (<G><Ellipse cx={cx1} cy={cy} rx={3} ry={3.8} fill={black} /><Path d={`M ${cx2 - 4} ${cy} Q ${cx2} ${cy - 3} ${cx2 + 4} ${cy}`} stroke={black} strokeWidth={2.2} fill="none" strokeLinecap="round" /></G>);
    case 'star': return (<G fill="#FBBF24" stroke="#1F1B30" strokeWidth={0.8}><Star cx={cx1} cy={cy} r={4} /><Star cx={cx2} cy={cy} r={4} /></G>);
    case 'heart': return (<G fill="#EC4899"><Heart cx={cx1} cy={cy} r={4} /><Heart cx={cx2} cy={cy} r={4} /></G>);
    case 'fire': return (
      <G>
        <Path d={`M ${cx1} ${cy - 5} Q ${cx1 + 5} ${cy} ${cx1} ${cy + 4} Q ${cx1 - 5} ${cy} ${cx1} ${cy - 5} Z`} fill="#F97316" />
        <Path d={`M ${cx2} ${cy - 5} Q ${cx2 + 5} ${cy} ${cx2} ${cy + 4} Q ${cx2 - 5} ${cy} ${cx2} ${cy - 5} Z`} fill="#F97316" />
      </G>
    );
    case 'round':
    default: return (
      <G>
        <Ellipse cx={cx1} cy={cy} rx={3.2} ry={4} fill="#FFFFFF" />
        <Ellipse cx={cx2} cy={cy} rx={3.2} ry={4} fill="#FFFFFF" />
        <Circle cx={cx1} cy={cy + 0.5} r={2} fill={black} />
        <Circle cx={cx2} cy={cy + 0.5} r={2} fill={black} />
      </G>
    );
  }
}

function Star({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${cx + Math.cos(angle) * rad},${cy + Math.sin(angle) * rad}`);
  }
  return <Path d={`M ${pts.join(' L ')} Z`} />;
}

function Heart({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const d = `M ${cx} ${cy + r * 0.7} C ${cx - r * 1.4} ${cy - r * 0.2}, ${cx - r * 0.6} ${cy - r * 1.4}, ${cx} ${cy - r * 0.3} C ${cx + r * 0.6} ${cy - r * 1.4}, ${cx + r * 1.4} ${cy - r * 0.2}, ${cx} ${cy + r * 0.7} Z`;
  return <Path d={d} />;
}

function Mouth({ variant }: { variant: string }) {
  const cx = 50, cy = 64;
  const c = '#1F1B30';
  switch (variant) {
    case 'neutral': return <Path d={`M ${cx - 6} ${cy} L ${cx + 6} ${cy}`} stroke={c} strokeWidth={2.2} strokeLinecap="round" />;
    case 'open': return <Ellipse cx={cx} cy={cy + 1} rx={4} ry={3.5} fill={c} />;
    case 'smirk': return <Path d={`M ${cx - 5} ${cy} Q ${cx + 1} ${cy + 3} ${cx + 6} ${cy - 2}`} stroke={c} strokeWidth={2.2} fill="none" strokeLinecap="round" />;
    case 'tongue': return (
      <G>
        <Path d={`M ${cx - 6} ${cy - 1} Q ${cx} ${cy + 5} ${cx + 6} ${cy - 1}`} stroke={c} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        <Ellipse cx={cx + 1.5} cy={cy + 4} rx={2.5} ry={2} fill="#EC4899" />
      </G>
    );
    case 'fang': return (
      <G>
        <Path d={`M ${cx - 6} ${cy} Q ${cx} ${cy + 5} ${cx + 6} ${cy}`} stroke={c} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        <Path d={`M ${cx - 2} ${cy} L ${cx - 0.5} ${cy + 4} L ${cx + 1} ${cy}`} fill="#FFFFFF" />
        <Path d={`M ${cx + 1} ${cy} L ${cx + 2.5} ${cy + 4} L ${cx + 4} ${cy}`} fill="#FFFFFF" />
      </G>
    );
    case 'smile':
    default: return <Path d={`M ${cx - 6} ${cy - 1} Q ${cx} ${cy + 5} ${cx + 6} ${cy - 1}`} stroke={c} strokeWidth={2.2} fill="none" strokeLinecap="round" />;
  }
}

function Hat({ variant }: { variant: string }) {
  switch (variant) {
    case 'beanie': return (
      <G>
        <Path d="M 28 30 Q 50 14 72 30 L 72 36 L 28 36 Z" fill="#EF4444" />
        <Path d="M 28 34 L 72 34 L 72 40 L 28 40 Z" fill="#B91C1C" />
        <Circle cx={50} cy={16} r={3} fill="#FFFFFF" />
      </G>
    );
    case 'cap': return (
      <G>
        <Path d="M 26 30 Q 50 12 74 30 L 74 36 L 26 36 Z" fill="#2563EB" />
        <Path d="M 26 34 L 86 34 L 86 40 L 26 40 Z" fill="#1E3A8A" />
      </G>
    );
    case 'headband': return <Rect x={26} y={30} width={48} height={6} rx={2} fill="#10B981" />;
    case 'wizard': return (
      <G>
        <Path d="M 50 6 L 32 36 L 68 36 Z" fill="#4C1D95" />
        <Circle cx={50} cy={14} r={2.5} fill="#FBBF24" />
        <Path d="M 34 34 L 66 34 L 68 40 L 32 40 Z" fill="#312E81" />
      </G>
    );
    case 'horns': return (
      <G fill="#FBBF24" stroke="#92400E" strokeWidth={0.8}>
        <Path d="M 34 30 Q 26 18 32 24 Z" />
        <Path d="M 66 30 Q 74 18 68 24 Z" />
      </G>
    );
    case 'crown': return (
      <G>
        <Path d="M 30 34 L 34 22 L 42 30 L 50 18 L 58 30 L 66 22 L 70 34 Z" fill="#FBBF24" stroke="#92400E" strokeWidth={1.2} />
        <Circle cx={50} cy={26} r={2} fill="#EC4899" />
      </G>
    );
    case 'none': default: return null;
  }
}
