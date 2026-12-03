import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, ScrollViewInstance, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFonts, PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import { SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';

import { GameState, clockHour, clone, dayLabel, hoursLeft, newGame } from './src/engine/state';
import { runAction } from './src/engine/actions';
import { endDay } from './src/engine/day';
import { resolveEvent } from './src/engine/events';
import { initAudio, isMuted, play, setMuted } from './src/audio';
import { C } from './src/theme';
import { PixelScene, SceneId } from './src/components/PixelScene';
import { Wheel } from './src/components/Wheel';
import { Hud } from './src/components/Hud';
import { ActionDeck } from './src/components/ActionDeck';
import { EventCard } from './src/components/EventCard';
import { LifePanel } from './src/components/LifePanel';
import { DaySummary, GameOver, TitleScreen, Toast } from './src/components/Screens';

const SAVE_KEY = 'trajectoire.save.v1';
const BEST_KEY = 'trajectoire.best.v1';
const MUTE_KEY = 'trajectoire.mute.v1';
const SHIRTS = ['#8b5cf6', '#38bdf8', '#22c55e', '#f59e0b', '#ec4899', '#f1ecf7'];

function sceneFor(s: GameState): SceneId {
  const last = s.blocks[s.blocks.length - 1];
  if (!last) return 'home';
  switch (last.cat) {
    case 'work':
      return s.entrepreneur ? 'home' : 'office';
    case 'commute':
      return s.vehicle === 'metro' ? 'office' : 'garage';
    case 'body':
      return 'gym';
    case 'social':
    case 'love':
      return 'lounge';
    default:
      return 'home';
  }
}

export default function App() {
  const [fontsLoaded] = useFonts({ PressStart2P_400Regular, SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceGrotesk_700Bold });
  const [screen, setScreen] = useState<'title' | 'game'>('title');
  const [s, setS] = useState<GameState | null>(null);
  const [saved, setSaved] = useState<GameState | null>(null);
  const [best, setBest] = useState(0);
  const [panel, setPanel] = useState(false);
  const [muted, setMutedState] = useState(false);
  const [toastSeq, setToastSeq] = useState(0);
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);

  // ——— chargement ———
  useEffect(() => {
    initAudio();
    (async () => {
      try {
        const [raw, b, m] = await Promise.all([AsyncStorage.getItem(SAVE_KEY), AsyncStorage.getItem(BEST_KEY), AsyncStorage.getItem(MUTE_KEY)]);
        if (raw) {
          const g = JSON.parse(raw) as GameState;
          if (g.v === 1 && !g.ending) setSaved(g);
        }
        if (b) setBest(Number(b) || 0);
        if (m === '1') {
          setMuted(true);
          setMutedState(true);
        }
      } catch {}
    })();
  }, []);

  // ——— sauvegarde + sons ———
  useEffect(() => {
    if (!s) return;
    s.fx.forEach((k, i) => setTimeout(() => play(k), i * 140));
    if (s.toast) setToastSeq((n) => n + 1);
    if (s.ending) {
      AsyncStorage.removeItem(SAVE_KEY).catch(() => {});
      if (s.ending.heritage > best) {
        setBest(s.ending.heritage);
        AsyncStorage.setItem(BEST_KEY, String(s.ending.heritage)).catch(() => {});
      }
    } else {
      const toSave = { ...s, fx: [], toast: null };
      AsyncStorage.setItem(SAVE_KEY, JSON.stringify(toSave)).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s]);

  const act = useCallback((fn: (d: GameState) => void) => {
    setS((prev) => {
      if (!prev) return prev;
      const d = clone(prev);
      d.fx = [];
      d.toast = null;
      fn(d);
      return d;
    });
  }, []);

  // ——— ambiance : tic-tac & battements ———
  const overlay = !!s && (!!s.report || !!s.pendingEvent || panel || !!s.ending);
  const left = s ? hoursLeft(s) : 24;
  const ticking = !!s && !overlay && left > 0 && left < 2;
  const heart = !!s && !s.ending && (s.stress > 75 || s.energy < 18);
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => play('tick', false), 1000);
    return () => clearInterval(id);
  }, [ticking]);
  useEffect(() => {
    if (!heart) return;
    const id = setInterval(() => play('heartbeat', false), 1500);
    return () => clearInterval(id);
  }, [heart]);

  const startNew = () => {
    const g = newGame();
    setS(g);
    setSaved(null);
    setScreen('game');
  };

  const toggleMute = () => {
    const m = !isMuted();
    setMuted(m);
    setMutedState(m);
    AsyncStorage.setItem(MUTE_KEY, m ? '1' : '0').catch(() => {});
  };

  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  if (screen === 'title' || !s) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <TitleScreen
            hasSave={!!saved}
            best={best}
            fontsLoaded={fontsLoaded}
            onContinue={() => {
              if (saved) {
                setS(saved);
                setScreen('game');
              }
            }}
            onNew={startNew}
          />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  if (s.ending) {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <GameOver e={s.ending} best={best} onRestart={startNew} fontsLoaded={fontsLoaded} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  const wheelSize = Math.min(width - 72, 280);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top', 'left', 'right']}>
        <Hud s={s} onMenu={() => setPanel(true)} muted={muted} onMute={toggleMute} />
        <ScrollView ref={scrollRef} contentContainerStyle={{ paddingBottom: 40 }}>
          <PixelScene scene={sceneFor(s)} hour={clockHour(s)} vehicle={s.vehicleBroken > 0 ? 'metro' : s.vehicle} shirt={SHIRTS[s.careerLevel]} fontsLoaded={fontsLoaded} />
          <View style={{ alignItems: 'center', paddingVertical: 18 }}>
            <Wheel blocks={s.blocks} size={wheelSize} hoursLeft={left} dayLabel={dayLabel(s)} />
          </View>
          <ActionDeck s={s} onAction={(id) => act((d) => runAction(d, id))} onSleep={() => act((d) => endDay(d))} />
        </ScrollView>
        <Toast text={s.toast} seq={toastSeq} />
        {panel && <LifePanel s={s} act={act} onClose={() => setPanel(false)} />}
        {s.report && (
          <DaySummary
            r={s.report}
            onNext={() => {
              act((d) => {
                d.report = null;
              });
              scrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
          />
        )}
        {!s.report && s.pendingEvent && <EventCard s={s} onChoose={(side) => act((d) => resolveEvent(d, side))} />}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
