import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { ambitionDef } from '../engine/goals';
import { GameState, Impact, ageYears, attraction, careerTitle, fmtMoney, socialScore, statusScore } from '../engine/state';
import { C, F, pxText } from '../theme';
import { Icon } from './Icon';

// Jauge compacte : pulsation quand elle bouge, point d'ampleur (Reigns) pendant l'aperçu d'un choix.
function Gauge({ label, value, max = 100, color, alert, dot }: { label: string; value: number; max?: number; color: string; alert?: 'low' | 'high'; dot?: 1 | 2 | 3 }) {
  const w = useRef(new Animated.Value(value / max)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const prev = useRef(value);
  useEffect(() => {
    Animated.timing(w, { toValue: Math.max(0, Math.min(1, value / max)), duration: 420, useNativeDriver: false }).start();
    if (Math.abs(value - prev.current) >= 1) {
      pulse.setValue(1.18);
      Animated.spring(pulse, { toValue: 1, friction: 4, useNativeDriver: true }).start();
    }
    prev.current = value;
  }, [value, max, w, pulse]);
  const danger = alert === 'low' ? value / max < 0.2 : alert === 'high' ? value > 75 : false;
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 3, height: 14 }}>
        <Text style={{ fontFamily: F.ui, color: danger ? C.red : C.muted, fontSize: 10 }} numberOfLines={1}>
          {label}
        </Text>
        {dot ? (
          <View style={{ width: 4 + dot * 3, height: 4 + dot * 3, borderRadius: 8, backgroundColor: C.cream }} />
        ) : (
          <Animated.Text style={{ fontFamily: F.uiBold, color: danger ? C.red : C.text, fontSize: 10, transform: [{ scale: pulse }] }}>{Math.round(value)}</Animated.Text>
        )}
      </View>
      <View style={{ height: 4, borderRadius: 2, backgroundColor: C.panel2, overflow: 'hidden' }}>
        <Animated.View style={{ height: 4, borderRadius: 2, backgroundColor: danger ? C.red : color, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
    </View>
  );
}

export function Hud({ s, impact, onMenu }: { s: GameState; impact: Impact | null; onMenu: () => void }) {
  const flash = useRef(new Animated.Value(0)).current;
  const prev = useRef(s.money);
  useEffect(() => {
    if (prev.current !== s.money) {
      flash.setValue(1);
      Animated.timing(flash, { toValue: 0, duration: 900, useNativeDriver: false }).start();
    }
    prev.current = s.money;
  }, [s.money, flash]);
  const moneyColor = flash.interpolate({ inputRange: [0, 1], outputRange: [s.money < 0 ? C.red : C.text, C.amber] });
  const i = impact ?? {};
  const amb = ambitionDef(s.objectives.ambition);
  return (
    <View style={{ paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8, backgroundColor: C.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Animated.Text style={{ fontFamily: F.uiBold, fontSize: 22, color: moneyColor, letterSpacing: -0.5 }}>{fmtMoney(s.money)}</Animated.Text>
            {!!i.money && <View style={{ width: 4 + i.money * 3, height: 4 + i.money * 3, borderRadius: 8, backgroundColor: C.cream }} />}
          </View>
          <Text style={{ fontFamily: F.ui, fontSize: 11, color: C.muted }}>
            {s.name} · {ageYears(s)} ans · {careerTitle(s)}
            {s.etf > 0 ? ` · ETF ${fmtMoney(s.etf)}` : ''}
          </Text>
        </View>
        <Pressable onPress={onMenu} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.panel2, borderColor: C.line, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7 }}>
          <Icon name="menu" color={C.text} size={15} />
          <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 13 }}>Vie</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        <Gauge label="Énergie" value={s.energy} max={s.energyMax} color={C.amber} alert="low" dot={i.energy} />
        <Gauge label="Stress" value={s.stress} color={C.violet} alert="high" dot={i.stress} />
        <Gauge label="Forme" value={s.physique} color={C.green} alert="low" dot={i.physique} />
        <Gauge label="Social" value={socialScore(s)} color={C.pink} dot={i.social} />
        <Gauge label="Statut" value={statusScore(s)} color={C.blue} dot={i.career} />
        {s.partner ? (
          <Gauge label={`♥ ${s.partner.name}`} value={s.partner.relation} color="#f43f5e" alert="low" dot={i.love} />
        ) : (
          <Gauge label="Charme" value={attraction(s)} color="#f43f5e" dot={i.love} />
        )}
      </View>
      {!!i.health && (
        <Text style={{ fontFamily: F.ui, fontSize: 10, color: C.cream, marginTop: 4 }}>
          ♥ Santé : impact {'●'.repeat(i.health)}
        </Text>
      )}
      <View style={{ marginTop: 8, gap: 2 }}>
        <Obj tag="Aujourd’hui" text={s.objectives.today?.label ?? '—'} />
        <Obj tag="Cette année" text={s.objectives.year?.label ?? '—'} />
        <Obj tag="Ambition" text={amb ? amb.label + (s.flags.ambitionDone ? ' ✓' : '') : 'À choisir'} gold />
      </View>
    </View>
  );
}

function Obj({ tag, text, gold }: { tag: string; text: string; gold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Text style={{ fontFamily: F.pixel, fontSize: 6, color: gold ? C.amber : C.dim, width: 74 }}>{pxText(tag.toUpperCase().replace('’', "'"))}</Text>
      <Text style={{ fontFamily: F.ui, fontSize: 11, color: gold ? C.amber : C.muted, flex: 1 }} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

export function Chip({ text, color }: { text: string; color: string }) {
  return (
    <View style={{ borderColor: color, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Text style={{ fontFamily: F.ui, color, fontSize: 10 }}>{text}</Text>
    </View>
  );
}
