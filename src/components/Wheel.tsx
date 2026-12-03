import React, { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { CAT_COLORS, DAY_START_HOUR } from '../engine/constants';
import { Block, fmtClock, fmtHours } from '../engine/state';
import { C, F } from '../theme';

const polar = (cx: number, cy: number, r: number, h: number) => {
  const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
};

function arc(cx: number, cy: number, r1: number, r2: number, h0: number, h1: number) {
  const span = Math.min(h1 - h0, 23.999);
  const large = span > 12 ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r2, h0);
  const [x1, y1] = polar(cx, cy, r2, h0 + span);
  const [x2, y2] = polar(cx, cy, r1, h0 + span);
  const [x3, y3] = polar(cx, cy, r1, h0);
  return `M${x0} ${y0} A${r2} ${r2} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${r1} ${r1} 0 ${large} 0 ${x3} ${y3} Z`;
}

interface Props {
  blocks: Block[];
  size: number;
  hoursLeft: number;
  dayLabel: string;
}

export function Wheel({ blocks, size, hoursLeft, dayLabel }: Props) {
  const cx = size / 2;
  const cy = size / 2;
  const r2 = size / 2 - 14;
  const r1 = r2 - Math.max(18, size * 0.11);
  const used = 24 - hoursLeft;
  const pulse = useRef(new Animated.Value(1)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const urgent = hoursLeft < 2 && hoursLeft > 0;

  useEffect(() => {
    pop.setValue(0.92);
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
  }, [blocks.length, pop]);

  useEffect(() => {
    if (!urgent) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.35, duration: 500, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [urgent, pulse]);

  let cursor = 0;
  const segs = blocks.map((b) => {
    const p = arc(cx, cy, r1, r2, cursor, cursor + b.hours);
    cursor += b.hours;
    return <Path key={b.id} d={p} fill={CAT_COLORS[b.cat]} stroke={C.bg} strokeWidth={1.5} />;
  });

  const ticks = Array.from({ length: 24 }, (_, i) => {
    const [x0, y0] = polar(cx, cy, r2 + 3, i);
    const [x1, y1] = polar(cx, cy, r2 + (i % 3 === 0 ? 9 : 6), i);
    return <Line key={`t${i}`} x1={x0} y1={y0} x2={x1} y2={y1} stroke={i % 3 === 0 ? C.muted : C.line} strokeWidth={i % 3 === 0 ? 1.5 : 1} />;
  });
  const labels = [0, 6, 12, 18].map((i) => {
    const [x, y] = polar(cx, cy, r1 - 12, i);
    return (
      <SvgText key={`l${i}`} x={x} y={y + 3.5} fill={C.dim} fontSize={9} fontFamily={F.ui} textAnchor="middle">
        {fmtClock((DAY_START_HOUR + i) % 24).slice(0, 2)}h
      </SvgText>
    );
  });
  const seps = Array.from({ length: 24 }, (_, i) => {
    const [x0, y0] = polar(cx, cy, r1, i);
    const [x1, y1] = polar(cx, cy, r2, i);
    return <Line key={`s${i}`} x1={x0} y1={y0} x2={x1} y2={y1} stroke={C.bg} strokeWidth={1} opacity={0.6} />;
  });
  const [kx, ky] = polar(cx, cy, (r1 + r2) / 2, used);
  const clock = (DAY_START_HOUR + used) % 24;

  return (
    <Animated.View style={{ width: size, height: size, transform: [{ scale: pop }] }}>
      <Svg width={size} height={size}>
        <Circle cx={cx} cy={cy} r={(r1 + r2) / 2} stroke={C.panel2} strokeWidth={r2 - r1} fill="none" />
        {ticks}
        <G>{segs}</G>
        {seps}
        {labels}
        {hoursLeft > 0 && <Circle cx={kx} cy={ky} r={5} fill={urgent ? C.red : C.cream} stroke={C.bg} strokeWidth={2} />}
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: F.pixel, color: C.text, fontSize: size * 0.085, letterSpacing: 1 }}>{fmtClock(clock)}</Text>
        <Animated.Text
          style={{
            marginTop: 8,
            fontFamily: F.uiBold,
            color: urgent ? C.red : hoursLeft < 6 ? C.amber : C.muted,
            fontSize: 13,
            opacity: pulse,
          }}
        >
          {hoursLeft > 0 ? `${fmtHours(hoursLeft)} libres` : 'Plus une minute'}
        </Animated.Text>
        <Text style={{ fontFamily: F.uiLight, color: C.dim, fontSize: 10 }}>sommeil compris</Text>
        <Text style={{ marginTop: 4, fontFamily: F.ui, color: C.dim, fontSize: 11 }}>{dayLabel}</Text>
      </View>
    </Animated.View>
  );
}
