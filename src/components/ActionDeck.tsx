import React, { useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { CAT_COLORS } from '../engine/constants';
import { ACTIONS, ActionDef, TABS, Tab, actionState } from '../engine/actions';
import { GameState, fmtHours, fmtMoney } from '../engine/state';
import { C, F } from '../theme';
import { Icon } from './Icon';

function Card({ s, a, onPress, wide }: { s: GameState; a: ActionDef; onPress: (id: string) => void; wide?: boolean }) {
  const st = actionState(s, a);
  const hint = a.hint(s);
  const scale = useRef(new Animated.Value(1)).current;
  const color = CAT_COLORS[a.cat];
  const done = a.once && s.done.includes(a.id);
  return (
    <Pressable
      onPressIn={() => Animated.spring(scale, { toValue: 0.95, useNativeDriver: true, speed: 40 }).start()}
      onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20 }).start()}
      onPress={() => onPress(a.id)}
      style={{ width: wide ? '100%' : '48.5%' }}
    >
      <Animated.View
        style={{
          transform: [{ scale }],
          backgroundColor: C.panel,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: wide && st.ok ? color : C.line,
          padding: 12,
          opacity: st.ok ? 1 : 0.42,
          minHeight: wide ? 0 : 118,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={a.icon} color={color} size={18} />
          </View>
          <Text style={{ fontFamily: F.pixel, fontSize: 8, color: C.text }}>{fmtHours(a.hours(s))}</Text>
        </View>
        <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 14, marginTop: 8 }} numberOfLines={2}>
          {a.label(s)}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
          {hint.energy !== undefined && hint.energy !== 0 && (
            <Text style={{ fontFamily: F.uiBold, fontSize: 11, color: hint.energy > 0 ? C.green : C.amber }}>
              ⚡{hint.energy > 0 ? '+' : ''}
              {hint.energy}
            </Text>
          )}
          {hint.money !== undefined && hint.money !== 0 && (
            <Text style={{ fontFamily: F.uiBold, fontSize: 11, color: hint.money > 0 ? C.green : C.red }}>
              {fmtMoney(hint.money, true)}
              {Math.abs(hint.money) >= 150 && a.cat === 'food' ? '/mois' : ''}
            </Text>
          )}
        </View>
        <Text style={{ fontFamily: F.uiLight, color: C.muted, fontSize: 11, marginTop: 4 }} numberOfLines={2}>
          {done ? 'Déjà fait aujourd’hui' : !st.ok ? st.reason : hint.tags.filter(Boolean).join(' · ')}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export function ActionDeck({ s, onAction, onSleep }: { s: GameState; onAction: (id: string) => void; onSleep: () => void }) {
  const [tab, setTab] = useState<Tab>('vital');
  const visible = ACTIONS.filter((a) => !a.visible || a.visible(s));
  const featured = visible.filter((a) => a.featured?.(s) && actionState(s, a).ok);
  const featuredIds = new Set(featured.map((a) => a.id));
  const list = visible.filter((a) => a.tab === tab && !featuredIds.has(a.id));

  return (
    <View style={{ paddingHorizontal: 16 }}>
      {featured.map((a) => (
        <View key={a.id} style={{ marginBottom: 10 }}>
          <Card s={s} a={a} onPress={onAction} wide />
        </View>
      ))}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
        {TABS.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setTab(t.id)}
            style={{
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: tab === t.id ? C.text : C.panel,
              borderWidth: 1,
              borderColor: tab === t.id ? C.text : C.line,
            }}
          >
            <Text style={{ fontFamily: F.uiBold, fontSize: 13, color: tab === t.id ? C.bg : C.muted }}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 10 }}>
        {list.map((a) => (
          <Card key={a.id} s={s} a={a} onPress={onAction} />
        ))}
        {list.length === 0 && (
          <Text style={{ fontFamily: F.ui, color: C.dim, fontSize: 12, paddingVertical: 12 }}>Rien de plus dans cette catégorie pour l’instant.</Text>
        )}
      </View>
      <SleepButton s={s} onSleep={onSleep} />
    </View>
  );
}

function SleepButton({ s, onSleep }: { s: GameState; onSleep: () => void }) {
  const left = 24 - s.blocks.reduce((a, b) => a + b.hours, 0);
  const short = left < 6;
  return (
    <Pressable
      onPress={onSleep}
      style={({ pressed }) => ({
        marginTop: 16,
        marginBottom: 8,
        borderRadius: 18,
        paddingVertical: 16,
        paddingHorizontal: 18,
        backgroundColor: pressed ? '#2c2a6b' : '#25235c',
        borderWidth: 1,
        borderColor: short ? C.red : '#3d3a8c',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      })}
    >
      <Icon name="moon" color={C.cream} size={22} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: F.uiBold, color: C.cream, fontSize: 16 }}>Dormir — {fmtHours(Math.max(0, left))}</Text>
        <Text style={{ fontFamily: F.ui, color: short ? C.red : '#a9a6e6', fontSize: 11, marginTop: 2 }}>
          {short ? 'Moins de 6h : demain sera rude.' : 'Le reste de la roue devient du sommeil. Fin du mois.'}
        </Text>
      </View>
    </Pressable>
  );
}
