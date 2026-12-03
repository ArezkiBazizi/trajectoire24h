import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts, PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import { SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';

import { GameState, Impact, NewGameOpts, OriginId, TraitId, ageYears, clone, newGame } from './src/engine/state';
import { autoDay } from './src/engine/flow';
import { Meta, challengeLabel, dailyChallenge, heirOptions, mergeLife, newMeta, nextUnlock, startOptions } from './src/engine/meta';
import { configure, initAudio, play, setAudio, startMusic, stopAll } from './src/audio';
import { C } from './src/theme';
import { Hud } from './src/components/Hud';
import { Stage } from './src/components/world/Stage';
import { LifePanel } from './src/components/LifePanel';
import { DaySummary, GameOver, Modal, Toast } from './src/components/Screens';
import { CodexScreen, HeritageScreen, NewLife, SettingsScreen, TitleScreen } from './src/components/MetaScreens';

const SAVE_KEY = 'trajectoire.save.v2';
const META_KEY = 'trajectoire.meta.v1';
const REMINDER_MS = 30 * 60 * 1000;
type Screen = 'title' | 'newlife' | 'game' | 'heritage' | 'codex' | 'settings' | 'over';

export default function App() {
  const [fonts] = useFonts({ PressStart2P_400Regular, SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceGrotesk_700Bold });
  const { width } = useWindowDimensions();
  const [screen, setScreen] = useState<Screen>('title');
  const [back, setBack] = useState<Screen>('title');
  const [meta, setMeta] = useState<Meta>(newMeta());
  const [s, setS] = useState<GameState | null>(null);
  const [saved, setSaved] = useState<GameState | null>(null);
  const [panel, setPanel] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);
  const [impact, setImpact] = useState<Impact | null>(null);
  const [toastSeq, setToastSeq] = useState(0);
  const [quiet, setQuiet] = useState<{ n: number; net: number } | null>(null);
  const [reminder, setReminder] = useState(false);
  const [reduce, setReduce] = useState(false);
  const [stageBox, setStageBox] = useState({ w: 0, h: 0 });
  const [gained, setGained] = useState<ReturnType<typeof mergeLife> | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const playStart = useRef(Date.now());
  const merged = useRef(false);

  // ——— Chargement ———
  useEffect(() => {
    (async () => {
      let m = newMeta();
      try {
        const [raw, rm] = await Promise.all([AsyncStorage.getItem(SAVE_KEY), AsyncStorage.getItem(META_KEY)]);
        if (rm) m = { ...newMeta(), ...JSON.parse(rm) };
        if (raw) {
          const g = JSON.parse(raw) as GameState;
          if (g.v === 2 && !g.ending) setSaved(g);
        }
      } catch {}
      setMeta(m);
      configure(m.settings);
      await initAudio(m.settings.mixWithOthers);
    })();
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);

  const saveMeta = useCallback((m: Meta) => {
    setMeta(m);
    configure(m.settings);
    AsyncStorage.setItem(META_KEY, JSON.stringify(m)).catch(() => {});
  }, []);

  // ——— Accès au moteur : clone → mutation → état ———
  const run = useCallback(<T,>(fn: (d: GameState) => T): T => {
    const cur = stateRef.current!;
    const d = clone(cur);
    d.fx = [];
    d.toast = null;
    const r = fn(d);
    stateRef.current = d;
    setS(d);
    return r;
  }, []);

  // ——— Effets secondaires d'un nouvel état : sons, toasts, sauvegarde, fin de vie ———
  useEffect(() => {
    if (!s) return;
    s.fx.forEach((k, i) => setTimeout(() => play(k), i * 120));
    if (s.toast) setToastSeq((n) => n + 1);
    if (s.ending) {
      AsyncStorage.removeItem(SAVE_KEY).catch(() => {});
      if (!merged.current) {
        merged.current = true;
        const m = clone(meta);
        const g = mergeLife(m, s);
        m.lastHeir = { name: s.name, money: heirOptions(s).inherit!.money, trait: s.trait };
        saveMeta(m);
        setGained(g);
        stopAll();
        setScreen('over');
      }
      return;
    }
    AsyncStorage.setItem(SAVE_KEY, JSON.stringify({ ...s, fx: [], toast: null })).catch(() => {});
  }, [s]);

  // ——— Rappel doux après 30 minutes de jeu continu ———
  useEffect(() => {
    if (screen !== 'game') return;
    playStart.current = Date.now();
    const id = setInterval(() => {
      if (Date.now() - playStart.current > REMINDER_MS) setReminder(true);
    }, 30000);
    return () => clearInterval(id);
  }, [screen]);

  const begin = (g: GameState) => {
    stateRef.current = g;
    merged.current = false;
    setS(g);
    setSaved(null);
    setReportVisible(!!g.report);
    setGained(null);
    setScreen('game');
    startMusic();
  };

  const startLife = (o: NewGameOpts) => begin(newGame(o));
  const challenge = dailyChallenge(new Date());

  const fastEligible = (g: GameState) => meta.settings.fastMonths === 'always' || (meta.settings.fastMonths === '50' && ageYears(g) >= 50);

  const nextMonth = () => {
    setReportVisible(false);
    const res = run((d) => {
      d.report = null;
      if (!fastEligible(d)) return null;
      let n = 0;
      let net = 0;
      while (n < 3 && !d.ending) {
        const r = autoDay(d, { stopOnEvents: true });
        if (r === 'interrupt') break;
        const rep = d.report as GameState['report'];
        net += rep?.net ?? 0;
        n++;
        const yearly = !!rep?.birthday;
        d.report = null;
        if (yearly) break;
      }
      return n ? { n, net } : null;
    });
    if (res) setQuiet(res);
  };

  if (!fonts) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const wrap = (child: React.ReactNode) => (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>{child}</SafeAreaView>
    </SafeAreaProvider>
  );

  if (screen === 'heritage') return wrap(<HeritageScreen meta={meta} onChange={saveMeta} onBack={() => setScreen(back)} />);
  if (screen === 'codex') return wrap(<CodexScreen meta={meta} onBack={() => setScreen(back)} />);
  if (screen === 'settings')
    return wrap(
      <SettingsScreen
        settings={meta.settings}
        onChange={(st) => {
          if (st.mixWithOthers !== meta.settings.mixWithOthers) setAudio(st.mixWithOthers);
          saveMeta({ ...meta, settings: st });
        }}
        onBack={() => setScreen(back)}
      />,
    );
  if (screen === 'newlife') return wrap(<NewLife meta={meta} onBack={() => setScreen('title')} onStart={(o: { origin: OriginId; trait: TraitId | null }) => startLife(startOptions(meta, o))} />);

  if (screen === 'over' && s?.ending && gained) {
    const heir = s.ending.netWorth > 0 ? () => startLife({ ...startOptions(meta, { origin: 'standard', trait: null }), ...heirOptions(s) }) : null;
    return wrap(
      <GameOver
        e={s.ending}
        gained={gained}
        next={nextUnlock(meta)}
        souvenirs={meta.souvenirs}
        best={meta.best}
        width={width}
        onHeir={heir}
        onNew={() => setScreen('newlife')}
        onHeritage={() => {
          setBack('over');
          setScreen('heritage');
        }}
      />,
    );
  }

  if (screen !== 'game' || !s) {
    return wrap(
      <TitleScreen
        meta={meta}
        hasSave={!!saved}
        fonts={fonts}
        width={width}
        challengeLabel={challenge.label}
        challengeDone={meta.challenges[challenge.key]}
        onContinue={() => saved && begin(saved)}
        onNew={() => setScreen('newlife')}
        onDaily={() => startLife({ seed: challenge.seed, challenge: challenge.key })}
        onHeritage={() => {
          setBack('title');
          setScreen('heritage');
        }}
        onCodex={() => {
          setBack('title');
          setScreen('codex');
        }}
        onSettings={() => {
          setBack('title');
          setScreen('settings');
        }}
      />,
    );
  }

  const k = Math.max(1, Math.floor(stageBox.w / 120));
  const H = Math.max(120, Math.min(200, Math.floor(stageBox.h / k)));
  const paused = panel || !!quiet || reminder || (!!s.report && reportVisible);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'left', 'right']}>
        <Hud s={s} impact={impact} onMenu={() => setPanel(true)} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-start' }} onLayout={(e) => setStageBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
          {stageBox.w > 0 && (
            <Stage
              s={s}
              run={run}
              k={k}
              H={H}
              speed={meta.settings.speed}
              setSpeed={(v) => saveMeta({ ...meta, settings: { ...meta.settings, speed: v } })}
              paused={paused}
              reduce={reduce}
              tension={meta.settings.tension}
              fonts={fonts}
              showHints={meta.lives === 0 && s.day < 3}
              onDayEnd={() => setReportVisible(true)}
              onPreview={setImpact}
            />
          )}
        </View>
        <Toast text={s.toast} seq={toastSeq} />
        {panel && <LifePanel s={s} act={run} onClose={() => setPanel(false)} />}
        {s.report && reportVisible && (
          <DaySummary
            r={s.report}
            onNext={nextMonth}
            onPause={() => {
              nextMonth();
              stopAll();
              setSaved(stateRef.current);
              setScreen('title');
            }}
          />
        )}
        {quiet && (
          <Modal
            title={`${quiet.n} mois paisible${quiet.n > 1 ? 's' : ''} passe${quiet.n > 1 ? 'nt' : ''}…`}
            text={`La routine suit son cours. Solde cumulé : ${quiet.net >= 0 ? '+' : ''}${Math.round(quiet.net).toLocaleString('fr-FR')} €.`}
            actions={[{ label: 'Reprendre la main', onPress: () => setQuiet(null) }]}
          />
        )}
        {reminder && (
          <Modal
            title={`${s.name}, lui, irait se coucher.`}
            text="Tu joues depuis 30 minutes. Et toi ?"
            actions={[
              {
                label: 'Faire une pause',
                onPress: () => {
                  setReminder(false);
                  stopAll();
                  setSaved(stateRef.current);
                  setScreen('title');
                },
              },
              {
                label: 'Encore un peu',
                kind: 'ghost',
                onPress: () => {
                  playStart.current = Date.now();
                  setReminder(false);
                },
              },
            ]}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
