import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Dimensions, PanResponder, Pressable, Text, View } from 'react-native';
import { EVENT_MAP, getChoice } from '../engine/events';
import { GameState } from '../engine/state';
import { C, F, pxText } from '../theme';
import { Icon } from './Icon';

const { width: SW } = Dimensions.get('window');
const THRESH = SW * 0.25;

export function EventCard({ s, onChoose }: { s: GameState; onChoose: (side: 'left' | 'right') => void }) {
  const ev = s.pendingEvent ? EVENT_MAP[s.pendingEvent] : null;
  const pos = useRef(new Animated.ValueXY()).current;
  const appear = useRef(new Animated.Value(0)).current;
  const chosen = useRef(false);

  useEffect(() => {
    chosen.current = false;
    pos.setValue({ x: 0, y: 0 });
    appear.setValue(0);
    Animated.spring(appear, { toValue: 1, friction: 7, tension: 70, useNativeDriver: true }).start();
  }, [s.pendingEvent, pos, appear]);

  const fling = (side: 'left' | 'right') => {
    if (chosen.current) return;
    chosen.current = true;
    Animated.timing(pos, { toValue: { x: side === 'left' ? -SW * 1.4 : SW * 1.4, y: 40 }, duration: 260, useNativeDriver: true }).start(() =>
      onChoose(side),
    );
  };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6,
        onPanResponderMove: (_, g) => pos.setValue({ x: g.dx, y: g.dy * 0.2 }),
        onPanResponderRelease: (_, g) => {
          if (g.dx > THRESH) fling('right');
          else if (g.dx < -THRESH) fling('left');
          else Animated.spring(pos, { toValue: { x: 0, y: 0 }, friction: 5, useNativeDriver: true }).start();
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [s.pendingEvent],
  );

  if (!ev) return null;
  const left = getChoice(s, ev, 'left');
  const right = getChoice(s, ev, 'right');
  const rotate = pos.x.interpolate({ inputRange: [-SW, 0, SW], outputRange: ['-14deg', '0deg', '14deg'] });
  const leftOp = pos.x.interpolate({ inputRange: [-THRESH, -20, 0], outputRange: [1, 0.2, 0], extrapolate: 'clamp' });
  const rightOp = pos.x.interpolate({ inputRange: [0, 20, THRESH], outputRange: [0, 0.2, 1], extrapolate: 'clamp' });
  const danger = ev.id === 'burnout' || ev.id === 'accident';

  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(8,6,12,0.86)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
      <Text style={{ fontFamily: F.pixel, fontSize: 9, color: C.muted, marginBottom: 14, letterSpacing: 1 }}>← GLISSE POUR CHOISIR →</Text>
      <Animated.View
        {...pan.panHandlers}
        style={{
          width: '100%',
          maxWidth: 380,
          transform: [{ translateX: pos.x }, { translateY: pos.y }, { rotate }, { scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
          opacity: appear,
        }}
      >
        <View style={{ backgroundColor: C.cream, borderRadius: 22, overflow: 'hidden', borderWidth: 2, borderColor: danger ? C.red : '#e6dccb' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 14 }}>
            <Animated.Text style={{ fontFamily: F.uiBold, color: '#5b3fd6', fontSize: 13, opacity: leftOp, maxWidth: '48%' }}>{left.label}</Animated.Text>
            <Animated.Text style={{ fontFamily: F.uiBold, color: '#d35400', fontSize: 13, opacity: rightOp, maxWidth: '48%', textAlign: 'right' }}>
              {right.label}
            </Animated.Text>
          </View>
          <View style={{ alignItems: 'center', paddingVertical: 22 }}>
            <View style={{ width: 84, height: 84, borderRadius: 24, backgroundColor: danger ? '#ffe1e1' : '#ece2d2', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={ev.icon} size={44} color={danger ? C.red : '#2a2233'} stroke={1.4} />
            </View>
          </View>
          <View style={{ paddingHorizontal: 22, paddingBottom: 22 }}>
            <Text style={{ fontFamily: F.pixel, fontSize: 8, color: '#8a7f70', letterSpacing: 1 }}>{pxText(ev.kicker.toUpperCase())}</Text>
            <Text style={{ fontFamily: F.uiBold, fontSize: 24, color: '#1b1722', marginTop: 8 }}>{ev.title}</Text>
            <Text style={{ fontFamily: F.uiLight, fontSize: 15, lineHeight: 21, color: '#3a3342', marginTop: 8 }}>{ev.text(s)}</Text>
          </View>
        </View>
      </Animated.View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 20, width: '100%', maxWidth: 380 }}>
        <Pressable onPress={() => fling('left')} style={{ flex: 1, borderRadius: 14, borderWidth: 1, borderColor: '#5b3fd6', paddingVertical: 14, paddingHorizontal: 10 }}>
          <Text style={{ fontFamily: F.uiBold, color: '#b9a8ff', textAlign: 'center', fontSize: 14 }}>← {left.label}</Text>
        </Pressable>
        <Pressable onPress={() => fling('right')} style={{ flex: 1, borderRadius: 14, borderWidth: 1, borderColor: '#d35400', paddingVertical: 14, paddingHorizontal: 10 }}>
          <Text style={{ fontFamily: F.uiBold, color: '#ffb27a', textAlign: 'center', fontSize: 14 }}>{right.label} →</Text>
        </Pressable>
      </View>
    </View>
  );
}
