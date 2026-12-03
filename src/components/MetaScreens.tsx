import React, { useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { AMBITIONS } from '../engine/goals';
import { Meta, SHOP, Settings, buy, codexCards } from '../engine/meta';
import { OriginId, TraitId } from '../engine/state';
import { C, F, pxText } from '../theme';
import { Button } from './Screens';
import { Icon } from './Icon';
import { Scene } from './world/scenes';
import { Hero } from './world/Hero';

const Header = ({ title, onBack }: { title: string; onBack: () => void }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 }}>
    <Text style={{ fontFamily: F.pixel, fontSize: 12, color: C.text, flex: 1 }}>{pxText(title.toUpperCase())}</Text>
    <Pressable onPress={onBack} hitSlop={12}>
      <Icon name="close" color={C.text} size={22} />
    </Pressable>
  </View>
);

export function TitleScreen(p: { meta: Meta; hasSave: boolean; challengeLabel: string; challengeDone: boolean | undefined; fonts: boolean; width: number; onContinue: () => void; onNew: () => void; onDaily: () => void; onHeritage: () => void; onCodex: () => void; onSettings: () => void }) {
  const k = Math.max(1, Math.floor(p.width / 120));
  const H = 70;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: 30 }}>
      <View style={{ width: 120 * k, height: H * k, alignSelf: 'center' }}>
        <Scene loc="salon" ctx={{ H, hour: 19.5, housing: 'banlieue', vehicle: 'metro', dog: false, fonts: p.fonts }} />
        <View style={{ position: 'absolute', left: 24 * k, top: (Math.round(H * 0.5) + Math.round(H * 0.5 * 0.42) - 22) * k }}>
          <Hero pose="sit" look={{ shirt: '#8b5cf6' }} scale={k} facing={1} tired={false} twitch={false} speed={1} />
        </View>
      </View>
      <View style={{ padding: 22 }}>
        <Text style={{ fontFamily: F.pixel, fontSize: 32, color: C.text }}>24H</Text>
        <Text style={{ fontFamily: F.pixel, fontSize: 11, color: C.amber, marginTop: 10 }}>LA TRAJECTOIRE</Text>
        <Text style={{ fontFamily: F.uiLight, fontSize: 14, color: C.muted, marginTop: 14, lineHeight: 20 }}>
          Chaque journée est un mois de ta vie. Lève-toi, fais tes choix, rentre dormir. Recommence jusqu’à 65 ans — si ton corps tient.
        </Text>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 14 }}>
          <Text style={{ fontFamily: F.ui, fontSize: 12, color: C.text }}>✦ {p.meta.souvenirs} Souvenirs</Text>
          {p.meta.best > 0 && <Text style={{ fontFamily: F.ui, fontSize: 12, color: C.text }}>Record : {p.meta.best.toLocaleString('fr-FR')}</Text>}
          {p.meta.lives > 0 && <Text style={{ fontFamily: F.ui, fontSize: 12, color: C.muted }}>{p.meta.lives} vie{p.meta.lives > 1 ? 's' : ''}</Text>}
        </View>
        <View style={{ gap: 10, marginTop: 20 }}>
          {p.hasSave && <Button label="Reprendre ma vie" onPress={p.onContinue} />}
          <Button label={p.hasSave ? 'Nouvelle vie' : 'Commencer à 25 ans'} kind={p.hasSave ? 'ghost' : 'primary'} onPress={p.onNew} />
          <Pressable onPress={p.onDaily} style={{ backgroundColor: C.panel, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.line }}>
            <Text style={{ fontFamily: F.pixel, fontSize: 7, color: C.muted }}>DEFI DU JOUR · MEME GRAINE POUR TOUS</Text>
            <Text style={{ fontFamily: F.uiBold, fontSize: 14, color: C.text, marginTop: 6 }}>{p.challengeLabel}</Text>
            <Text style={{ fontFamily: F.ui, fontSize: 11, color: p.challengeDone === undefined ? C.muted : p.challengeDone ? C.green : C.red, marginTop: 4 }}>
              {p.challengeDone === undefined ? 'Pas encore tenté. Aucune série à entretenir.' : p.challengeDone ? 'Réussi aujourd’hui ✓' : 'Tenté aujourd’hui — demain, un autre défi.'}
            </Text>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button label="Héritage" icon="key" kind="ghost" onPress={p.onHeritage} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Codex" icon="journal" kind="ghost" onPress={p.onCodex} />
            </View>
          </View>
          <Button label="Réglages" icon="sound" kind="ghost" onPress={p.onSettings} />
        </View>
      </View>
    </ScrollView>
  );
}

export function NewLife({ meta, onStart, onBack }: { meta: Meta; onStart: (o: { origin: OriginId; trait: TraitId | null }) => void; onBack: () => void }) {
  const [origin, setOrigin] = useState<OriginId>('standard');
  const [trait, setTrait] = useState<TraitId | null>(null);
  const origins = [{ id: 'standard', label: 'Jeune actif', plus: '2 200 € net, 1 500 € d’épargne', minus: 'Studio à 55 min du bureau' }, ...SHOP.filter((i) => i.kind === 'origin' && meta.unlocked.includes(i.id)).map((i) => ({ id: i.id.slice(7), label: i.label, plus: i.plus, minus: i.minus }))];
  const traits = SHOP.filter((i) => i.kind === 'trait' && meta.unlocked.includes(i.id));
  const Card = ({ on, title, plus, minus, onPress }: { on: boolean; title: string; plus: string; minus: string; onPress: () => void }) => (
    <Pressable onPress={onPress} style={{ backgroundColor: on ? '#2a2140' : C.panel, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: on ? C.amber : C.line, marginBottom: 8 }}>
      <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 14 }}>{title}</Text>
      <Text style={{ fontFamily: F.ui, color: C.green, fontSize: 12, marginTop: 4 }}>+ {plus}</Text>
      {!!minus && <Text style={{ fontFamily: F.ui, color: C.red, fontSize: 12, marginTop: 2 }}>− {minus}</Text>}
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Nouvelle vie" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={{ fontFamily: F.pixel, fontSize: 8, color: C.muted, marginBottom: 10 }}>ORIGINE</Text>
        {origins.map((o) => (
          <Card key={o.id} on={origin === o.id} title={o.label} plus={o.plus} minus={o.minus} onPress={() => setOrigin(o.id as OriginId)} />
        ))}
        <Text style={{ fontFamily: F.pixel, fontSize: 8, color: C.muted, marginVertical: 10 }}>TRAIT</Text>
        <Card on={trait === null} title="Aucun" plus="Une vie sans prédisposition" minus="" onPress={() => setTrait(null)} />
        {traits.map((t) => (
          <Card key={t.id} on={trait === t.id.slice(6)} title={t.label} plus={t.plus} minus={t.minus} onPress={() => setTrait(t.id.slice(6) as TraitId)} />
        ))}
        {traits.length === 0 && <Text style={{ fontFamily: F.ui, color: C.dim, fontSize: 12 }}>Débloque des traits dans l’Héritage avec tes Souvenirs.</Text>}
        <View style={{ marginTop: 16 }}>
          <Button label="Se réveiller à 25 ans" onPress={() => onStart({ origin, trait })} />
        </View>
      </ScrollView>
    </View>
  );
}

export function HeritageScreen({ meta, onChange, onBack }: { meta: Meta; onChange: (m: Meta) => void; onBack: () => void }) {
  const groups: { kind: string; title: string }[] = [
    { kind: 'origin', title: 'Origines' },
    { kind: 'trait', title: 'Traits (bonus et malus)' },
    { kind: 'pack', title: 'Paquets d’événements' },
    { kind: 'hint', title: 'Indices sur l’espérance de vie' },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Héritage" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={{ fontFamily: F.uiBold, color: '#c4b5fd', fontSize: 18 }}>✦ {meta.souvenirs} Souvenirs</Text>
        <Text style={{ fontFamily: F.ui, color: C.muted, fontSize: 12, marginTop: 4, lineHeight: 17 }}>
          Chaque vie terminée laisse des Souvenirs : objectifs, accomplissements, pages du codex, longévité. Rien ne s’achète avec de l’argent réel.
        </Text>
        {groups.map((g) => (
          <View key={g.kind}>
            <Text style={{ fontFamily: F.pixel, fontSize: 8, color: C.muted, marginTop: 18, marginBottom: 8 }}>{pxText(g.title.toUpperCase())}</Text>
            {SHOP.filter((i) => i.kind === g.kind).map((i) => {
              const owned = meta.unlocked.includes(i.id);
              const can = !owned && meta.souvenirs >= i.cost;
              return (
                <View key={i.id} style={{ backgroundColor: C.panel, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: owned ? C.green : C.line, marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 14, flex: 1 }}>{i.label}</Text>
                    {owned ? (
                      <Text style={{ fontFamily: F.pixel, fontSize: 7, color: C.green }}>ACQUIS</Text>
                    ) : (
                      <Pressable
                        disabled={!can}
                        onPress={() => {
                          const m = JSON.parse(JSON.stringify(meta)) as Meta;
                          if (buy(m, i.id)) onChange(m);
                        }}
                        style={{ backgroundColor: can ? C.amber : C.panel2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}
                      >
                        <Text style={{ fontFamily: F.uiBold, color: can ? '#1a1206' : C.dim, fontSize: 12 }}>✦ {i.cost}</Text>
                      </Pressable>
                    )}
                  </View>
                  <Text style={{ fontFamily: F.ui, color: C.green, fontSize: 12, marginTop: 4 }}>+ {i.plus}</Text>
                  {!!i.minus && <Text style={{ fontFamily: F.ui, color: C.red, fontSize: 12, marginTop: 2 }}>− {i.minus}</Text>}
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

export function CodexScreen({ meta, onBack }: { meta: Meta; onBack: () => void }) {
  const cards = codexCards();
  const seen = cards.filter((c) => meta.codex.cards[c.id]).length;
  const Section = ({ title, items }: { title: string; items: { k: string; n: number }[] }) => (
    <View>
      <Text style={{ fontFamily: F.pixel, fontSize: 8, color: C.muted, marginTop: 18, marginBottom: 8 }}>{pxText(title.toUpperCase())}</Text>
      {items.length === 0 && <Text style={{ fontFamily: F.ui, color: C.dim, fontSize: 12 }}>???</Text>}
      {items.map((x) => (
        <Text key={x.k} style={{ fontFamily: F.ui, color: C.text, fontSize: 13, marginBottom: 4 }}>
          {x.k} <Text style={{ color: C.dim }}>×{x.n}</Text>
        </Text>
      ))}
    </View>
  );
  const rec = (r: Record<string, number>) => Object.entries(r).map(([k, n]) => ({ k, n }));
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Codex des moments de vie" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 16 }}>
          {seen} / {cards.length} moments vécus
        </Text>
        <View style={{ height: 6, backgroundColor: C.panel2, borderRadius: 3, marginTop: 8, overflow: 'hidden' }}>
          <View style={{ height: 6, width: `${(seen / cards.length) * 100}%`, backgroundColor: C.amber }} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
          {cards.map((c) => {
            const n = meta.codex.cards[c.id];
            return (
              <View key={c.id} style={{ width: '48.5%', backgroundColor: n ? C.panel : '#141119', borderRadius: 8, padding: 8, borderWidth: 1, borderColor: c.type === 'rare' && n ? C.amber : C.line }}>
                <Text style={{ fontFamily: F.pixel, fontSize: 6, color: c.type === 'rare' ? C.amber : c.type === 'consequence' ? '#c4b5fd' : C.dim }}>{c.type === 'rare' ? 'RARE' : c.type === 'consequence' ? 'CONSEQUENCE' : c.pack ? 'PAQUET' : 'MOMENT'}</Text>
                <Text style={{ fontFamily: F.uiBold, color: n ? C.text : C.dim, fontSize: 12, marginTop: 4 }} numberOfLines={2}>
                  {n ? c.title : `??? — ${c.mystery ?? ''}`}
                </Text>
              </View>
            );
          })}
        </View>
        <Section title="Archétypes de vie" items={rec(meta.codex.archetypes)} />
        <Section title="Fins" items={rec(meta.codex.endings).map((x) => ({ ...x, k: x.k === 'retraite' ? 'Retraite' : x.k === 'mort' ? 'Fin prématurée' : 'Faillite' }))} />
        <Section title="Causes de décès" items={rec(meta.codex.causes)} />
        <Section title="Ambitions accomplies" items={rec(meta.codex.ambitions).map((x) => ({ ...x, k: AMBITIONS.find((a) => a.id === x.k)?.label ?? x.k }))} />
      </ScrollView>
    </View>
  );
}

export function SettingsScreen({ settings, onChange, onBack }: { settings: Settings; onChange: (s: Settings) => void; onBack: () => void }) {
  const Row = ({ label, sub, value, set }: { label: string; sub?: string; value: boolean; set: (v: boolean) => void }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 14 }}>{label}</Text>
        {!!sub && <Text style={{ fontFamily: F.ui, color: C.muted, fontSize: 12, marginTop: 2 }}>{sub}</Text>}
      </View>
      <Switch value={value} onValueChange={set} trackColor={{ true: C.amber, false: C.panel2 }} />
    </View>
  );
  const up = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="Réglages" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Row label="Sons et ambiances" value={settings.sound} set={(v) => up({ sound: v })} />
        <Row label="Musique" sub="Couches qui suivent l’heure et ton stress" value={settings.music} set={(v) => up({ music: v })} />
        <Row label="Vibrations" sub="Uniquement sur les moments clés" value={settings.haptics} set={(v) => up({ haptics: v })} />
        <Row label="Le jeu coupe ma musique" sub="Désactivé : ton podcast continue en fond" value={!settings.mixWithOthers} set={(v) => up({ mixWithOthers: !v })} />
        <Row label="Mode tension" sub="5 secondes pour certaines décisions urgentes" value={settings.tension} set={(v) => up({ tension: v })} />
        <Text style={{ fontFamily: F.uiBold, color: C.text, fontSize: 14, marginTop: 18 }}>Mois rapides</Text>
        <Text style={{ fontFamily: F.ui, color: C.muted, fontSize: 12, marginTop: 2 }}>Les mois sans événement passent tout seuls (« 3 mois paisibles passent… »).</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {(['off', '50', 'always'] as const).map((v) => (
            <Pressable key={v} onPress={() => up({ fastMonths: v })} style={{ flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: settings.fastMonths === v ? C.amber : C.line, alignItems: 'center' }}>
              <Text style={{ fontFamily: F.uiBold, color: settings.fastMonths === v ? C.amber : C.muted, fontSize: 12 }}>{v === 'off' ? 'Jamais' : v === '50' ? 'Après 50 ans' : 'Toujours'}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={{ fontFamily: F.ui, color: C.dim, fontSize: 11, marginTop: 24, lineHeight: 16 }}>
          Aucune notification, aucune série à entretenir, aucun achat. Le jeu respecte le réglage iOS « Réduire les animations ».
        </Text>
      </ScrollView>
    </View>
  );
}
