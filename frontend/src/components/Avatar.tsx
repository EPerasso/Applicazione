import Svg, {
  Circle, Ellipse, Path, Rect, G,
} from 'react-native-svg';
import { View } from 'react-native';
import { colors } from '@/src/lib/theme';

export type AvatarConfig = {
  bg?: string;
  skin?: string;
  eyes?: string;
  mouth?: string;
  hat?: string;
};

const BG_COLORS: Record<string, string> = {
  violet: '#7C3AED', pink: '#EC4899', cyan: '#22D3EE', amber: '#F59E0B',
  emerald: '#10B981', ruby: '#F43F5E', midnight: '#312E81', gold: '#FBBF24',
};

const SKIN_COLORS: Record<string, string> = {
  fair: '#FDE5C8', medium: '#E8B594', tan: '#C68863', brown: '#8D5A3C',
  dark: '#5D3A22', ghost: '#E0DEF7', ember: '#FF7847', frost: '#A5F3FC',
};

type Props = {
  config: AvatarConfig;
  size?: number;
};

export function Avatar({ config, size = 120 }: Props) {
  const bg = BG_COLORS[config.bg || 'violet'] || BG_COLORS.violet;
  const skin = SKIN_COLORS[config.skin || 'medium'] || SKIN_COLORS.medium;
  const eyes = config.eyes || 'round';
  const mouth = config.mouth || 'smile';
  const hat = config.hat || 'none';

  // viewBox 100x100. Head ~64 wide centered at (50,55).
  // Eyes around y=48, x=37 and x=63
  // Mouth around y=68
  // Hat around top of head (y < 30)
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* Background */}
        <Circle cx={50} cy={50} r={50} fill={bg} />
        {/* Soft inner glow */}
        <Circle cx={50} cy={50} r={48} fill={bg} opacity={0.9} />

        {/* Body shoulders hint */}
        <Path d="M 18 100 Q 18 78 38 70 L 62 70 Q 82 78 82 100 Z" fill={skin} opacity={0.7} />

        {/* Head */}
        <Ellipse cx={50} cy={52} rx={28} ry={32} fill={skin} />

        {/* Eyes */}
        <Eyes variant={eyes} />

        {/* Mouth */}
        <Mouth variant={mouth} />

        {/* Hat (drawn last so it overlays) */}
        <Hat variant={hat} />

        {/* Cheeks tiny dots */}
        <Circle cx={32} cy={58} r={2.4} fill="#F472B6" opacity={0.5} />
        <Circle cx={68} cy={58} r={2.4} fill="#F472B6" opacity={0.5} />
      </Svg>
    </View>
  );
}

function Eyes({ variant }: { variant: string }) {
  const cx1 = 38, cx2 = 62, cy = 48;
  const black = '#1F1B30';
  switch (variant) {
    case 'dots':
      return (
        <G>
          <Circle cx={cx1} cy={cy} r={3} fill={black} />
          <Circle cx={cx2} cy={cy} r={3} fill={black} />
        </G>
      );
    case 'happy':
      return (
        <G stroke={black} strokeWidth={2.5} fill="none" strokeLinecap="round">
          <Path d={`M ${cx1 - 5} ${cy + 1} Q ${cx1} ${cy - 5} ${cx1 + 5} ${cy + 1}`} />
          <Path d={`M ${cx2 - 5} ${cy + 1} Q ${cx2} ${cy - 5} ${cx2 + 5} ${cy + 1}`} />
        </G>
      );
    case 'sleepy':
      return (
        <G stroke={black} strokeWidth={2.5} strokeLinecap="round">
          <Path d={`M ${cx1 - 5} ${cy} L ${cx1 + 5} ${cy}`} />
          <Path d={`M ${cx2 - 5} ${cy} L ${cx2 + 5} ${cy}`} />
        </G>
      );
    case 'wink':
      return (
        <G>
          <Ellipse cx={cx1} cy={cy} rx={3.5} ry={4.5} fill={black} />
          <Path d={`M ${cx2 - 5} ${cy} Q ${cx2} ${cy - 3} ${cx2 + 5} ${cy}`}
            stroke={black} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        </G>
      );
    case 'star':
      return (
        <G fill="#FBBF24" stroke="#1F1B30" strokeWidth={1}>
          <Star cx={cx1} cy={cy} r={5} />
          <Star cx={cx2} cy={cy} r={5} />
        </G>
      );
    case 'heart':
      return (
        <G fill="#EC4899">
          <Heart cx={cx1} cy={cy} r={5} />
          <Heart cx={cx2} cy={cy} r={5} />
        </G>
      );
    case 'fire':
      return (
        <G>
          <Path d={`M ${cx1} ${cy - 6} Q ${cx1 + 6} ${cy} ${cx1} ${cy + 5} Q ${cx1 - 6} ${cy} ${cx1} ${cy - 6} Z`} fill="#F97316" />
          <Path d={`M ${cx1} ${cy - 3} Q ${cx1 + 3} ${cy + 1} ${cx1} ${cy + 4} Q ${cx1 - 3} ${cy + 1} ${cx1} ${cy - 3} Z`} fill="#FBBF24" />
          <Path d={`M ${cx2} ${cy - 6} Q ${cx2 + 6} ${cy} ${cx2} ${cy + 5} Q ${cx2 - 6} ${cy} ${cx2} ${cy - 6} Z`} fill="#F97316" />
          <Path d={`M ${cx2} ${cy - 3} Q ${cx2 + 3} ${cy + 1} ${cx2} ${cy + 4} Q ${cx2 - 3} ${cy + 1} ${cx2} ${cy - 3} Z`} fill="#FBBF24" />
        </G>
      );
    case 'round':
    default:
      return (
        <G>
          <Ellipse cx={cx1} cy={cy} rx={4} ry={5} fill="#FFFFFF" />
          <Ellipse cx={cx2} cy={cy} rx={4} ry={5} fill="#FFFFFF" />
          <Circle cx={cx1} cy={cy + 0.5} r={2.5} fill={black} />
          <Circle cx={cx2} cy={cy + 0.5} r={2.5} fill={black} />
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
  const d = `M ${cx} ${cy + r * 0.7} 
    C ${cx - r * 1.4} ${cy - r * 0.2}, ${cx - r * 0.6} ${cy - r * 1.4}, ${cx} ${cy - r * 0.3}
    C ${cx + r * 0.6} ${cy - r * 1.4}, ${cx + r * 1.4} ${cy - r * 0.2}, ${cx} ${cy + r * 0.7} Z`;
  return <Path d={d} />;
}

function Mouth({ variant }: { variant: string }) {
  const cx = 50, cy = 70;
  const c = '#1F1B30';
  switch (variant) {
    case 'neutral':
      return <Path d={`M ${cx - 8} ${cy} L ${cx + 8} ${cy}`} stroke={c} strokeWidth={2.5} strokeLinecap="round" />;
    case 'open':
      return <Ellipse cx={cx} cy={cy + 1} rx={5} ry={4} fill={c} />;
    case 'smirk':
      return <Path d={`M ${cx - 6} ${cy} Q ${cx + 2} ${cy + 4} ${cx + 8} ${cy - 2}`} stroke={c} strokeWidth={2.5} fill="none" strokeLinecap="round" />;
    case 'tongue':
      return (
        <G>
          <Path d={`M ${cx - 8} ${cy - 1} Q ${cx} ${cy + 6} ${cx + 8} ${cy - 1}`} stroke={c} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <Ellipse cx={cx + 2} cy={cy + 5} rx={3} ry={2.5} fill="#EC4899" />
        </G>
      );
    case 'fang':
      return (
        <G>
          <Path d={`M ${cx - 8} ${cy} Q ${cx} ${cy + 6} ${cx + 8} ${cy}`} stroke={c} strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <Path d={`M ${cx - 3} ${cy} L ${cx - 1} ${cy + 5} L ${cx + 1} ${cy}`} fill="#FFFFFF" />
          <Path d={`M ${cx + 1} ${cy} L ${cx + 3} ${cy + 5} L ${cx + 5} ${cy}`} fill="#FFFFFF" />
        </G>
      );
    case 'smile':
    default:
      return <Path d={`M ${cx - 8} ${cy - 2} Q ${cx} ${cy + 6} ${cx + 8} ${cy - 2}`} stroke={c} strokeWidth={2.5} fill="none" strokeLinecap="round" />;
  }
}

function Hat({ variant }: { variant: string }) {
  switch (variant) {
    case 'beanie':
      return (
        <G>
          <Path d="M 24 32 Q 50 14 76 32 L 76 38 L 24 38 Z" fill="#EF4444" />
          <Path d="M 24 36 L 76 36 L 76 42 L 24 42 Z" fill="#B91C1C" />
          <Circle cx={50} cy={18} r={4} fill="#FFFFFF" />
        </G>
      );
    case 'cap':
      return (
        <G>
          <Path d="M 22 32 Q 50 12 78 32 L 78 38 L 22 38 Z" fill="#2563EB" />
          <Path d="M 22 36 L 90 36 L 90 42 L 22 42 Z" fill="#1E3A8A" />
        </G>
      );
    case 'headband':
      return <Rect x={22} y={32} width={56} height={8} rx={2} fill="#10B981" />;
    case 'wizard':
      return (
        <G>
          <Path d="M 50 4 L 30 38 L 70 38 Z" fill="#4C1D95" />
          <Circle cx={50} cy={12} r={3} fill="#FBBF24" />
          <Path d="M 32 36 L 68 36 L 70 42 L 30 42 Z" fill="#312E81" />
        </G>
      );
    case 'horns':
      return (
        <G fill="#FBBF24" stroke="#92400E" strokeWidth={1}>
          <Path d="M 30 32 Q 22 18 28 26 Z" />
          <Path d="M 70 32 Q 78 18 72 26 Z" />
        </G>
      );
    case 'crown':
      return (
        <G>
          <Path d="M 28 36 L 32 22 L 40 30 L 50 18 L 60 30 L 68 22 L 72 36 Z" fill="#FBBF24" stroke="#92400E" strokeWidth={1.5} />
          <Circle cx={50} cy={26} r={2} fill="#EC4899" />
          <Circle cx={36} cy={30} r={1.6} fill="#22D3EE" />
          <Circle cx={64} cy={30} r={1.6} fill="#22D3EE" />
        </G>
      );
    case 'none':
    default:
      return null;
  }
}

// Eye color helper export not needed externally
export { BG_COLORS, SKIN_COLORS };
// Border accent used by parent containers
export const avatarPlaceholderColor = colors.brandPrimary;
