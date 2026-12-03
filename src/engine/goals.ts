// Objectifs étagés : aujourd'hui · cette année · ambition de vie.
// Ils servent le récit (pas d'obligation de connexion) et rapportent des Souvenirs.
import { CERTS, DAYS_PER_YEAR } from './constants';
import { DayReport, GameState, Objective, achieve, ageYears, fmtHours, isWeekend, log, netWorth, pick, sfx } from './state';

interface DayGoal {
  id: string;
  label: (s: GameState) => string;
  when: (s: GameState) => boolean;
  ok: (s: GameState, sleep: number) => boolean;
}

const DAY_GOALS: DayGoal[] = [
  { id: 'sport', label: () => 'Faire du sport', when: () => true, ok: (s) => s.done.includes('gym') || s.done.includes('run') || (s.partner?.arch === 'sportive' && s.done.includes('couple')) },
  { id: 'stress60', label: () => 'Finir sous 60 de stress', when: (s) => s.stress > 35, ok: (s) => s.stress < 60 },
  { id: 'sleep7', label: () => 'Dormir au moins 7h', when: () => true, ok: (_s, sleep) => sleep >= 7 },
  { id: 'homecook', label: () => 'Ne manger que maison', when: () => true, ok: (s) => s.stats.healthy > (s.flags.dayHealthy ?? 0) && s.stats.fastFood === (s.flags.dayFast ?? 0) },
  { id: 'class', label: () => 'Aller au cours du soir', when: (s) => !!s.cert, ok: (s) => s.done.includes('class') },
  { id: 'couple', label: (s) => `Passer du temps avec ${s.partner?.name ?? ''}`, when: (s) => !!s.partner, ok: (s) => s.done.includes('couple') },
  { id: 'social', label: () => 'Voir du monde', when: (s) => s.network < 45, ok: (s) => ['friends', 'club', 'date', 'couple'].some((a) => s.done.includes(a)) || !!s.flags.dayAfterwork },
  { id: 'green', label: () => 'Finir le mois dans le vert', when: (s) => s.money < 4000, ok: (s) => s.money >= (s.flags.dayMoney ?? 0) },
  { id: 'side', label: () => 'Avancer ton projet perso', when: (s) => !s.entrepreneur && s.sideProject > 0 && s.sideProject < 100, ok: (s) => s.done.includes('side') },
];

interface YearGoal {
  id: string;
  label: (s: GameState) => string;
  when: (s: GameState) => boolean;
  ok: (s: GameState, base: number) => boolean;
  base: (s: GameState) => number;
}

const YEAR_GOALS: YearGoal[] = [
  {
    id: 'promo',
    label: (s) => `Décrocher : ${CERTS[s.certsDone]?.name ?? 'une promotion'}`,
    when: (s) => s.employed && !s.entrepreneur && s.certsDone < CERTS.length && s.careerXp > 60,
    base: (s) => s.certsDone,
    ok: (s, b) => s.certsDone > b,
  },
  { id: 'save', label: () => 'Épargner 3 000 €', when: () => true, base: (s) => netWorth(s), ok: (s, b) => netWorth(s) - b >= 3000 },
  { id: 'fit', label: () => 'Gagner 8 points de physique', when: (s) => s.physique < 85, base: (s) => s.physique, ok: (s, b) => s.physique - b >= 8 },
  { id: 'love', label: () => 'Trouver quelqu’un', when: (s) => !s.partner, base: () => 0, ok: (s) => !!s.partner },
  { id: 'calm', label: () => 'Aucun burn-out, stress < 60 en fin d’année', when: () => true, base: (s) => s.stats.burnouts, ok: (s, b) => s.stats.burnouts === b && s.stress < 60 },
  { id: 'move', label: () => 'Te rapprocher du travail', when: (s) => s.housing === 'banlieue' && s.employed, base: () => 0, ok: (s) => s.housing !== 'banlieue' },
];

export interface Ambition {
  id: string;
  label: string;
  desc: string;
  check: (s: GameState) => boolean;
}

export const AMBITIONS: Ambition[] = [
  { id: 'proprio40', label: 'Propriétaire à 40 ans', desc: 'Les clés de chez toi avant tes 40 ans.', check: (s) => s.owner && ageYears(s) <= 40 },
  { id: 'marathon', label: 'Courir un marathon', desc: 'Atteindre 80 de physique avant 45 ans.', check: (s) => s.physique >= 80 && ageYears(s) < 45 },
  { id: 'famille', label: 'Fonder une famille', desc: 'Dix ans avec la même personne.', check: (s) => (s.partner?.months ?? 0) >= 120 },
  { id: 'million', label: 'Devenir millionnaire', desc: '1 000 000 € de patrimoine net.', check: (s) => netWorth(s) >= 1_000_000 },
  { id: 'boite', label: 'Fonder ma boîte', desc: 'Vivre de ton propre projet.', check: (s) => s.entrepreneur && s.bizRevenue >= 6000 },
  { id: 'equilibre', label: 'Une vie équilibrée', desc: 'Jamais de burn-out, stress sous 45 à 50 ans.', check: (s) => ageYears(s) >= 50 && s.stats.burnouts === 0 && s.stress < 45 },
];

export function ambitionDef(id: string | null) {
  return AMBITIONS.find((a) => a.id === id) ?? null;
}

/** Appelé au début de chaque journée. */
export function setDayGoals(s: GameState) {
  s.flags.dayMoney = Math.round(s.money);
  s.flags.dayHealthy = s.stats.healthy;
  s.flags.dayFast = s.stats.fastFood;
  s.flags.dayAfterwork = 0;
  if (!s.objectives.today) {
    const pool = DAY_GOALS.filter((g) => g.when(s));
    const g = pick(pool);
    s.objectives.today = { id: g.id, label: g.label(s) };
  }
  if (!s.objectives.year) {
    const pool = YEAR_GOALS.filter((g) => g.when(s));
    const g = pick(pool);
    s.objectives.year = { id: g.id, label: g.label(s), base: g.base(s) };
  }
}

/** Fin de journée (après la clôture du mois, avant la remise à zéro). */
export function dayGoals(s: GameState, rep: DayReport, sleep: number) {
  const o = s.objectives.today;
  if (o) {
    const g = DAY_GOALS.find((x) => x.id === o.id);
    const ok = !!g?.ok(s, sleep);
    rep.objective = { label: o.label, ok };
    if (ok) {
      s.stats.objDay += 1;
      s.souvenirs += 1;
    }
  }
  s.objectives.today = null;
  // ambition
  const amb = ambitionDef(s.objectives.ambition);
  if (amb && !s.flags.ambitionDone && amb.check(s)) {
    s.flags.ambitionDone = 1;
    s.souvenirs += 30;
    achieve(s, `Ambition : ${amb.label}`);
    rep.notes.unshift(`★ Ambition accomplie : ${amb.label} !`);
    sfx(s, 'success');
  }
}

/** Après le passage au mois suivant : bilan annuel si nouvelle année. */
export function yearGoals(s: GameState, rep: DayReport) {
  if (s.day % DAYS_PER_YEAR !== 0) return;
  const o = s.objectives.year;
  if (o) {
    const g = YEAR_GOALS.find((x) => x.id === o.id);
    const ok = !!g?.ok(s, o.base ?? 0);
    const start = s.history[Math.max(0, s.history.length - 1 - DAYS_PER_YEAR)]?.nw ?? 0;
    rep.year = { label: o.label, ok, netDelta: Math.round(netWorth(s) - start) };
    if (ok) {
      s.stats.objYear += 1;
      s.souvenirs += 5;
      log(s, `Objectif de l’année atteint : ${o.label}`);
    }
  }
  s.objectives.year = null;
}

/** Fil ouvert pour le lendemain : la raison de jouer « encore un jour ». */
export function teaser(s: GameState): string | null {
  const due = s.consequences.find((c) => c.due === s.day);
  if (due) return 'Demain : quelque chose que tu as fait revient frapper à ta porte…';
  if (s.day % DAYS_PER_YEAR === DAYS_PER_YEAR - 1) return 'Demain : dernier mois de l’année. Entretien annuel en vue.';
  if (s.cert && s.cert.progress >= CERTS[s.cert.level].sessions - 1) return 'Demain : dernier cours avant le diplôme.';
  if (s.candidate) return `Demain : ${s.candidate.name} attend toujours ton message.`;
  if (s.energy < 25) return 'Demain : ton corps tire la sonnette d’alarme.';
  if (s.stress > 80) return 'Demain : le stress monte. Un burn-out guette.';
  if (s.money < 0) return 'Demain : la banque va appeler.';
  if (isWeekend(s)) return 'Demain : week-end. Le temps t’appartient.';
  const msgs = [
    'Demain : Karim t’a laissé un message vocal.',
    'Demain : réunion « importante » à 9h.',
    'Demain : il paraît qu’il va pleuvoir toute la journée.',
    `Demain : ${fmtHours(24)} de plus. Qu’en feras-tu ?`,
  ];
  if (s.day % 3 === 0) {
    const m = pick(msgs);
    if (m.includes('Karim')) s.flags.karimMsg = s.day;
    return m;
  }
  return null;
}
