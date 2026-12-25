import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect } from 'react-native-svg';
import { FIGURES } from '../data/figures';
import { colors } from '../theme';

/** Panáček, který dokola předvádí provedení cviku. */
export default function ExerciseFigure({ id, size = 200 }: { id: string; size?: number }) {
  const d = FIGURES[id];
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((still) => {
        if (!alive) return;
        if (still) return setT(1);
        const tick = (ts: number) => {
          setT((1 - Math.cos((ts / 2600) * 2 * Math.PI)) / 2);
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [id]);
  if (!d) return null;
  const at = (k: string): [number, number] => {
    const a = d.A[k];
    const b = d.B[k] ?? a;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const h = at('h');
  return (
    <View accessibilityLabel="Ukázka provedení cviku" accessibilityRole="image" style={{ alignItems: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Line x1={0} y1={186} x2={200} y2={186} stroke={colors.border} strokeWidth={2} />
        {d.props.map(([x, y, w, hh], i) => (
          <Rect key={i} x={x} y={y} width={w} height={hh} rx={3} fill={colors.muted} opacity={0.5} />
        ))}
        {d.lines.split(' ').map((l) => (
          <Polyline key={l} points={l.split('-').filter((k) => d.A[k]).map((k) => at(k).join(',')).join(' ')} fill="none" stroke={colors.text} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {d.cable && <Line x1={d.cable[0]} y1={d.cable[1]} x2={at(d.cable[2])[0]} y2={at(d.cable[2])[1]} stroke={colors.accent} strokeWidth={2.5} />}
        {d.band && <Line x1={at(d.band[0])[0]} y1={at(d.band[0])[1]} x2={at(d.band[1])[0]} y2={at(d.band[1])[1]} stroke={colors.xp} strokeWidth={4} />}
        {d.wheel && <Circle cx={at(d.wheel)[0]} cy={at(d.wheel)[1] + 2} r={8} fill={colors.xp} />}
        {(d.weights ?? []).map((k) => {
          const [x, y] = at(k);
          return d.bar ? <Rect key={k} x={x - 4} y={y - 16} width={8} height={32} rx={3} fill={colors.accent} /> : <Rect key={k} x={x - 9} y={y - 5} width={18} height={10} rx={3} fill={colors.accent} />;
        })}
        <Circle cx={h[0]} cy={h[1]} r={11} fill={colors.text} />
      </Svg>
    </View>
  );
}
