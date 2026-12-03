import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { CAT_COLORS, DAY_START_HOUR } from '../../engine/constants';
import { Block, fmtClock } from '../../engine/state';
import { C, F } from '../../theme';

// ——— Chiffres flottants (« +120 € », « −8 ⚡ ») avec léger rebond ———
export interface Floater {
  id: number;
  text: string;
  color: string;
  x: number;
  y: number;
}

function FloatItem({ f, onDone, reduce }: { f: Floater; onDone: (id: number) => void; reduce: boolean }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: reduce ? 900 : 1300, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => onDone(f.id));
  }, [v, f.id, onDone, reduce]);
  const scale = reduce ? 1 : v.interpolate({ inputRange: [0, 0.15, 0.3, 1], outputRange: [0.6, 1.25, 1, 1] });
  return (
    <Animated.Text
      style={{
        position: 'absolute',
        left: f.x - 60,
        width: 120,
        top: f.y,
        textAlign: 'center',
        fontFamily: F.pixel,
        fontSize: 11,
        color: f.color,
        textShadowColor: '#000',
        textShadowOffset: { width: 1, height: 1 },
        textShadowRadius: 0,
        opacity: v.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, reduce ? -12 : -38] }) }, { scale }],
      }}
    >
      {f.text}
    </Animated.Text>
  );
}

export function Floaters({ items, onDone, reduce }: { items: Floater[]; onDone: (id: number) => void; reduce: boolean }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      {items.map((f) => (
        <FloatItem key={f.id} f={f} onDone={onDone} reduce={reduce} />
      ))}
    </View>
  );
}

// ——— Confettis pixel (promotion, objectif, accomplissement) ———
const CONF_COLORS = ['#ffb54a', '#8b5cf6', '#ec4899', '#4ade80', '#60a5fa', '#f6efe3'];
function Bit({ x0, color, delay, w, h }: { x0: number; color: string; delay: number; w: number; h: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1400 + Math.random() * 600, delay, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
  }, [v, delay]);
  const drift = (Math.random() - 0.5) * 80;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x0,
        top: -6,
        width: 4,
        height: 4,
        backgroundColor: color,
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, h + 10] }) },
          { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, drift] }) },
          { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${Math.round(Math.random() * 720)}deg`] }) },
        ],
        opacity: v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
      }}
    />
  );
}

export function Confetti({ burst, w, h }: { burst: number; w: number; h: number }) {
  if (!burst) return null;
  return (
    <View key={burst} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, overflow: 'hidden' }}>
      {Array.from({ length: 36 }, (_, i) => (
        <Bit key={i} x0={Math.random() * w} color={CONF_COLORS[i % CONF_COLORS.length]} delay={Math.random() * 300} w={w} h={h} />
      ))}
    </View>
  );
}

// ——— L'horloge du décor (en bas à gauche) : la Roue des 24h en miniature ———
export function ClockDecor({ blocks, hour, size }: { blocks: Block[]; hour: number; size: number }) {
  const r2 = size / 2 - 3;
  const r1 = r2 - Math.max(5, size * 0.16);
  const cx = size / 2;
  const polar = (r: number, h: number) => {
    const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
    return [cx + r * Math.cos(a), cx + r * Math.sin(a)];
  };
  const arc = (h0: number, h1: number) => {
    const span = Math.min(h1 - h0, 23.99);
    const large = span > 12 ? 1 : 0;
    const [x0, y0] = polar(r2, h0);
    const [x1, y1] = polar(r2, h0 + span);
    const [x2, y2] = polar(r1, h0 + span);
    const [x3, y3] = polar(r1, h0);
    return `M${x0} ${y0} A${r2} ${r2} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${r1} ${r1} 0 ${large} 0 ${x3} ${y3} Z`;
  };
  let cur = 0;
  const used = blocks.reduce((a, b) => a + b.hours, 0);
  const left = Math.max(0, 24 - used);
  const urgent = left > 0 && left < 2;
  const elapsed = (((hour - DAY_START_HOUR) % 24) + 24) % 24;
  const [hx, hy] = polar(r1 - 3, elapsed);
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ backgroundColor: '#1b1622', borderRadius: size, padding: 2, borderWidth: 2, borderColor: '#4a3d58' }}>
        <Svg width={size} height={size}>
          <Circle cx={cx} cy={cx} r={r2} fill="#f6efe3" />
          <Circle cx={cx} cy={cx} r={(r1 + r2) / 2} stroke="#2c2738" strokeWidth={r2 - r1} fill="none" />
          <G>
            {blocks.map((b) => {
              const d = arc(cur, cur + b.hours);
              cur += b.hours;
              return <Path key={b.id} d={d} fill={CAT_COLORS[b.cat]} />;
            })}
          </G>
          {Array.from({ length: 24 }, (_, i) => {
            const [x, y] = polar(r1 - 1, i);
            return <Rect key={i} x={x - 0.5} y={y - 0.5} width={1} height={1} fill="#8f86a0" />;
          })}
          <Path d={`M${cx} ${cx} L${hx} ${hy}`} stroke={urgent ? C.red : '#1b1622'} strokeWidth={2} strokeLinecap="round" />
          <Circle cx={cx} cy={cx} r={2} fill="#1b1622" />
        </Svg>
      </View>
      <View style={{ marginTop: 3, backgroundColor: '#1b1622', paddingHorizontal: 5, paddingVertical: 2, borderRadius: 3, borderWidth: 1, borderColor: '#4a3d58' }}>
        <Text style={{ fontFamily: F.pixel, fontSize: 8, color: urgent ? C.red : '#ffcf6e' }}>{fmtClock(hour)}</Text>
      </View>
    </View>
  );
}
