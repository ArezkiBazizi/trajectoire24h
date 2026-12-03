// Fin de vie : cause, nécrologie, choix décisif, courbe — un échec qui donne envie de recommencer.
import { PARTNERS } from './constants';
import { Ending, GameState, ageYears, careerTitle, fmtMoney, netWorth } from './state';

const CAUSES: Record<string, string> = {
  malbouffe: 'Crise cardiaque — des années de fast-food',
  sommeil: 'Épuisement chronique — trop de nuits courtes',
  stress: 'AVC — un stress jamais redescendu',
  accident: 'Séquelles d’un accident de la route',
  fete: 'Le cœur a lâché après une nuit de trop',
  burnout: 'Un corps usé par les burn-outs',
  age: 'Paisiblement, de vieillesse',
  maladie: 'Une santé fragile',
  divers: 'Paisiblement, de vieillesse',
};

export function deathCause(s: GameState): string {
  const entries = Object.entries(s.lifeLoss).filter(([k]) => k !== 'age');
  if (!entries.length) return CAUSES.age;
  const [k, v] = entries.sort((a, b) => b[1] - a[1])[0];
  return v > 200 ? CAUSES[k] ?? CAUSES.divers : CAUSES.age;
}

export function decisivePivot(s: GameState): string | null {
  if (!s.pivots.length) return null;
  const best = [...s.pivots].sort((a, b) => b.w - a.w || b.day - a.day)[0];
  return best.text;
}

export function endingExtras(s: GameState, reason: Ending['reason'], lifespan: number) {
  const died = reason === 'mort';
  const death = died ? ageYears(s) : Math.round(lifespan);
  const cause = died || death < 90 ? deathCause(s) : CAUSES.age;
  const nw = netWorth(s);
  const p = s.partner ? ` ${s.partner.name}, ${PARTNERS[s.partner.arch].title.toLowerCase()}, était à ses côtés.` : '';
  const birth = 2026 - 25;
  const obituary =
    `${s.name} (${birth}–${birth + death}), ${careerTitle(s).toLowerCase()}. ${cause}.` +
    `${p} ${nw >= 0 ? `Il laisse ${fmtMoney(nw)}` : `Il laisse ${fmtMoney(-nw)} de dettes`}` +
    `${s.achievements.length ? ` et ${s.achievements.length} accomplissement${s.achievements.length > 1 ? 's' : ''}` : ''}.`;
  const step = Math.max(1, Math.floor(s.history.length / 60));
  const curve = s.history.filter((_, i) => i % step === 0 || i === s.history.length - 1);
  return { obituary, cause, pivot: decisivePivot(s), curve };
}
