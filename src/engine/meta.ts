// Méta-progression entre les vies (façon Hades / Rogue Legacy), sans aucun ressort monétaire :
// Souvenirs gagnés à chaque fin de vie → origines, traits, paquets d'événements, indices.
// Codex des moments de vie. Défi du jour à graine partagée, SANS série.
import { DECK } from './deck';
import { GameState, NewGameOpts, OriginId, TraitId, ageYears, netWorth } from './state';

export interface Settings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  mixWithOthers: boolean; // false = « le jeu coupe ma musique »
  tension: boolean;
  fastMonths: 'off' | '50' | 'always';
  speed: 1 | 2;
}

export interface Meta {
  v: 1;
  souvenirs: number;
  totalSouvenirs: number;
  unlocked: string[];
  codex: {
    cards: Record<string, number>;
    endings: Record<string, number>;
    causes: Record<string, number>;
    archetypes: Record<string, number>;
    ambitions: Record<string, number>;
  };
  challenges: Record<string, boolean>;
  best: number;
  lives: number;
  lastHeir: { name: string; money: number; trait: TraitId | null } | null;
  settings: Settings;
}

export const newMeta = (): Meta => ({
  v: 1,
  souvenirs: 0,
  totalSouvenirs: 0,
  unlocked: [],
  codex: { cards: {}, endings: {}, causes: {}, archetypes: {}, ambitions: {} },
  challenges: {},
  best: 0,
  lives: 0,
  lastHeir: null,
  settings: { sound: true, music: true, haptics: true, mixWithOthers: true, tension: false, fastMonths: '50', speed: 1 },
});

// ——— Boutique de l'Héritage ———
export interface ShopItem {
  id: string;
  kind: 'origin' | 'trait' | 'pack' | 'hint';
  label: string;
  plus: string;
  minus: string;
  cost: number;
}

export const SHOP: ShopItem[] = [
  { id: 'origin:etudiant', kind: 'origin', label: 'Étudiant endetté', plus: 'Bac+5 : expérience et charisme de départ', minus: '600 € en poche, 180 €/mois de prêt pendant 4 ans', cost: 15 },
  { id: 'origin:commercants', kind: 'origin', label: 'Enfant de commerçants', plus: '7 000 € et un vrai réseau', minus: 'Salaire de départ un peu plus bas', cost: 20 },
  { id: 'origin:sportif', kind: 'origin', label: 'Sportif amateur', plus: 'Physique 66, énergie max 110', minus: 'Réseau et charisme modestes', cost: 20 },
  { id: 'trait:leve_tot', kind: 'trait', label: 'Lève-tôt', plus: '+8 énergie chaque matin', minus: 'Se coucher après minuit stresse', cost: 12 },
  { id: 'trait:anxieux', kind: 'trait', label: 'Anxieux', plus: '+8 % de performance au travail', minus: 'Le travail stresse 25 % de plus', cost: 12 },
  { id: 'trait:sociable', kind: 'trait', label: 'Sociable', plus: 'Le réseau grandit 40 % plus vite', minus: 'Les sorties coûtent 20 % de plus', cost: 12 },
  { id: 'trait:econome', kind: 'trait', label: 'Économe', plus: '−15 % sur la vie courante', minus: 'Le style s’use plus vite', cost: 12 },
  { id: 'trait:gourmand', kind: 'trait', label: 'Gourmand', plus: 'Le fast-food redonne plus d’énergie', minus: '…et abîme davantage le cœur', cost: 12 },
  { id: 'pack:couple', kind: 'pack', label: 'Paquet « Vie de couple »', plus: 'Vacances, jalousies… et peut-être un enfant', minus: '', cost: 25 },
  { id: 'pack:entrepreneur', kind: 'pack', label: 'Paquet « Entrepreneuriat »', plus: 'Incubateur, business angels, premier salarié', minus: '', cost: 25 },
  { id: 'pack:expat', kind: 'pack', label: 'Paquet « Expatriation »', plus: 'Un poste à Montréal, une nouvelle vie', minus: '', cost: 25 },
  { id: 'hint:indice_sante', kind: 'hint', label: 'Indice : santé', plus: 'Les choix montrent leur impact sur ton espérance de vie', minus: '', cost: 18 },
  { id: 'hint:indice_bilan', kind: 'hint', label: 'Indice : bilan annuel', plus: 'Ton espérance de vie estimée à chaque anniversaire', minus: '', cost: 10 },
];

export function buy(m: Meta, id: string): boolean {
  const item = SHOP.find((i) => i.id === id);
  if (!item || m.unlocked.includes(id) || m.souvenirs < item.cost) return false;
  m.souvenirs -= item.cost;
  m.unlocked.push(id);
  return true;
}

export function nextUnlock(m: Meta): ShopItem | null {
  const left = SHOP.filter((i) => !m.unlocked.includes(i.id)).sort((a, b) => a.cost - b.cost);
  return left[0] ?? null;
}

// ——— Fin de vie → Souvenirs + codex ———
export function mergeLife(m: Meta, s: GameState): { souvenirs: number; newEntries: number; breakdown: { label: string; n: number }[] } {
  const e = s.ending;
  if (!e) return { souvenirs: 0, newEntries: 0, breakdown: [] };
  let newEntries = 0;
  const bump = (rec: Record<string, number>, k: string) => {
    if (!rec[k]) newEntries++;
    rec[k] = (rec[k] ?? 0) + 1;
  };
  s.seenCards.forEach((c) => bump(m.codex.cards, c));
  bump(m.codex.endings, e.reason);
  bump(m.codex.causes, e.cause);
  bump(m.codex.archetypes, e.archetype);
  if (s.flags.ambitionDone && s.objectives.ambition) bump(m.codex.ambitions, s.objectives.ambition);

  const breakdown = [
    { label: 'Objectifs & ambition', n: s.souvenirs },
    { label: 'Accomplissements', n: s.achievements.length * 3 },
    { label: 'Nouvelles pages du codex', n: newEntries * 2 },
    { label: 'Longévité', n: Math.max(0, Math.round((e.lifespan - 60) / 2)) },
    { label: 'Patrimoine', n: Math.max(0, Math.round(Math.log10(Math.max(1, netWorth(s))) * 2 - 6)) },
  ].filter((b) => b.n > 0);
  const total = breakdown.reduce((a, b) => a + b.n, 0);
  m.souvenirs += total;
  m.totalSouvenirs += total;
  m.lives += 1;
  m.best = Math.max(m.best, e.heritage);
  if (s.challenge) m.challenges[s.challenge] = challengeOk(s);
  return { souvenirs: total, newEntries, breakdown };
}

// ——— Départs ———
export function startOptions(m: Meta, pick: { origin: OriginId; trait: TraitId | null }): NewGameOpts {
  const has = (id: string) => m.unlocked.includes(id);
  return {
    origin: pick.origin === 'standard' || has(`origin:${pick.origin}`) ? pick.origin : 'standard',
    trait: pick.trait && has(`trait:${pick.trait}`) ? pick.trait : null,
    packs: m.unlocked.filter((u) => u.startsWith('pack:')).map((u) => u.slice(5)),
    hints: m.unlocked.filter((u) => u.startsWith('hint:')).map((u) => u.slice(5)),
  };
}

export function heirOptions(s: GameState): NewGameOpts {
  const nw = Math.max(0, netWorth(s));
  return { inherit: { money: Math.min(60000, nw * 0.15), parent: s.name, trait: s.trait } };
}

// ——— Défi du jour (graine partagée, aucune série) ———
interface ChallengeDef {
  id: string;
  label: string;
  check: (s: GameState) => boolean;
}

const CHALLENGES: ChallengeDef[] = [
  { id: 'noburn', label: 'Atteindre 40 ans sans burn-out', check: (s) => ageYears(s) >= 40 && (s.flags.burnoutAge === undefined || s.flags.burnoutAge >= 40) },
  { id: 'owner35', label: 'Être propriétaire avant 35 ans', check: (s) => (s.flags.ownerAge ?? 99) < 35 },
  { id: 'nooverdraft', label: 'Ne jamais être à découvert', check: (s) => !s.flags.everOverdraft && ageYears(s) >= 40 },
  { id: 'retire', label: 'Atteindre la retraite', check: (s) => s.ending?.reason === 'retraite' },
  { id: 'fit', label: 'Finir avec plus de 70 de physique', check: (s) => s.physique >= 70 },
  { id: 'rich', label: 'Finir avec 500 000 € de patrimoine', check: (s) => netWorth(s) >= 500000 },
];

export function dailyChallenge(d: Date) {
  const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const def = CHALLENGES[seed % CHALLENGES.length];
  return { seed, key: `${seed}:${def.id}`, label: def.label, check: def.check };
}

export function challengeOk(s: GameState): boolean {
  if (!s.challenge) return false;
  const id = s.challenge.split(':')[1];
  return !!CHALLENGES.find((c) => c.id === id)?.check(s);
}

export function challengeLabel(key: string | null) {
  if (!key) return null;
  return CHALLENGES.find((c) => c.id === key.split(':')[1])?.label ?? null;
}

// ——— Codex ———
export function codexCards() {
  return DECK.filter((c) => c.type !== 'event' || c.mystery).map((c) => ({ id: c.id, title: c.title, mystery: c.mystery ?? c.kicker, type: c.type, pack: c.pack }));
}
