// Moteur audio de 24H, en trois couches :
//  1. ambiance par lieu (boucles, fondu enchaîné par paliers de volume)
//  2. musique en stems synchronisés (ré dorien) pilotée par l'heure, le stress et l'énergie
//  3. effets d'interface (un lecteur par son, réutilisé ; pièces en rotation avec ±5 % de hauteur)
// + ducking pendant les décisions et haptique réservée aux moments clés.
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import type { Sfx } from './engine/state';

const SFX_SRC: Record<Sfx, number> = {
  tap: require('../assets/sounds/tap.wav'),
  tick: require('../assets/sounds/tick.wav'),
  cash: require('../assets/sounds/cash.wav'),
  heartbeat: require('../assets/sounds/heartbeat.wav'),
  engine: require('../assets/sounds/engine.wav'),
  sleep: require('../assets/sounds/sleep.wav'),
  swoosh: require('../assets/sounds/swoosh.wav'),
  error: require('../assets/sounds/error.wav'),
  success: require('../assets/sounds/success.wav'),
  alarm: require('../assets/audio/sfx_alarm.wav'),
  pop: require('../assets/audio/sfx_pop.wav'),
  select: require('../assets/audio/sfx_select.wav'),
  door: require('../assets/audio/sfx_door.wav'),
  coin: require('../assets/audio/sfx_coin.wav'),
  loss: require('../assets/audio/sfx_loss.wav'),
  promo: require('../assets/audio/sfx_promo.wav'),
  jingle: require('../assets/audio/sfx_jingle.wav'),
};

const SFX_VOL: Partial<Record<Sfx, number>> = { tap: 0.35, tick: 0.3, pop: 0.45, select: 0.5, coin: 0.55, door: 0.5, engine: 0.45, alarm: 0.5, heartbeat: 0.7 };

const AMB_SRC: Record<string, number> = {
  chambre_matin: require('../assets/audio/amb_chambre_matin.wav'),
  chambre_nuit: require('../assets/audio/amb_chambre_nuit.wav'),
  sdb: require('../assets/audio/amb_sdb.wav'),
  cuisine: require('../assets/audio/amb_cuisine.wav'),
  salon: require('../assets/audio/amb_salon.wav'),
  metro: require('../assets/audio/amb_metro.wav'),
  route: require('../assets/audio/amb_route.wav'),
  rue: require('../assets/audio/amb_rue.wav'),
  bureau: require('../assets/audio/amb_bureau.wav'),
  ecole: require('../assets/audio/amb_ecole.wav'),
  gym: require('../assets/audio/amb_gym.wav'),
  parc: require('../assets/audio/amb_parc.wav'),
  lounge: require('../assets/audio/amb_lounge.wav'),
};

const STEMS = {
  pad: require('../assets/audio/mus_pad.wav'),
  padMuffled: require('../assets/audio/mus_pad_muffled.wav'),
  rhythm: require('../assets/audio/mus_rhythm.wav'),
  melody: require('../assets/audio/mus_melody.wav'),
  pulse: require('../assets/audio/mus_pulse.wav'),
  heart: require('../assets/audio/mus_heart.wav'),
};
type Stem = keyof typeof STEMS;

interface Channel {
  p: AudioPlayer;
  cur: number;
  target: number;
  rate: number; // variation de volume par tick
}

const opts = { keepAudioSessionActive: true };
const sfx: Partial<Record<Sfx, AudioPlayer>> = {};
const coins: AudioPlayer[] = [];
let coinIdx = 0;
const amb: Record<string, Channel> = {};
const stems: Partial<Record<Stem, Channel>> = {};
let currentAmb: string | null = null;
let ready = false;
let musicOn = true;
let soundOn = true;
let hapticsOn = true;
let duck = 1;
let duckTarget = 1;
let musicTargets: Record<Stem, number> = { pad: 0, padMuffled: 0, rhythm: 0, melody: 0, pulse: 0, heart: 0 };
let timer: ReturnType<typeof setInterval> | null = null;

const MUSIC_GAIN = 0.32;
const AMB_GAIN = 0.55;
const TICK = 50;

function safe(fn: () => void) {
  try {
    fn();
  } catch {}
}

export async function initAudio(mixWithOthers = true) {
  if (ready) return;
  await setAudio(mixWithOthers);
  (Object.keys(SFX_SRC) as Sfx[]).forEach((k) =>
    safe(() => {
      const p = createAudioPlayer(SFX_SRC[k], opts);
      p.volume = SFX_VOL[k] ?? 0.6;
      sfx[k] = p;
    }),
  );
  for (let i = 0; i < 3; i++)
    safe(() => {
      const p = createAudioPlayer(SFX_SRC.coin, opts);
      p.volume = 0.5;
      coins.push(p);
    });
  Object.keys(AMB_SRC).forEach((k) =>
    safe(() => {
      const p = createAudioPlayer(AMB_SRC[k], opts);
      p.loop = true;
      p.volume = 0;
      amb[k] = { p, cur: 0, target: 0, rate: 0.05 };
    }),
  );
  (Object.keys(STEMS) as Stem[]).forEach((k) =>
    safe(() => {
      const p = createAudioPlayer(STEMS[k], opts);
      p.loop = true;
      p.volume = 0;
      stems[k] = { p, cur: 0, target: 0, rate: 0.02 };
    }),
  );
  ready = true;
  timer = setInterval(tick, TICK);
}

export async function setAudio(mixWithOthers: boolean) {
  safe(() => {
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: mixWithOthers ? 'mixWithOthers' : 'doNotMix' });
  });
}

export function configure(o: { sound: boolean; music: boolean; haptics: boolean }) {
  soundOn = o.sound;
  musicOn = o.music;
  hapticsOn = o.haptics;
}

/** Démarre les stems ensemble (synchronisés) au début de la partie. */
export function startMusic() {
  if (!ready) return;
  (Object.keys(stems) as Stem[]).forEach((k) =>
    safe(() => {
      const c = stems[k]!;
      c.p.seekTo(0);
      c.p.play();
    }),
  );
}

export function stopAll() {
  Object.values(amb).forEach((c) => safe(() => ((c.target = 0), c.p.pause(), (c.cur = 0), (c.p.volume = 0))));
  (Object.values(stems) as Channel[]).forEach((c) => safe(() => ((c.target = 0), c.p.pause(), (c.cur = 0), (c.p.volume = 0))));
  currentAmb = null;
}

function tick() {
  const step = (c: Channel, gain: number) => {
    const t = c.target * gain;
    if (Math.abs(c.cur - t) < 0.004) {
      if (c.cur !== t) {
        c.cur = t;
        safe(() => (c.p.volume = t));
      }
      return;
    }
    c.cur += Math.sign(t - c.cur) * Math.min(Math.abs(t - c.cur), c.rate);
    safe(() => (c.p.volume = c.cur));
  };
  duck += (duckTarget - duck) * (duckTarget < duck ? 0.25 : 0.125); // ~200 ms vers le bas, ~400 ms vers le haut
  Object.entries(amb).forEach(([k, c]) => {
    step(c, soundOn ? AMB_GAIN * (0.8 + 0.2 * duck) : 0);
    if (k !== currentAmb && c.cur === 0 && c.target === 0) safe(() => c.p.playing && c.p.pause());
  });
  (Object.keys(stems) as Stem[]).forEach((k) => {
    const c = stems[k]!;
    c.target = musicTargets[k];
    step(c, musicOn && soundOn ? MUSIC_GAIN * (0.6 + 0.4 * duck) : 0);
  });
}

/** Fondu enchaîné vers l'ambiance d'un lieu (600–1 200 ms). */
export function setAmbience(loc: string, hour: number) {
  if (!ready) return;
  const key = loc === 'chambre' ? (hour >= 21 || hour < 6 ? 'chambre_nuit' : 'chambre_matin') : AMB_SRC[loc] ? loc : 'salon';
  if (key === currentAmb) return;
  if (currentAmb && amb[currentAmb]) amb[currentAmb].target = 0;
  const c = amb[key];
  if (!c) return;
  currentAmb = key;
  c.target = 1;
  safe(() => {
    if (!c.p.playing) c.p.play();
  });
}

/** Couches musicales : matin = nappe ; journée = nappe + rythme ; soir = nappe + mélodie ;
 *  stress > 60 → pulsation ; stress > 80 → cœur et mélodie qui s'efface ; énergie basse → nappe étouffée. */
export function setMusicState(o: { hour: number; stress: number; energy: number; fast: boolean }) {
  const morning = o.hour >= 6 && o.hour < 10;
  const day = o.hour >= 10 && o.hour < 18;
  const tired = o.energy < 25;
  musicTargets = {
    pad: tired ? 0 : 0.9,
    padMuffled: tired ? 0.9 : 0,
    rhythm: day || o.fast ? 0.7 : 0,
    melody: !morning && !day && o.stress <= 80 ? 0.6 : o.stress > 80 ? 0 : day ? 0.25 : 0,
    pulse: o.stress > 60 ? Math.min(0.8, (o.stress - 60) / 25) : 0,
    heart: o.stress > 80 || o.energy < 15 ? 0.9 : 0,
  };
}

export function setDuck(on: boolean) {
  duckTarget = on ? 0 : 1;
}

const HAPTIC: Partial<Record<Sfx | 'warning' | 'heavy' | 'light' | 'selection', () => void>> = {
  select: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  promo: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  cash: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  heavy: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
  light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  selection: () => Haptics.selectionAsync(),
};

export function haptic(k: keyof typeof HAPTIC) {
  if (!hapticsOn) return;
  safe(() => HAPTIC[k]?.());
}

export function play(k: Sfx, withHaptic = true) {
  if (withHaptic) haptic(k as keyof typeof HAPTIC);
  if (!ready || !soundOn) return;
  if (k === 'coin') {
    const p = coins[coinIdx++ % coins.length];
    if (!p) return;
    safe(() => {
      p.setPlaybackRate(0.95 + Math.random() * 0.1); // ±5 % pour éviter la lassitude
      p.seekTo(0);
      p.play();
    });
    return;
  }
  const p = sfx[k];
  if (!p) return;
  safe(() => {
    p.seekTo(0);
    p.play();
  });
}

export function disposeAudio() {
  if (timer) clearInterval(timer);
}
