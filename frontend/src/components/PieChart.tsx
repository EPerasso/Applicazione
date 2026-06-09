import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { View } from 'react-native';

export type Slice = { id: string; label: string; value: number; color: string };

type Props = {
  data: Slice[];
  size?: number;
  center?: { title: string; subtitle?: string };
  onSelect?: (id: string) => void;
};

export function PieChart({ data, size = 200, center, onSelect }: Props) {
  const total = data.reduce((acc, d) => acc + d.value, 0);
  const cx = 50, cy = 50, r = 42, ir = 22;

  if (total === 0) {
    return (
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={cx} cy={cy} r={r} fill="#FFFFFF11" stroke="#FFFFFF22" strokeWidth={1} />
          <Circle cx={cx} cy={cy} r={ir} fill="#0E0C1A" />
          <SvgText x={cx} y={cy + 1} textAnchor="middle" fill="#A9A3C2" fontSize={6} fontWeight="700">
            Nessuna esperienza
          </SvgText>
        </Svg>
      </View>
    );
  }

  let cumulative = 0;
  const slices = data.map((d) => {
    const startAngle = (cumulative / total) * Math.PI * 2 - Math.PI / 2;
    cumulative += d.value;
    const endAngle = (cumulative / total) * Math.PI * 2 - Math.PI / 2;
    return { d, startAngle, endAngle };
  });

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <G>
          {slices.map(({ d, startAngle, endAngle }) => {
            const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
            const x1 = cx + r * Math.cos(startAngle);
            const y1 = cy + r * Math.sin(startAngle);
            const x2 = cx + r * Math.cos(endAngle);
            const y2 = cy + r * Math.sin(endAngle);
            const ix1 = cx + ir * Math.cos(endAngle);
            const iy1 = cy + ir * Math.sin(endAngle);
            const ix2 = cx + ir * Math.cos(startAngle);
            const iy2 = cy + ir * Math.sin(startAngle);
            const path = [
              `M ${x1} ${y1}`,
              `A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`,
              `L ${ix1} ${iy1}`,
              `A ${ir} ${ir} 0 ${largeArc} 0 ${ix2} ${iy2}`,
              'Z',
            ].join(' ');
            return (
              <Path
                key={d.id}
                d={path}
                fill={d.color}
                onPress={onSelect ? () => onSelect(d.id) : undefined}
              />
            );
          })}
          {center && (
            <>
              <SvgText x={cx} y={cy - 1} textAnchor="middle" fill="#FFFFFF" fontSize={10} fontWeight="800">
                {center.title}
              </SvgText>
              {center.subtitle && (
                <SvgText x={cx} y={cy + 6} textAnchor="middle" fill="#A9A3C2" fontSize={4} fontWeight="700">
                  {center.subtitle}
                </SvgText>
              )}
            </>
          )}
        </G>
      </Svg>
    </View>
  );
}
