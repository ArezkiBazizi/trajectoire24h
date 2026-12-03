import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Line, Polyline, Text as SvgText } from 'react-native-svg';
import { DayReport, Ending, fmtHours, fmtMoney } from '../engine/state';
import { ShopItem } from '../engine/meta';
import { C, F, pxText } from '../theme';
import { play } from '../audio';
import { Icon } from './Icon';

function useAppear(d = 320) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: d, useNativeDriver: true }).start();
  }, [v, d]);
  return v;
}

export function Button({ label, onPress, kind = 'primary', icon }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost'; icon?: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        borderRadius: 12,
        paddingVertical: 14,
        alignItems: 'center',
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: kind === 'primary' ? (pressed ? '#e9a03a' : C.amber) : pressed ? C.panel2 : 'transparent',
        borderWidth: kind === 'ghost' ? 1 : 0,
        borderColor: C.line,
      })}
    >
      {icon && <Icon name={icon} size={16} color={kind === 'primary' ? '#1a1206' : C.text} />}
      <Text style={{ fontFamily: F.uiBold, fontSize: 15, color: kind === 'primary' ? '#1a1206' : C.text }}>{label}</Text>
    </Pressable>
  );
}

// Pièces qui volent vers le compteur quand le mois est positif.
function Coins({ n }: { n: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 120 }}>
      {Array.from({ length: n }, (_, i) => (
        <Coin key={i} i={i} />
      ))}
    </View>
  );
}
function Coin({ i }: { i: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 700, delay: 120 + i * 70, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => i % 3 === 0 && play('coin', false));
  }, [v, i]);
  const x0 = 40 + ((i * 47) % 220);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x0,
        top: 60,
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: '#ffcf6e',
        borderWidth: 2,
        borderColor: '#b7791f',
        opacity: v.interpolate({ inputRange: [0, 0.9, 1], outputRange: [1, 1, 0] }),
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -260] }) }, { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 20 - x0] }) }],
      }}
    />
  );
}

export function DaySummary({ r, onNext, onPause }: { r: DayReport; onNext: () => void; onPause: () => void }) {
  const a = useAppear();
  useEffect(() => {
    play(r.birthday ? 'promo' : 'jingle', false);
  }, [r.day, r.birthday]);
  const income = r.ledger.filter((l) => l.amount > 0);
  const costs = r.ledger.filter((l) => l.amount < 0).sort((x, y) => x.amount - y.amount);
  const yearly = !!r.birthday;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(8,6,12,0.88)', justifyContent: 'flex-end' }}>
      <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }], backgroundColor: C.panel, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderColor: C.line, maxHeight: '90%' }}>
        {r.net > 0 && <Coins n={Math.min(12, 3 + Math.round(r.net / 300))} />}
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 30 }}>
          {yearly && (
            <View style={{ backgroundColor: C.amber + '22', borderRadius: 12, padding: 12, marginBottom: 14 }}>
              <Text style={{ fontFamily: F.pixel, fontSize: 10, color: C.amber, textAlign: 'center' }}>★ {pxText(r.birthday!.toUpperCase())} ★</Text>
              <Text style={{ fontFamily: F.ui, fontSize: 12, color: C.text, textAlign: 'center', marginTop: 6 }}>Une année de plus. Un bon moment pour souffler.</Text>
            </View>
          )}
          <Text style={{ fontFamily: F.pixel, fontSize: 8, color: C.muted }}>BILAN DU MOIS</Text>
          <Text style={{ fontFamily: F.uiBold, fontSize: 32, color: r.net >= 0 ? C.green : C.red, marginTop: 4 }}>{fmtMoney(r.net, true)}</Text>
          <Text style={{ fontFamily: F.ui, fontSize: 12, color: C.muted, marginTop: 2 }}>{r.sleep > 0 ? `${fmtHours(r.sleep)} de sommeil` : 'Pas de sommeil'} · 1 journée = 1 mois</Text>

          {r.objective && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, backgroundColor: C.panel2, borderRadius: 10, padding: 10 }}>
              <Text style={{ fontSize: 16 }}>{r.objective.ok ? '✅' : '▫️'}</Text>
              <Text style={{ fontFamily: F.ui, color: r.objective.ok ? C.text : C.muted, fontSize: 13, flex: 1 }}>
                {r.objective.label}
                {r.objective.ok ? ' · +1 Souvenir' : ''}
              </Text>
            </View>
          )}
          {r.year && (
            <View style={{ marginTop: 8, backgroundColor: C.panel2, borderRadius: 10, padding: 10 }}>
              <Text style={{ fontFamily: F.uiBold, color: r.year.ok ? C.amber : C.muted, fontSize: 13 }}>
                {r.year.ok ? '★ Objectif de l’année atteint' : 'Objectif de l’année manqué'} · {r.year.label}
                {r.year.ok ? ' · +5 Souvenirs' : ''}
              </Text>
              <Text style={{ fontFamily: F.ui, color: C.muted, fontSize: 12, marginTop: 4 }}>Patrimoine sur l’année : {fmtMoney(r.year.netDelta, true)}</Text>
            </View>
          )}

          <View style={{ marginTop: 14, gap: 6 }}>
            {[...income, ...costs].map((l, i) => (
              <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: F.uiLight, color: C.text, fontSize: 13, flex: 1 }} numberOfLines={1}>
                  {l.label}
                </Text>
                <Text style={{ fontFamily: F.uiBold, color: l.amount >= 0 ? C.green : C.text, fontSize: 13 }}>{fmtMoney(l.amount, true)}</Text>
              </View>
            ))}
          </View>
          {r.notes.length > 0 && (
            <View style={{ marginTop: 14, gap: 6 }}>
              {r.notes.map((n, i) => (
                <Text key={i} style={{ fontFamily: F.ui, color: C.amber, fontSize: 12.5, lineHeight: 17 }}>
                  › {n}
                </Text>
              ))}
            </View>
          )}
          {r.teaser && (
            <View style={{ marginTop: 16, borderLeftWidth: 3, borderLeftColor: C.violet, paddingLeft: 10 }}>
              <Text style={{ fontFamily: F.uiBold, color: '#c4b5fd', fontSize: 13 }}>{r.teaser}</Text>
            </View>
          )}
          <View style={{ marginTop: 18, gap: 8 }}>
            <Button label={yearly ? 'Continuer' : 'Mois suivant'} onPress={onNext} />
            {yearly && <Button label="Faire une pause" kind="ghost" onPress={onPause} />}
          </View>
        </ScrollView>
      </Animated.View>
    </View>
  );
}

function LifeCurve({ curve, w }: { curve: Ending['curve']; w: number }) {
  if (curve.length < 2) return null;
  const h = 110;
  const maxD = curve[curve.length - 1].d || 1;
  const nws = curve.map((c) => c.nw);
  const lo = Math.min(0, ...nws);
  const hi = Math.max(1, ...nws);
  const X = (d: number) => (d / maxD) * (w - 8) + 4;
  const Ynw = (v: number) => h - 14 - ((v - lo) / (hi - lo)) * (h - 24);
  const Y100 = (v: number) => h - 14 - (v / 100) * (h - 24);
  const pts = (f: (c: Ending['curve'][number]) => number) => curve.map((c) => `${X(c.d).toFixed(1)},${f(c).toFixed(1)}`).join(' ');
  return (
    <Svg width={w} height={h}>
      <Line x1={4} y1={h - 14} x2={w - 4} y2={h - 14} stroke={C.line} />
      <Polyline points={pts((c) => Y100(c.stress))} stroke={C.violet} strokeWidth={1.5} fill="none" opacity={0.7} />
      <Polyline points={pts((c) => Y100(c.phys))} stroke={C.green} strokeWidth={1.5} fill="none" opacity={0.7} />
      <Polyline points={pts((c) => Ynw(c.nw))} stroke={C.amber} strokeWidth={2.5} fill="none" />
      <SvgText x={4} y={h - 2} fill={C.dim} fontSize={9}>25 ans</SvgText>
      <SvgText x={w - 4} y={h - 2} fill={C.dim} fontSize={9} textAnchor="end">{`${25 + Math.floor(maxD / 12)} ans`}</SvgText>
      <SvgText x={w - 4} y={10} fill={C.amber} fontSize={9} textAnchor="end">Patrimoine</SvgText>
      <SvgText x={w - 4} y={21} fill={C.green} fontSize={9} textAnchor="end">Forme</SvgText>
      <SvgText x={w - 4} y={32} fill={C.violet} fontSize={9} textAnchor="end">Stress</SvgText>
    </Svg>
  );
}

export function GameOver({ e, gained, next, souvenirs, best, onHeir, onNew, onHeritage, width }: { e: Ending; gained: { souvenirs: number; breakdown: { label: string; n: number }[]; newEntries: number }; next: ShopItem | null; souvenirs: number; best: number; onHeir: (() => void) | null; onNew: () => void; onHeritage: () => void; width: number }) {
  const a = useAppear(600);
  return (
    <Animated.ScrollView style={{ opacity: a, flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={{ fontFamily: F.pixel, fontSize: 10, color: e.reason === 'retraite' ? C.amber : C.red }}>{pxText(e.title.toUpperCase())}</Text>
      <View style={{ marginTop: 14, backgroundColor: C.cream, borderRadius: 4, padding: 16, borderWidth: 2, borderColor: '#1b1622' }}>
        <Text style={{ fontFamily: F.pixel, fontSize: 7, color: '#8a7f70' }}>NECROLOGIE</Text>
        <Text style={{ fontFamily: F.uiLight, fontSize: 15, lineHeight: 22, color: '#1b1722', marginTop: 8 }}>{e.obituary}</Text>
      </View>
      {e.pivot && (
        <View style={{ marginTop: 12, borderLeftWidth: 3, borderLeftColor: C.amber, paddingLeft: 10 }}>
          <Text style={{ fontFamily: F.pixel, fontSize: 7, color: C.muted }}>LE CHOIX QUI A TOUT CHANGE</Text>
          <Text style={{ fontFamily: F.uiBold, fontSize: 14, color: C.text, marginTop: 4 }}>{e.pivot}</Text>
        </View>
      )}
      <View style={{ marginTop: 16 }}>
        <LifeCurve curve={e.curve} w={width - 40} />
      </View>
      <Text style={{ fontFamily: F.pixel, fontSize: 8, color: C.muted, marginTop: 16 }}>HERITAGE</Text>
      <Text style={{ fontFamily: F.uiBold, fontSize: 40, color: C.text }}>{e.heritage.toLocaleString('fr-FR')}</Text>
      {e.heritage >= best && <Text style={{ fontFamily: F.uiBold, color: C.amber, fontSize: 13 }}>Nouveau record !</Text>}
      <View style={{ marginTop: 8, backgroundColor: C.panel, borderRadius: 12, padding: 12, gap: 6, borderWidth: 1, borderColor: C.line }}>
        <Text style={{ fontFamily: F.uiBold, color: C.amber, fontSize: 15 }}>{e.archetype}</Text>
        <Text style={{ fontFamily: F.ui, color: C.muted, fontSize: 12 }}>
          Patrimoine {fmtMoney(e.netWorth)} · Longévité {e.lifespan} ans
        </Text>
        {e.breakdown.map((l) => (
          <View key={l.label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: F.uiLight, color: C.text, fontSize: 13 }}>{l.label}</Text>
            <Text style={{ fontFamily: F.uiBold, color: l.amount >= 0 ? C.text : C.red, fontSize: 13 }}>
              {l.amount >= 0 ? '+' : ''}
              {l.amount.toLocaleString('fr-FR')}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ marginTop: 12, backgroundColor: '#2a2140', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.violet }}>
        <Text style={{ fontFamily: F.uiBold, color: '#c4b5fd', fontSize: 15 }}>+{gained.souvenirs} Souvenirs</Text>
        {gained.breakdown.map((b) => (
          <Text key={b.label} style={{ fontFamily: F.ui, color: C.muted, fontSize: 12, marginTop: 2 }}>
            {b.label} : +{b.n}
          </Text>
        ))}
        {next && (
          <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 12, marginTop: 8 }}>
            {souvenirs >= next.cost ? `Tu peux débloquer : ${next.label}` : `Plus que ${next.cost - souvenirs} Souvenirs pour : ${next.label}`}
          </Text>
        )}
      </View>
      <View style={{ marginTop: 18, gap: 8 }}>
        {onHeir && <Button label="Jouer son enfant" icon="heart" onPress={onHeir} />}
        <Button label="Héritage" icon="key" kind={onHeir ? 'ghost' : 'primary'} onPress={onHeritage} />
        <Button label="Revivre une vie" kind="ghost" onPress={onNew} />
      </View>
    </Animated.ScrollView>
  );
}

export function Toast({ text, seq }: { text: string | null; seq: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!text) return;
    v.setValue(0);
    Animated.sequence([Animated.timing(v, { toValue: 1, duration: 180, useNativeDriver: true }), Animated.delay(2200), Animated.timing(v, { toValue: 0, duration: 300, useNativeDriver: true })]).start();
  }, [text, seq, v]);
  if (!text) return null;
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 14, right: 14, bottom: 24, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }], backgroundColor: C.cream, borderRadius: 6, borderWidth: 2, borderColor: '#1b1622', paddingVertical: 10, paddingHorizontal: 14 }}>
      <Text style={{ fontFamily: F.uiBold, color: '#1b1722', fontSize: 13 }}>{text}</Text>
    </Animated.View>
  );
}

export function Modal({ title, text, actions }: { title: string; text: string; actions: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' }[] }) {
  const a = useAppear();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(8,6,12,0.86)', justifyContent: 'center', padding: 24 }}>
      <Animated.View style={{ opacity: a, backgroundColor: C.panel, borderRadius: 16, padding: 20, borderWidth: 1, borderColor: C.line }}>
        <Text style={{ fontFamily: F.uiBold, fontSize: 19, color: C.text }}>{title}</Text>
        <Text style={{ fontFamily: F.uiLight, fontSize: 14, lineHeight: 20, color: C.muted, marginTop: 8 }}>{text}</Text>
        <View style={{ marginTop: 18, gap: 8 }}>
          {actions.map((x) => (
            <Button key={x.label} label={x.label} kind={x.kind ?? 'primary'} onPress={x.onPress} />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}
