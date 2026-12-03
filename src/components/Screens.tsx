import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { DayReport, Ending, fmtHours, fmtMoney } from '../engine/state';
import { C, F, pxText } from '../theme';
import { PixelScene } from './PixelScene';

function useAppear() {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 320, useNativeDriver: true }).start();
  }, [v]);
  return v;
}

export function Button({ label, onPress, kind = 'primary' }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        borderRadius: 16,
        paddingVertical: 16,
        alignItems: 'center',
        backgroundColor: kind === 'primary' ? (pressed ? '#e9a03a' : C.amber) : 'transparent',
        borderWidth: kind === 'ghost' ? 1 : 0,
        borderColor: C.line,
      })}
    >
      <Text style={{ fontFamily: F.uiBold, fontSize: 16, color: kind === 'primary' ? '#1a1206' : C.text }}>{label}</Text>
    </Pressable>
  );
}

export function DaySummary({ r, onNext }: { r: DayReport; onNext: () => void }) {
  const a = useAppear();
  const income = r.ledger.filter((l) => l.amount > 0);
  const costs = r.ledger.filter((l) => l.amount < 0).sort((x, y) => x.amount - y.amount);
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(8,6,12,0.9)', justifyContent: 'flex-end' }}>
      <Animated.View
        style={{
          opacity: a,
          transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }],
          backgroundColor: C.panel,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          borderWidth: 1,
          borderColor: C.line,
          maxHeight: '88%',
        }}
      >
        <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: 36 }}>
          {r.birthday && (
            <View style={{ backgroundColor: C.amber + '22', borderRadius: 14, padding: 12, marginBottom: 14 }}>
              <Text style={{ fontFamily: F.pixel, fontSize: 10, color: C.amber, textAlign: 'center' }}>★ {pxText(r.birthday.toUpperCase())} ★</Text>
            </View>
          )}
          <Text style={{ fontFamily: F.pixel, fontSize: 9, color: C.muted }}>BILAN DU MOIS</Text>
          <Text style={{ fontFamily: F.uiBold, fontSize: 34, color: r.net >= 0 ? C.green : C.red, marginTop: 6 }}>{fmtMoney(r.net, true)}</Text>
          <Text style={{ fontFamily: F.ui, fontSize: 13, color: C.muted, marginTop: 2 }}>
            {r.sleep > 0 ? `${fmtHours(r.sleep)} de sommeil` : 'Pas de sommeil'} · chaque journée = 1 mois
          </Text>

          <View style={{ marginTop: 18, gap: 8 }}>
            {[...income, ...costs].map((l, i) => (
              <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: F.uiLight, color: C.text, fontSize: 14, flex: 1 }} numberOfLines={1}>
                  {l.label}
                </Text>
                <Text style={{ fontFamily: F.uiBold, color: l.amount >= 0 ? C.green : C.text, fontSize: 14 }}>{fmtMoney(l.amount, true)}</Text>
              </View>
            ))}
          </View>

          {r.notes.length > 0 && (
            <View style={{ marginTop: 18, gap: 8 }}>
              {r.notes.map((n, i) => (
                <Text key={i} style={{ fontFamily: F.ui, color: C.amber, fontSize: 13, lineHeight: 18 }}>
                  › {n}
                </Text>
              ))}
            </View>
          )}
          <View style={{ marginTop: 22 }}>
            <Button label="Mois suivant" onPress={onNext} />
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

export function TitleScreen({ hasSave, best, onContinue, onNew, fontsLoaded }: { hasSave: boolean; best: number; onContinue: () => void; onNew: () => void; fontsLoaded: boolean }) {
  const a = useAppear();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <PixelScene scene="home" hour={19} vehicle="metro" fontsLoaded={fontsLoaded} />
      <Animated.View style={{ flex: 1, padding: 24, opacity: a, justifyContent: 'space-between' }}>
        <View>
          <Text style={{ fontFamily: F.pixel, fontSize: 34, color: C.text, marginTop: 8 }}>24H</Text>
          <Text style={{ fontFamily: F.pixel, fontSize: 12, color: C.amber, marginTop: 12 }}>LA TRAJECTOIRE</Text>
          <Text style={{ fontFamily: F.uiLight, fontSize: 15, color: C.muted, marginTop: 18, lineHeight: 22 }}>
            25 ans. Premier CDI. Chaque journée est un mois de ta vie, chaque minute une ressource. Optimise ton temps, ton argent et ta santé jusqu’à 65 ans — si ton corps tient.
          </Text>
          {best > 0 && <Text style={{ fontFamily: F.ui, fontSize: 13, color: C.text, marginTop: 18 }}>Meilleur héritage : {best.toLocaleString('fr-FR')} pts</Text>}
        </View>
        <View style={{ gap: 10, paddingBottom: 12 }}>
          {hasSave && <Button label="Reprendre ma vie" onPress={onContinue} />}
          <Button label={hasSave ? 'Nouvelle vie' : 'Commencer à 25 ans'} onPress={onNew} kind={hasSave ? 'ghost' : 'primary'} />
        </View>
      </Animated.View>
    </View>
  );
}

export function GameOver({ e, best, onRestart, fontsLoaded }: { e: Ending; best: number; onRestart: () => void; fontsLoaded: boolean }) {
  const a = useAppear();
  const record = e.heritage >= best;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <PixelScene scene="home" hour={e.reason === 'retraite' ? 18 : 23} vehicle="metro" shirt="#555" fontsLoaded={fontsLoaded} />
      <Animated.ScrollView style={{ opacity: a }} contentContainerStyle={{ padding: 24, paddingBottom: 40 }}>
        <Text style={{ fontFamily: F.pixel, fontSize: 10, color: e.reason === 'retraite' ? C.amber : C.red }}>{pxText(e.title.toUpperCase())}</Text>
        <Text style={{ fontFamily: F.uiLight, fontSize: 15, color: C.text, marginTop: 12, lineHeight: 22 }}>{e.text}</Text>
        <Text style={{ fontFamily: F.pixel, fontSize: 9, color: C.muted, marginTop: 26 }}>HERITAGE</Text>
        <Text style={{ fontFamily: F.uiBold, fontSize: 44, color: C.text, marginTop: 6 }}>{e.heritage.toLocaleString('fr-FR')}</Text>
        {record && <Text style={{ fontFamily: F.uiBold, color: C.amber, fontSize: 13 }}>Nouveau record !</Text>}
        <View style={{ marginTop: 10, backgroundColor: C.panel, borderRadius: 16, padding: 14, gap: 8, borderWidth: 1, borderColor: C.line }}>
          <Text style={{ fontFamily: F.uiBold, color: C.amber, fontSize: 16 }}>{e.archetype}</Text>
          <Text style={{ fontFamily: F.ui, color: C.muted, fontSize: 13 }}>
            Patrimoine {fmtMoney(e.netWorth)} · Longévité {e.lifespan} ans
          </Text>
          {e.breakdown.map((l) => (
            <View key={l.label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: F.uiLight, color: C.text, fontSize: 14 }}>{l.label}</Text>
              <Text style={{ fontFamily: F.uiBold, color: l.amount >= 0 ? C.text : C.red, fontSize: 14 }}>
                {l.amount >= 0 ? '+' : ''}
                {l.amount.toLocaleString('fr-FR')}
              </Text>
            </View>
          ))}
        </View>
        <View style={{ marginTop: 22 }}>
          <Button label="Revivre une vie" onPress={onRestart} />
        </View>
      </Animated.ScrollView>
    </View>
  );
}

export function Toast({ text, seq }: { text: string | null; seq: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!text) return;
    v.setValue(0);
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(v, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [text, seq, v]);
  if (!text) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 34,
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
        backgroundColor: C.cream,
        borderRadius: 14,
        paddingVertical: 12,
        paddingHorizontal: 16,
      }}
    >
      <Text style={{ fontFamily: F.uiBold, color: '#1b1722', fontSize: 14 }}>{text}</Text>
    </Animated.View>
  );
}
