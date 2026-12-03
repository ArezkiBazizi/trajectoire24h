import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { CAT_COLORS, PARTNERS } from '../engine/constants';
import {
  GameState,
  ageYears,
  attraction,
  careerTitle,
  clockHour,
  fmtClock,
  fmtHours,
  fmtMoney,
  hoursLeft,
  socialScore,
  statusScore,
} from '../engine/state';
import { C, F } from '../theme';
import { Icon } from './Icon';

function Bar({ label, value, max = 100, color, invert = false, alertLow = false, extra }: { label: string; value: number; max?: number; color: string; invert?: boolean; alertLow?: boolean; extra?: string }) {
  const w = useRef(new Animated.Value(value / max)).current;
  useEffect(() => {
    Animated.timing(w, { toValue: Math.max(0, Math.min(1, value / max)), duration: 450, useNativeDriver: false }).start();
  }, [value, max, w]);
  const danger = invert ? value > 75 : alertLow && value / max < 0.2;
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={{ fontFamily: F.ui, color: danger ? C.red : C.muted, fontSize: 10 }} numberOfLines={1}>
          {label}
        </Text>
        <Text style={{ fontFamily: F.uiBold, color: danger ? C.red : C.text, fontSize: 10 }}>{extra ?? Math.round(value)}</Text>
      </View>
      <View style={{ height: 5, borderRadius: 3, backgroundColor: C.panel2, overflow: 'hidden' }}>
        <Animated.View
          style={{
            height: 5,
            borderRadius: 3,
            backgroundColor: danger ? C.red : color,
            width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          }}
        />
      </View>
    </View>
  );
}

export function Hud({ s, onMenu, muted, onMute }: { s: GameState; onMenu: () => void; muted: boolean; onMute: () => void }) {
  const money = useRef(new Animated.Value(0)).current;
  const prev = useRef(s.money);
  useEffect(() => {
    if (prev.current !== s.money) {
      money.setValue(1);
      Animated.timing(money, { toValue: 0, duration: 900, useNativeDriver: false }).start();
    }
    prev.current = s.money;
  }, [s.money, money]);
  const flash = money.interpolate({ inputRange: [0, 1], outputRange: [s.money < 0 ? C.red : C.text, C.amber] });

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, backgroundColor: C.bg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Animated.Text style={{ fontFamily: F.uiBold, fontSize: 26, color: flash, letterSpacing: -0.5 }}>{fmtMoney(s.money)}</Animated.Text>
          <Text style={{ fontFamily: F.ui, fontSize: 11, color: C.muted, marginTop: 1 }}>
            {ageYears(s)} ans · {careerTitle(s)}
            {s.etf > 0 ? ` · ETF ${fmtMoney(s.etf)}` : ''}
          </Text>
        </View>
        <Pressable onPress={onMute} hitSlop={10} style={{ padding: 8, marginRight: 4 }}>
          <Icon name={muted ? 'mute' : 'sound'} color={C.muted} size={20} />
        </Pressable>
        <Pressable
          onPress={onMenu}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.panel2, borderColor: C.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 }}
        >
          <Icon name="menu" color={C.text} size={16} />
          <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 13 }}>Vie</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Bar label="Énergie" value={s.energy} max={s.energyMax} color={C.amber} alertLow />
        <Bar label="Stress" value={s.stress} color={C.violet} invert />
        <Bar label="Physique" value={s.physique} color={C.green} alertLow />
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        <Bar label="Crédit social" value={socialScore(s)} color={C.pink} />
        <Bar label="Statut pro" value={statusScore(s)} color={C.blue} />
        {s.partner ? (
          <Bar label={`♥ ${s.partner.name}`} value={s.partner.relation} color={'#f43f5e'} alertLow />
        ) : (
          <Bar label={s.candidate ? `Match : ${s.candidate.name}` : 'Attirance'} value={attraction(s)} color={'#f43f5e'} />
        )}
      </View>
      <Timeline s={s} />
      {(s.tired || s.vehicleBroken > 0 || s.strikeDays > 0 || s.money < 0 || s.partner) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {s.tired && <Chip text="Nuit courte : −productivité" color={C.red} />}
          {s.money < 0 && <Chip text="Découvert" color={C.red} />}
          {s.vehicleBroken > 0 && <Chip text={`Véhicule en panne (${s.vehicleBroken} j)`} color={C.amber} />}
          {s.strikeDays > 0 && <Chip text="Grève : trajets ×2" color={C.amber} />}
          {s.partner && <Chip text={PARTNERS[s.partner.arch].title} color={'#f43f5e'} />}
        </View>
      )}
    </View>
  );
}

function Timeline({ s }: { s: GameState }) {
  const left = hoursLeft(s);
  const urgent = left > 0 && left < 2;
  return (
    <View style={{ marginTop: 12 }}>
      <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: C.panel2 }}>
        {s.blocks.map((b) => (
          <View key={b.id} style={{ flex: b.hours, backgroundColor: CAT_COLORS[b.cat], borderRightWidth: 1, borderRightColor: C.bg }} />
        ))}
        {left > 0 && <View style={{ flex: left }} />}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        <Text style={{ fontFamily: F.pixel, fontSize: 8, color: C.text }}>{fmtClock(clockHour(s))}</Text>
        <Text style={{ fontFamily: F.uiBold, fontSize: 10, color: urgent ? C.red : left < 6 ? C.amber : C.muted }}>{fmtHours(left)} libres</Text>
      </View>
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
