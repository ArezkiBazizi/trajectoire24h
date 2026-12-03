// Générateur pseudo-aléatoire à graine (mulberry32) : rend les vies rejouables
// (défi du jour) et permet un aperçu des choix sans consommer l'aléa réel.
let state = (Date.now() ^ 0x9e3779b9) >>> 0;

export function seedRng(seed: number) {
  state = seed >>> 0;
}

export function rng(): number {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const getRngState = () => state;
export const setRngState = (s: number) => {
  state = s >>> 0;
};

/** Exécute fn sans perturber la suite aléatoire (aperçus, simulations). */
export function withRngSandbox<T>(fn: () => T): T {
  const saved = state;
  try {
    return fn();
  } finally {
    state = saved;
  }
}
