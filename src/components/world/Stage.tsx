import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, View } from 'react-native';
import { DAY_START_HOUR } from '../../engine/constants';
import { advance, breakHabit, choose, previewImpact } from '../../engine/flow';
import { GameState, Impact, Step, hoursUsed } from '../../engine/state';
import { haptic, play, setAmbience, setDuck, setMusicState } from '../../audio';
import { C, F } from '../../theme';
import { Bubbles } from './Bubbles';
import { Hero, HeroLook, Pose } from './Hero';
import { ClockDecor, Confetti, Floater, Floaters } from './Juice';
import { LocId, MovingLayer, SPOTS, Scene, Vehicle, W, feetY } from './scenes';

export interface StageProps {
  s: GameState;
  run: <T>(fn: (d: GameState) => T) => T;
  k: number;
  H: number;
  speed: 1 | 2;
  setSpeed: (v: 1 | 2) => void;
  paused: boolean;
  reduce: boolean;
  tension: boolean;
  fonts: boolean;
  showHints: boolean;
  onDayEnd: () => void;
  onPreview: (i: Impact | null) => void;
}

const SHIRTS = ['#8b5cf6', '#38bdf8', '#22c55e', '#f59e0b', '#ec4899', '#f1ecf7'];
const PARTNER_LOOK: Record<string, HeroLook> = {
  carrieriste: { shirt: '#374151', hair: '#1b1b1b', longHair: true, pants: '#111827' },
  sportive: { shirt: '#22c55e', hair: '#a0522d', longHair: true, pants: '#1e3a8a' },
  fetarde: { shirt: '#ec4899', hair: '#f5d06f', longHair: true, pants: '#312e81' },
};
const FRIENDS: HeroLook[] = [
  { shirt: '#f97316', hair: '#111' },
  { shirt: '#60a5fa', hair: '#7c4a2d', longHair: true },
];

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const anim = (a: Animated.CompositeAnimation) => new Promise<void>((r) => a.start(() => r()));

function snapJ(s: GameState) {
  return {
    money: s.money + s.extraCost.reduce((a, l) => a + l.amount, 0) - s.foodCost,
    energy: s.energy,
    stress: s.stress,
    physique: s.physique,
    day: s.day,
  };
}

export function Stage(p: StageProps) {
  const { s, run, k, H } = p;
  const stageW = W * k;
  const stageH = H * k;
  const [scene, setScene] = useState<LocId>((s.flow?.loc as LocId) ?? 'chambre');
  const resumed = !!s.flow && s.flow.loc !== 'chambre';
  const [pose, setPose] = useState<Pose>(resumed ? 'idle' : 'sleep');
  const [facing, setFacing] = useState<1 | -1>(1);
  const [label, setLabel] = useState('');
  const [clock, setClock] = useState(DAY_START_HOUR + hoursUsed(s));
  const [showDecision, setShowDecision] = useState(false);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [burst, setBurst] = useState(0);
  const [tick, setTick] = useState(0);
  const startX = resumed ? (SPOTS[s.flow!.loc as LocId]?.acts.idle.x ?? 60) : SPOTS.chambre.acts.sleep.x;
  const heroX = useRef(new Animated.Value(startX)).current;
  const heroXv = useRef(startX);
  const [dy, setDy] = useState(0);
  const [topOverride, setTopOverride] = useState<number | null>(resumed ? null : SPOTS.chambre.acts.sleep.top?.(H) ?? null);
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(0)).current;
  const shake = useRef(new Animated.Value(0)).current;
  const scroll = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);
  const alive = useRef(true);
  const holding = useRef(false);
  const skip = useRef(false);
  const lastTap = useRef(0);
  const sceneRef = useRef(scene);
  const floaterId = useRef(0);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const spd = () => (holding.current ? 3 : p.speed);

  // ——— Ambiance & musique ———
  useEffect(() => {
    setAmbience(scene, clock % 24);
  }, [scene, Math.floor(clock % 24) >= 21 || Math.floor(clock % 24) < 6]);
  useEffect(() => {
    setMusicState({ hour: clock % 24, stress: s.stress, energy: s.energy, fast: p.speed > 1 });
  }, [Math.floor(clock), s.stress, s.energy, p.speed]);

  // ——— Défilement métro / route ———
  useEffect(() => {
    if (scene !== 'metro' && scene !== 'route') return;
    scroll.setValue(0);
    const loop = Animated.loop(Animated.timing(scroll, { toValue: 1, duration: scene === 'metro' ? 1400 : 3200, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [scene, scroll]);

  // ——— Juice ———
  const juice = useCallback(
    (before: ReturnType<typeof snapJ>, after: GameState) => {
      const a = snapJ(after);
      if (a.day !== before.day) return; // le bilan du mois s'en charge
      const items: { t: string; c: string }[] = [];
      const dm = Math.round(a.money - before.money);
      if (Math.abs(dm) >= 5) items.push({ t: `${dm > 0 ? '+' : '−'}${Math.abs(dm)} €`, c: dm > 0 ? C.green : C.red });
      const de = Math.round(a.energy - before.energy);
      if (Math.abs(de) >= 2) items.push({ t: `${de > 0 ? '+' : '−'}${Math.abs(de)} ⚡`, c: de > 0 ? '#ffcf6e' : C.amber });
      const ds = Math.round(a.stress - before.stress);
      if (Math.abs(ds) >= 3) items.push({ t: `${ds > 0 ? '+' : '−'}${Math.abs(ds)} stress`, c: ds > 0 ? '#c4b5fd' : C.green });
      const dp = a.physique - before.physique;
      if (Math.abs(dp) >= 1) items.push({ t: `${dp > 0 ? '+' : '−'}${Math.abs(dp).toFixed(0)} forme`, c: dp > 0 ? C.green : C.red });
      const hx = (heroXv.current + 6) * k;
      const hy = (feetY(H) - 26) * k;
      const fl = items.slice(0, 3).map((it, i) => ({ id: ++floaterId.current, text: it.t, color: it.c, x: hx, y: hy - i * 16 }));
      if (fl.length) setFloaters((f) => [...f, ...fl]);
      const fx = after.fx;
      if (before.stress < 80 && a.stress >= 80) haptic('warning');
      if (fx.includes('error') || fx.includes('loss')) haptic('heavy');
      if ((fx.includes('error') || fx.includes('loss')) && !p.reduce) {
        shake.setValue(0);
        Animated.sequence([0, 1, 2, 3].map((i) => Animated.timing(shake, { toValue: i % 2 ? -2 : 2, duration: 16, useNativeDriver: true }))).start(() => shake.setValue(0));
      }
      if ((fx.includes('success') || fx.includes('promo')) && !p.reduce) setBurst((b) => b + 1);
    },
    [H, k, p.reduce, shake],
  );


  // ——— Lecture d'une étape ———
  const placeHero = (x: number) => {
    heroX.setValue(x);
    heroXv.current = x;
  };

  const playStep = useCallback(
    async (st: Step, hourFrom: number, hourTo: number) => {
      const loc = (SPOTS[st.loc as LocId] ? st.loc : 'salon') as LocId;
      const spots = SPOTS[loc];
      setLabel(st.label);
      const sp0 = spd();
      // transition de lieu
      if (loc !== sceneRef.current) {
        if (skip.current || p.reduce) {
          sceneRef.current = loc;
          setScene(loc);
          placeHero(spots.enter);
        } else {
          await anim(Animated.timing(fade, { toValue: 1, duration: 150 / sp0, useNativeDriver: true }));
          if (!alive.current) return;
          sceneRef.current = loc;
          setScene(loc);
          placeHero(spots.enter);
          setDy(0);
          setTopOverride(null);
          setPose('idle');
          if (st.transition === 'slide') slide.setValue(24);
          await anim(Animated.parallel([Animated.timing(fade, { toValue: 0, duration: 220 / sp0, useNativeDriver: true }), Animated.timing(slide, { toValue: 0, duration: 260 / sp0, useNativeDriver: true })]));
        }
      }
      const spot = spots.acts[st.anim] ?? spots.acts.idle;
      // réveil : allongé, sonnerie, puis on se lève
      if (st.anim === 'wake') {
        setPose('sleep');
        placeHero(SPOTS.chambre.acts.sleep.x);
        setTopOverride(SPOTS.chambre.acts.sleep.top!(H));
        await wait(skip.current ? 0 : 700 / spd());
        setTopOverride(null);
        placeHero(26);
      }
      // trajet à pied jusqu'à l'endroit de l'action
      const lying = spot.pose === 'sleep' || spot.pose === 'collapse';
      if (st.anim === 'sleep' && loc === 'chambre' && !skip.current) {
        setDy(0);
        setTopOverride(null);
        setPose('walk');
        setFacing(-1);
        await anim(Animated.timing(heroX, { toValue: 20, duration: (Math.abs(heroXv.current - 20) * 22) / spd(), easing: Easing.linear, useNativeDriver: true }));
        heroXv.current = 20;
      }
      const dx = spot.x - heroXv.current;
      if (Math.abs(dx) > 3 && !lying && loc !== 'metro' && loc !== 'route' && !skip.current) {
        setDy(0);
        setTopOverride(null);
        setFacing(dx > 0 ? 1 : -1);
        setPose(loc === 'parc' ? 'run' : 'walk');
        await anim(Animated.timing(heroX, { toValue: spot.x, duration: (Math.abs(dx) * 22) / spd(), easing: Easing.linear, useNativeDriver: true }));
        if (!alive.current) return;
      }
      placeHero(spot.x);
      setDy(spot.dy ?? 0);
      setTopOverride(spot.top ? spot.top(H) : null);
      setFacing(spot.facing ?? 1);
      setPose(spot.pose);
      // durée de l'action, horloge qui tourne
      const total = st.end ? 1600 : st.hours <= 0 ? 500 : Math.min(4500, Math.max(1200, 900 + st.hours * 900));
      const parts = st.montage && st.montage.length ? st.montage : null;
      const steps = 10;
      const each = total / steps;
      for (let i = 1; i <= steps; i++) {
        if (skip.current || !alive.current) break;
        if (parts) {
          const idx = Math.floor(((i - 1) / steps) * parts.length);
          const a = idx === 0 ? 'type' : idx === 1 ? 'plan' : 'drink';
          const sp2 = spots.acts[a] ?? spot;
          if (i === 1 || Math.floor(((i - 2) / steps) * parts.length) !== idx) {
            placeHero(sp2.x);
            setPose(sp2.pose);
            setLabel(parts[idx]);
          }
        }
        if (loc === 'parc' && spot.pose === 'run') {
          const nx = 10 + ((i * 11) % 90);
          setFacing(1);
          Animated.timing(heroX, { toValue: nx, duration: each / spd(), easing: Easing.linear, useNativeDriver: true }).start();
          heroXv.current = nx;
        }
        setClock(hourFrom + ((hourTo - hourFrom) * i) / steps);
        await wait(each / spd());
      }
      setClock(hourTo);
    },
    [fade, slide, heroX, p.reduce],
  );

  // ——— Boucle principale : advance → animer → recommencer ———
  useEffect(() => {
    if (busy.current || p.paused || s.ending || s.report) return;
    if (s.flow?.decision) {
      setDuck(true);
      const dloc = s.flow.decision.loc as LocId;
      const dtitle = s.flow.decision.title;
      let cancelled = false;
      (async () => {
        // la décision se prend là où elle a lieu (le petit-déj dans la cuisine…)
        if (SPOTS[dloc] && dloc !== sceneRef.current) {
          busy.current = true;
          await playStep({ loc: dloc, anim: 'idle', label: dtitle, hours: 0, transition: 'slide' }, clock, clock);
          busy.current = false;
        }
        if (!cancelled) await wait(p.reduce ? 0 : 80); // arrêt sur image
        if (!cancelled && alive.current) setShowDecision(true);
      })();
      return () => {
        cancelled = true;
      };
    }
    setShowDecision(false);
    setDuck(false);
    busy.current = true;
    (async () => {
      let guard = 0;
      do {
        let fromH = DAY_START_HOUR;
        let toH = fromH;
        const st = run((d) => {
          fromH = DAY_START_HOUR + hoursUsed(d);
          const before = snapJ(d);
          const r = advance(d);
          toH = r?.end ? DAY_START_HOUR + 24 : DAY_START_HOUR + hoursUsed(d);
          juice(before, d);
          return r;
        });
        if (!st) break;
        await playStep(st, Math.min(fromH, toH), toH);
        if (!alive.current) return;
        if (st.end) {
          skip.current = false;
          busy.current = false;
          p.onDayEnd();
          return;
        }
        if (!skip.current) break;
      } while (guard++ < 60);
      skip.current = false;
      busy.current = false;
      if (alive.current) setTick((t) => t + 1);
    })();
  }, [s.flow?.decision?.id, s.report, p.paused, tick, s.ending, s.day]);

  // nouveau jour : le héros est au lit
  useEffect(() => {
    if (!s.flow && !s.report) {
      sceneRef.current = 'chambre';
      setScene('chambre');
      setPose('sleep');
      placeHero(SPOTS.chambre.acts.sleep.x);
      setDy(0);
      setTopOverride(SPOTS.chambre.acts.sleep.top!(H));
      setClock(DAY_START_HOUR);
    }
  }, [s.day]);

  const onChoose = useCallback(
    (id: string) => {
      p.onPreview(null);
      setShowDecision(false);
      run((d) => {
        const b = snapJ(d);
        choose(d, id);
        juice(b, d);
      });
    },
    [run, juice, p.onPreview],
  );

  const onBreakHabit = useCallback(() => run((d) => breakHabit(d)), [run]);
  const onTick = useCallback(() => play('heartbeat', false), []);

  const onPreview = useCallback(
    (id: string | null) => {
      if (!id) return p.onPreview(null);
      play('select', false);
      p.onPreview(previewImpact(s, id));
    },
    [s, p],
  );

  // ——— Gestes : appui long = ×3, double tap = passer au prochain choix ———
  const onStagePress = () => {
    const now = Date.now();
    if (now - lastTap.current < 320 && !s.flow?.decision) {
      skip.current = true;
      play('swoosh', false);
    }
    lastTap.current = now;
  };

  const ctx = { H, hour: clock % 24, housing: s.housing, vehicle: s.vehicle, dog: !!s.flags.dog, fonts: p.fonts };
  const look: HeroLook = { shirt: SHIRTS[Math.min(5, s.careerLevel)] };
  const heroTop = (topOverride ?? feetY(H) - 22 + dy) * k;
  const companions: HeroLook[] =
    (label.includes('à deux') || label.startsWith('Rendez-vous')) && (s.partner || s.candidate)
      ? [PARTNER_LOOK[(s.partner ?? s.candidate)!.arch]]
      : /amis|club|Afterwork|Pot de départ/.test(label)
        ? FRIENDS
        : [];
  const inCar = scene === 'route' && s.vehicle === 'voiture' && s.vehicleBroken <= 0;
  const onVehicle = scene === 'route' && !inCar && s.vehicle !== 'metro';
  const decision = s.flow?.decision ?? null;

  return (
    <View style={{ width: stageW, height: stageH, overflow: 'hidden', backgroundColor: '#120f18' }}>
      <Pressable
        onPress={onStagePress}
        onLongPress={() => {
          holding.current = true;
        }}
        delayLongPress={250}
        onPressOut={() => {
          holding.current = false;
        }}
        style={{ flex: 1 }}
      >
        <Animated.View style={{ flex: 1, transform: [{ translateX: Animated.add(shake, slide) }] }}>
          <Scene loc={scene} ctx={ctx} />
          {(scene === 'metro' || scene === 'route') && (
            <Animated.View
              pointerEvents="none"
              style={{ position: 'absolute', left: 0, top: 0, width: stageW * 2, height: stageH, transform: [{ translateX: scroll.interpolate({ inputRange: [0, 1], outputRange: [0, -stageW] }) }] }}
            >
              <MovingLayer loc={scene} H={H} vehicle={s.vehicle} hour={clock % 24} />
            </Animated.View>
          )}
          {companions.map((c, i) => (
            <View key={i} pointerEvents="none" style={{ position: 'absolute', left: (Math.min(104, heroXv.current + 14 + i * 13)) * k, top: (feetY(H) - 22) * k }}>
              <Hero pose={pose === 'dance' ? 'dance' : pose === 'run' ? 'run' : 'idle'} look={c} scale={k} facing={-1} tired={false} twitch={false} speed={spd()} />
            </View>
          ))}
          {onVehicle && (
            <View pointerEvents="none" style={{ position: 'absolute', left: (heroXv.current - 10) * k, top: (feetY(H) - 11) * k, width: 36 * k, height: 24 * k }}>
              <Vehicle kind={s.vehicle} />
            </View>
          )}
          {inCar ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: 30 * k, top: (feetY(H) - 10) * k, width: 36 * k, height: 24 * k }}>
              <Vehicle kind="voiture" />
            </View>
          ) : (
            <Animated.View pointerEvents="none" style={{ position: 'absolute', top: heroTop, transform: [{ translateX: Animated.multiply(heroX, k) }] }}>
              <Hero pose={pose} look={look} scale={k} facing={facing} tired={s.energy < 25} twitch={s.stress > 70} speed={spd()} blanket={pose === 'sleep' && scene === 'chambre' ? '#5b6fb5' : null} />
            </Animated.View>
          )}
          <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: '#07060c', opacity: fade }} />
        </Animated.View>
      </Pressable>

      {/* L'horloge fait partie du décor, en bas à gauche */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 8, bottom: 8 }}>
        <ClockDecor blocks={s.blocks} hour={clock % 24} size={Math.round(Math.min(64, stageW * 0.17))} />
      </View>

      {/* Libellé de l'action + vitesse */}
      <View pointerEvents="box-none" style={{ position: 'absolute', right: 8, bottom: 10, alignItems: 'flex-end', gap: 6 }}>
        {!!label && !decision && (
          <View style={{ backgroundColor: 'rgba(27,22,34,0.85)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4 }}>
            <Text style={{ fontFamily: F.ui, fontSize: 11, color: C.text }}>{label}</Text>
          </View>
        )}
        <Pressable
          onPress={() => p.setSpeed(p.speed === 1 ? 2 : 1)}
          hitSlop={8}
          style={{ backgroundColor: '#1b1622', borderWidth: 1, borderColor: p.speed === 2 ? C.amber : '#4a3d58', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 5 }}
        >
          <Text style={{ fontFamily: F.pixel, fontSize: 8, color: p.speed === 2 ? C.amber : C.text }}>{'>>'} x{p.speed}</Text>
        </Pressable>
      </View>
      {p.showHints && !decision && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 8, left: 0, right: 0, alignItems: 'center' }}>
          <Text style={{ fontFamily: F.ui, fontSize: 10, color: '#d9d2e6', backgroundColor: 'rgba(14,12,19,0.7)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 4 }}>
            Maintiens pour accélérer · double-tape pour passer au prochain choix
          </Text>
        </View>
      )}

      <Floaters items={floaters} reduce={p.reduce} onDone={(id) => setFloaters((f) => f.filter((x) => x.id !== id))} />
      <Confetti burst={burst} w={stageW} h={stageH} />

      {decision && showDecision && (
        <Bubbles
          d={decision}
          stageW={stageW}
          stageH={stageH}
          heroX={(heroXv.current + 6) * k}
          heroTop={heroTop}
          tension={p.tension}
          reduce={p.reduce}
          onChoose={onChoose}
          onPreview={onPreview}
          onBreakHabit={onBreakHabit}
          onTick={onTick}
        />
      )}
    </View>
  );
}
