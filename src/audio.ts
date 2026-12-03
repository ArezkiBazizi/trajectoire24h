import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import type { Sfx } from './engine/state';

const SOURCES: Record<Sfx, number> = {
  tap: require('../assets/sounds/tap.wav'),
  tick: require('../assets/sounds/tick.wav'),
  cash: require('../assets/sounds/cash.wav'),
  heartbeat: require('../assets/sounds/heartbeat.wav'),
  engine: require('../assets/sounds/engine.wav'),
  sleep: require('../assets/sounds/sleep.wav'),
  swoosh: require('../assets/sounds/swoosh.wav'),
  error: require('../assets/sounds/error.wav'),
  success: require('../assets/sounds/success.wav'),
};

const VOLUME: Record<Sfx, number> = {
  tap: 0.5,
  tick: 0.35,
  cash: 0.7,
  heartbeat: 0.8,
  engine: 0.6,
  sleep: 0.5,
  swoosh: 0.6,
  error: 0.5,
  success: 0.6,
};

const players: Partial<Record<Sfx, AudioPlayer>> = {};
let muted = false;
let ready = false;

export async function initAudio() {
  try {
    await setAudioModeAsync({ playsInSilentMode: false });
  } catch {}
  (Object.keys(SOURCES) as Sfx[]).forEach((k) => {
    try {
      const p = createAudioPlayer(SOURCES[k]);
      p.volume = VOLUME[k];
      players[k] = p;
    } catch {}
  });
  ready = true;
}

export function setMuted(m: boolean) {
  muted = m;
}

export function isMuted() {
  return muted;
}

const HAPTIC: Partial<Record<Sfx, () => void>> = {
  tap: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  cash: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  heartbeat: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
  swoosh: () => Haptics.selectionAsync(),
};

export function play(k: Sfx, haptic = true) {
  try {
    if (haptic) HAPTIC[k]?.();
  } catch {}
  if (muted || !ready) return;
  const p = players[k];
  if (!p) return;
  try {
    p.seekTo(0);
    p.play();
  } catch {}
}
