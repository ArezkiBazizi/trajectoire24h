import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { Decision } from '../../engine/state';
import { C, F, pxText } from '../../theme';
import { Icon } from '../Icon';

// Bulles de choix ancrées dans le décor (esprit Florence) : l'appui maintenu montre
// l'AMPLEUR de l'impact sur les jauges (pas sa direction), le relâcher valide.
interface Props {
  d: Decision;
  stageW: number;
  stageH: number;
  heroX: number; // centre du héros à l'écran
  heroTop: number;
  tension: boolean;
  reduce: boolean;
  onChoose: (id: string) => void;
  onPreview: (id: string | null) => void;
  onBreakHabit: () => void;
  onTick: () => void;
}

const INK = '#1b1622';
const CREAM = '#f6efe3';

function Bubble({ label, sub, icon, onIn, onOut, onPress, highlight, delay, tail, wide }: { label: string; sub?: string; icon: string; onIn: () => void; onOut: () => void; onPress: () => void; highlight?: boolean; delay: number; tail?: boolean; wide?: boolean }) {
  const a = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, delay, friction: 6, tension: 120, useNativeDriver: true }).start();
  }, [a, delay]);
  return (
    <Animated.View style={{ opacity: a, transform: [{ scale: Animated.multiply(a.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }), press) }], flex: wide ? 1 : undefined }}>
      <Pressable
        onPressIn={() => {
          onIn();
          Animated.spring(press, { toValue: 0.96, useNativeDriver: true, speed: 50 }).start();
        }}
        onPressOut={() => {
          onOut();
          Animated.spring(press, { toValue: 1, useNativeDriver: true, speed: 30 }).start();
        }}
        onPress={onPress}
        hitSlop={4}
      >
        <View
          style={{
            backgroundColor: highlight ? '#fff3d6' : CREAM,
            borderWidth: 2,
            borderColor: highlight ? C.amber : INK,
            borderRadius: 4,
            paddingVertical: 8,
            paddingHorizontal: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            shadowColor: '#000',
            shadowOpacity: 0.6,
            shadowRadius: 0,
            shadowOffset: { width: 2, height: 2 },
            minHeight: 44,
          }}
        >
          <Icon name={icon} size={18} color={INK} />
          <View style={{ flexShrink: 1 }}>
            <Text style={{ fontFamily: F.uiBold, fontSize: 14, color: INK }} numberOfLines={2}>
              {label}
            </Text>
            {!!sub && (
              <Text style={{ fontFamily: F.ui, fontSize: 11, color: '#6b5f73', marginTop: 1 }} numberOfLines={2}>
                {sub}
              </Text>
            )}
          </View>
        </View>
        {tail && <View style={{ position: 'absolute', bottom: -5, left: 18, width: 8, height: 8, backgroundColor: highlight ? '#fff3d6' : CREAM, borderRightWidth: 2, borderBottomWidth: 2, borderColor: highlight ? C.amber : INK, transform: [{ rotate: '45deg' }] }} />}
      </Pressable>
    </Animated.View>
  );
}

export function Bubbles({ d, stageW, stageH, heroX, heroTop, tension, reduce, onChoose, onPreview, onBreakHabit, onTick }: Props) {
  const habitBar = useRef(new Animated.Value(0)).current;
  const urgentBar = useRef(new Animated.Value(1)).current;
  const chosen = useRef(false);

  useEffect(() => {
    chosen.current = false;
  }, [d.id]);

  // Habitude : choix automatique après 1,2 s, sauf si le joueur la brise.
  useEffect(() => {
    if (!d.habit) return;
    habitBar.setValue(0);
    const anim = Animated.timing(habitBar, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: false });
    anim.start(({ finished }) => {
      if (finished && !chosen.current && d.habit) {
        chosen.current = true;
        onChoose(d.habit);
      }
    });
    return () => anim.stop();
  }, [d.habit, d.id, habitBar, onChoose]);

  // Mode tension : 5 s pour les décisions urgentes, battement de cœur à chaque seconde.
  const urgent = tension && d.urgent && !d.habit;
  useEffect(() => {
    if (!urgent || !d.urgent) return;
    urgentBar.setValue(1);
    const secs = d.urgent.seconds;
    const id = setInterval(onTick, 1000);
    const anim = Animated.timing(urgentBar, { toValue: 0, duration: secs * 1000, easing: Easing.linear, useNativeDriver: false });
    anim.start(({ finished }) => {
      if (finished && !chosen.current && d.urgent) {
        chosen.current = true;
        onChoose(d.urgent.fallback);
      }
    });
    return () => {
      clearInterval(id);
      anim.stop();
    };
  }, [urgent, d.id, d.urgent, onChoose, onTick, urgentBar]);

  const pick = (id: string) => {
    if (chosen.current) return;
    chosen.current = true;
    onPreview(null);
    onChoose(id);
  };

  const isCard = d.kind === 'card';
  const panelIn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    panelIn.setValue(0);
    Animated.timing(panelIn, { toValue: 1, duration: reduce ? 1 : 220, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
  }, [d.id, panelIn, reduce]);

  const options = d.options.filter((o) => !o.disabled);
  const bubbleW = Math.min(stageW - 24, 250);
  const left = Math.max(12, Math.min(stageW - bubbleW - 12, heroX - bubbleW / 2));

  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: stageW, height: stageH }} pointerEvents="box-none">
      {/* voile qui suspend le temps */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,8,20,0.32)' }} />
      {isCard ? (
        <Animated.View
          style={{
            position: 'absolute',
            left: 10,
            right: 10,
            top: 10,
            opacity: panelIn,
            transform: [{ translateY: panelIn.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }],
          }}
        >
          <View style={{ backgroundColor: CREAM, borderWidth: 2, borderColor: d.rare ? C.amber : INK, borderRadius: 4, padding: 12, shadowColor: '#000', shadowOpacity: 0.7, shadowRadius: 0, shadowOffset: { width: 3, height: 3 } }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 30, height: 30, borderRadius: 4, backgroundColor: '#ece2d2', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={d.icon} size={18} color={INK} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: F.pixel, fontSize: 7, color: d.rare ? '#b7791f' : '#8a7f70' }}>{pxText(`${d.rare ? '★ RARE · ' : ''}${(d.kicker ?? '').toUpperCase()}`)}</Text>
                <Text style={{ fontFamily: F.uiBold, fontSize: 17, color: INK, marginTop: 3 }}>{d.title}</Text>
              </View>
            </View>
            {!!d.reminder && <Text style={{ fontFamily: F.ui, fontSize: 12, color: '#7c3aed', marginTop: 8, fontStyle: 'italic' }}>{d.reminder}</Text>}
            {!!d.text && <Text style={{ fontFamily: F.uiLight, fontSize: 13.5, lineHeight: 19, color: '#3a3342', marginTop: 6 }}>{d.text}</Text>}
            {urgent && (
              <View style={{ height: 4, backgroundColor: '#e6dccb', marginTop: 10, borderRadius: 2, overflow: 'hidden' }}>
                <Animated.View style={{ height: 4, backgroundColor: C.red, width: urgentBar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
              </View>
            )}
          </View>
          <View style={{ flexDirection: options.length === 2 ? 'row' : 'column', gap: 8, marginTop: 10 }}>
            {options.map((o, i) => (
              <Bubble key={o.id} wide={options.length === 2} label={o.label} sub={o.sub} icon={o.icon === 'left' ? 'close' : o.icon === 'right' ? 'heart' : o.icon} delay={reduce ? 0 : 80 + i * 70} highlight={d.habit === o.id} onIn={() => onPreview(o.id)} onOut={() => onPreview(null)} onPress={() => pick(o.id)} />
            ))}
          </View>
        </Animated.View>
      ) : (
        <>
          <Animated.View style={{ position: 'absolute', left: 10, top: 10, opacity: panelIn, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: INK, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 5, borderWidth: 1, borderColor: '#4a3d58' }}>
            <Text style={{ fontFamily: F.pixel, fontSize: 7, color: '#ffcf6e' }}>{pxText((d.kicker ?? '').toUpperCase())}</Text>
            <Text style={{ fontFamily: F.uiBold, fontSize: 13, color: C.text }}>{d.title}</Text>
          </Animated.View>
          <View style={{ position: 'absolute', left, width: bubbleW, bottom: stageH - heroTop + 8, gap: 8 }}>
            {options.map((o, i) => (
              <Bubble key={o.id} label={o.label} sub={o.sub} icon={o.icon} tail={i === options.length - 1} delay={reduce ? 0 : 60 + i * 70} highlight={d.habit === o.id} onIn={() => onPreview(o.id)} onOut={() => onPreview(null)} onPress={() => pick(o.id)} />
            ))}
          </View>
        </>
      )}
      {!!d.habit && (
        <View style={{ position: 'absolute', left: 12, right: 12, bottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: INK, borderRadius: 4, padding: 8, borderWidth: 1, borderColor: C.amber }}>
          <Icon name="key" size={16} color={C.amber} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: F.uiBold, fontSize: 12, color: C.amber }}>Habitude</Text>
            <View style={{ height: 3, backgroundColor: '#3a3148', marginTop: 4 }}>
              <Animated.View style={{ height: 3, backgroundColor: C.amber, width: habitBar.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
            </View>
          </View>
          <Pressable
            onPress={() => {
              if (chosen.current) return;
              habitBar.stopAnimation();
              onBreakHabit();
            }}
            hitSlop={8}
          >
            <Text style={{ fontFamily: F.uiBold, fontSize: 12, color: C.text, textDecorationLine: 'underline' }}>Casser l’habitude</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
