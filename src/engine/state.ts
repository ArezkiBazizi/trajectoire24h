import { rng, seedRng } from './rng';
import {
  CAREER_TITLES,
  Category,
  DAY_START_HOUR,
  DAYS_PER_YEAR,
  HOURS,
  HOUSING,
  HousingId,
  MONTHS,
  PartnerArch,
  START_AGE,
  VEHICLES,
  VehicleId,
  WEEKDAYS,
} from './constants';

export type Sfx =
  | 'tap'
  | 'tick'
  | 'cash'
  | 'heartbeat'
  | 'engine'
  | 'sleep'
  | 'swoosh'
  | 'error'
  | 'success'
  | 'alarm'
  | 'pop'
  | 'select'
  | 'door'
  | 'coin'
  | 'loss'
  | 'promo'
  | 'jingle';

export interface Block {
  id: string;
  label: string;
  hours: number;
  cat: Category;
}

export interface Partner {
  arch: PartnerArch;
  name: string;
  relation: number; // 0-100
  months: number;
}

export interface Candidate {
  arch: PartnerArch;
  name: string;
}

export interface Cert {
  level: number; // index dans CERTS
  progress: number;
}

export interface LedgerLine {
  label: string;
  amount: number;
}

export type Slot = 'morning' | 'commute' | 'work' | 'evening' | 'any';
export type Impact = Partial<Record<'energy' | 'money' | 'stress' | 'physique' | 'social' | 'career' | 'love' | 'health', 1 | 2 | 3>>;

export interface DecisionOption {
  id: string;
  label: string;
  icon: string;
  sub?: string;
  disabled?: string | null;
  fx?: QueueItem[];
}

export interface Decision {
  id: string;
  kind: 'card' | 'activity';
  title: string;
  text?: string;
  kicker?: string;
  icon: string;
  loc: string;
  options: DecisionOption[];
  habitKey?: string;
  habit?: string; // option choisie automatiquement (habitude)
  cardId?: string;
  reminder?: string; // conséquence : rappel du choix d'origine
  rare?: boolean;
  urgent?: { seconds: number; fallback: string };
}

export interface Step {
  loc: string;
  anim: string;
  label: string;
  hours: number;
  walk?: [number, number];
  transition?: 'fade' | 'slide' | 'cut';
  montage?: string[];
  end?: boolean;
}

export type QueueItem =
  | { t: 'step'; step: Step; effect?: string; block?: { label: string; hours: number; cat: Category } }
  | { t: 'decide'; key: string }
  | { t: 'card'; slot: Slot };

export interface DayFlow {
  queue: QueueItem[];
  decision: Decision | null;
  loc: string;
  decisions: number;
}

export interface Objective {
  id: string;
  label: string;
  base?: number;
}

export interface DayReport {
  day: number;
  sleep: number;
  ledger: LedgerLine[];
  net: number;
  notes: string[];
  birthday: string | null;
  teaser?: string | null;
  objective?: { label: string; ok: boolean } | null;
  year?: { label: string; ok: boolean; netDelta: number } | null;
}

export interface Ending {
  reason: 'retraite' | 'mort' | 'faillite';
  obituary: string;
  cause: string;
  pivot: string | null;
  curve: { d: number; nw: number; stress: number; phys: number }[];
  title: string;
  text: string;
  heritage: number;
  netWorth: number;
  lifespan: number;
  archetype: string;
  breakdown: LedgerLine[];
}

export interface Stats {
  fastFood: number;
  healthy: number;
  sport: number;
  burnouts: number;
  shortNights: number;
  overdraftDays: number;
  dates: number;
  partners: number;
  partnerMonths: number;
  overtime: number;
  absences: number;
  nightsOut: number;
  objDay: number;
  objYear: number;
}

export type OriginId = 'standard' | 'etudiant' | 'commercants' | 'sportif' | 'heritier';
export type TraitId = 'leve_tot' | 'anxieux' | 'sociable' | 'econome' | 'gourmand';

export interface GameState {
  v: 2;
  name: string;
  origin: OriginId;
  trait: TraitId | null;
  packs: string[];
  hints: string[];
  seed: number | null;
  challenge: string | null;
  parent: string | null;
  flow: DayFlow | null;
  habits: Record<string, { opt: string; streak: number; auto: boolean }>;
  consequences: { card: string; due: number; origin: string; from: number }[];
  flags: Record<string, number>;
  objectives: { today: Objective | null; year: Objective | null; ambition: string | null; ambitionDay: number };
  pivots: { day: number; text: string; w: number }[];
  history: { d: number; nw: number; stress: number; phys: number }[];
  lifeLoss: Record<string, number>;
  seenCards: string[];
  souvenirs: number;
  teaser: string | null;
  day: number; // 0 = premier mois
  // argent
  money: number;
  etf: number;
  salary: number; // net mensuel de base
  employed: boolean;
  unemployedMonths: number;
  entrepreneur: boolean;
  bizRevenue: number;
  // immobilier
  housing: HousingId;
  owner: boolean;
  propertyValue: number;
  mortgageLeft: number;
  mortgageMonthly: number;
  vehicle: VehicleId;
  vehicleBroken: number; // jours restants de panne
  // jauges
  energy: number;
  energyMax: number;
  stress: number;
  physique: number;
  style: number;
  network: number;
  charisma: number;
  // invisible
  lifeExpDays: number;
  revealedLife: number | null; // dernière estimation donnée par un médecin
  // carrière
  careerLevel: number;
  careerXp: number;
  perfSum: number;
  perfCount: number;
  cert: Cert | null;
  certsDone: number;
  sideProject: number;
  // relations
  partner: Partner | null;
  candidate: Candidate | null;
  // aujourd'hui
  blocks: Block[];
  worked: boolean;
  meals: number;
  foodCost: number;
  done: string[]; // actions déjà faites aujourd'hui (pour les "1 fois / jour")
  tired: boolean; // nuit < 6h → malus aujourd'hui
  lastSleep: number;
  tupperware: number;
  strikeDays: number; // grève : trajets x2
  extraCost: LedgerLine[]; // dépenses ponctuelles du mois
  // méta
  pendingEvent: string | null;
  eventSeen: Record<string, number>;
  log: string[];
  stats: Stats;
  achievements: string[];
  report: DayReport | null;
  ending: Ending | null;
  fx: Sfx[];
  toast: string | null;
  seq: number;
}

export const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
export const r1 = (v: number) => Math.round(v * 10) / 10;
export const rand = (a: number, b: number) => a + rng() * (b - a);
export const chance = (p: number) => rng() < p;
export const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
export const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));

export interface NewGameOpts {
  seed?: number;
  origin?: OriginId;
  trait?: TraitId | null;
  packs?: string[];
  hints?: string[];
  challenge?: string | null;
  inherit?: { money: number; parent: string; trait: TraitId | null } | null;
}

const NAMES = ['Léo', 'Hugo', 'Nathan', 'Malik', 'Théo', 'Yanis', 'Sacha', 'Noé', 'Adam', 'Elias'];

export function newGame(o: NewGameOpts = {}): GameState {
  if (o.seed !== undefined) seedRng(o.seed);
  const g = baseGame();
  g.name = NAMES[Math.floor(rng() * NAMES.length)];
  g.seed = o.seed ?? null;
  g.challenge = o.challenge ?? null;
  g.origin = o.inherit ? 'heritier' : (o.origin ?? 'standard');
  g.trait = o.inherit ? o.inherit.trait : (o.trait ?? null);
  g.packs = o.packs ?? [];
  g.hints = o.hints ?? [];
  applyOrigin(g, o.inherit ?? null);
  g.history.push({ d: 0, nw: netWorth(g), stress: g.stress, phys: g.physique });
  return g;
}

function applyOrigin(g: GameState, inherit: NewGameOpts['inherit']) {
  switch (g.origin) {
    case 'etudiant':
      g.money = 600;
      g.flags.studentLoan = 48;
      g.careerXp = 60;
      g.charisma = 36;
      g.log.unshift('Diplômé, endetté : 180 €/mois de prêt étudiant pendant 4 ans.');
      break;
    case 'commercants':
      g.money = 7000;
      g.network = 36;
      g.salary = 2050;
      g.log.unshift('Enfant de commerçants : un carnet d’adresses et un coup de pouce.');
      break;
    case 'sportif':
      g.physique = 66;
      g.energyMax = 110;
      g.energy = 95;
      g.salary = 2150;
      g.log.unshift('Ancien sportif amateur : le corps suit, le réseau moins.');
      break;
    case 'heritier':
      if (inherit) {
        g.money += Math.round(inherit.money);
        g.parent = inherit.parent;
        g.log.unshift(`Enfant de ${inherit.parent}. Héritage : ${Math.round(inherit.money)} €.`);
      }
      break;
  }
}

function baseGame(): GameState {
  return {
    v: 2,
    name: 'Léo',
    origin: 'standard',
    trait: null,
    packs: [],
    hints: [],
    seed: null,
    challenge: null,
    parent: null,
    flow: null,
    habits: {},
    consequences: [],
    flags: {},
    objectives: { today: null, year: null, ambition: null, ambitionDay: 0 },
    pivots: [],
    history: [],
    lifeLoss: {},
    seenCards: [],
    souvenirs: 0,
    teaser: null,
    day: 0,
    money: 1500,
    etf: 0,
    salary: 2200,
    employed: true,
    unemployedMonths: 0,
    entrepreneur: false,
    bizRevenue: 0,
    housing: 'banlieue',
    owner: false,
    propertyValue: 0,
    mortgageLeft: 0,
    mortgageMonthly: 0,
    vehicle: 'metro',
    vehicleBroken: 0,
    energy: 85,
    energyMax: 100,
    stress: 25,
    physique: 45,
    style: 20,
    network: 20,
    charisma: 30,
    lifeExpDays: Math.round((79 + rand(-2, 3)) * 365),
    revealedLife: null,
    careerLevel: 0,
    careerXp: 0,
    perfSum: 0,
    perfCount: 0,
    cert: null,
    certsDone: 0,
    sideProject: 0,
    partner: null,
    candidate: null,
    blocks: [],
    worked: false,
    meals: 0,
    foodCost: 0,
    done: [],
    tired: false,
    lastSleep: 8,
    tupperware: 0,
    strikeDays: 0,
    extraCost: [],
    pendingEvent: 'intro',
    eventSeen: {},
    log: ['25 ans. Premier CDI. 1 500 € sur le compte. C’est parti.'],
    stats: {
      fastFood: 0,
      healthy: 0,
      sport: 0,
      burnouts: 0,
      shortNights: 0,
      overdraftDays: 0,
      dates: 0,
      partners: 0,
      partnerMonths: 0,
      overtime: 0,
      absences: 0,
      nightsOut: 0,
      objDay: 0,
      objYear: 0,
    },
    achievements: [],
    report: null,
    ending: null,
    fx: [],
    toast: null,
    seq: 0,
  };
}

// ——— Dérivés ———

export const hoursUsed = (s: GameState) => s.blocks.reduce((a, b) => a + b.hours, 0);
export const hoursLeft = (s: GameState) => Math.max(0, HOURS - hoursUsed(s));
export const clockHour = (s: GameState) => (DAY_START_HOUR + hoursUsed(s)) % 24;

export const fmtClock = (h: number) => {
  const hh = Math.floor(h) % 24;
  const mm = Math.round((h - Math.floor(h)) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm === 60 ? 0 : mm).padStart(2, '0')}`;
};

export const fmtHours = (h: number) => {
  const hh = Math.floor(h + 1e-6);
  const mm = Math.round((h - hh) * 60);
  if (hh === 0) return `${mm} min`;
  return mm ? `${hh}h${String(mm).padStart(2, '0')}` : `${hh}h`;
};

export const fmtMoney = (v: number, sign = false) => {
  const s = Math.round(Math.abs(v))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const pre = v < 0 ? '-' : sign ? '+' : '';
  return `${pre}${s} €`;
};

export const weekday = (s: GameState) => s.day % 7;
export const isWeekend = (s: GameState) => weekday(s) >= 5;
export const ageYears = (s: GameState) => START_AGE + Math.floor(s.day / DAYS_PER_YEAR);
export const ageDays = (s: GameState) => START_AGE * 365 + s.day * (365 / DAYS_PER_YEAR);
export const monthName = (s: GameState) => MONTHS[s.day % DAYS_PER_YEAR];
export const dayLabel = (s: GameState) => `${WEEKDAYS[weekday(s)]} · ${monthName(s)}`;
export const careerTitle = (s: GameState) =>
  s.entrepreneur ? 'Fondateur' : s.employed ? CAREER_TITLES[s.careerLevel] : 'Sans emploi';

/** Trajet aller simple, en heures. */
export function commuteOneWay(s: GameState): number {
  const h = HOUSING[s.housing];
  const veh = s.vehicleBroken > 0 ? VEHICLES.metro : VEHICLES[s.vehicle];
  const f = s.housing === 'banlieue' ? veh.factorSuburb : veh.factorCity;
  let min = h.commuteMin * f;
  if (s.strikeDays > 0 && (s.vehicle === 'metro' || s.vehicleBroken > 0)) min *= 2;
  return Math.round((min / 60) * 4) / 4; // au quart d'heure
}

export const statusScore = (s: GameState) =>
  clamp(
    s.entrepreneur
      ? 25 + s.bizRevenue / 250
      : s.employed
        ? 12 + s.careerLevel * 17 + Math.min(10, s.careerXp / 20)
        : 0,
  );

export const socialScore = (s: GameState) =>
  clamp(
    s.network * 0.45 +
      s.style * 0.3 +
      HOUSING[s.housing].social +
      VEHICLES[s.vehicle].social +
      (s.owner ? 6 : 0),
  );

export const attraction = (s: GameState) =>
  clamp(
    s.physique * 0.35 +
      statusScore(s) * 0.25 +
      socialScore(s) * 0.25 +
      s.charisma * 0.15 -
      (s.tired ? 10 : 0) -
      (s.stress > 75 ? 6 : 0),
  );

export const inflation = (s: GameState) => Math.pow(1.02, s.day / DAYS_PER_YEAR);

export const vehicleValue = (s: GameState) => VEHICLES[s.vehicle].price * VEHICLES[s.vehicle].resale;

export const netWorth = (s: GameState) =>
  s.money + s.etf + (s.owner ? s.propertyValue - s.mortgageLeft : 0) + vehicleValue(s);

export function log(s: GameState, msg: string) {
  s.log.unshift(msg);
  if (s.log.length > 40) s.log.length = 40;
}

export function sfx(s: GameState, ...k: Sfx[]) {
  s.fx.push(...k);
}

export function toast(s: GameState, msg: string) {
  s.toast = msg;
}

export function addBlock(s: GameState, label: string, hours: number, cat: Category) {
  hours = Math.min(hours, Math.max(0, HOURS - hoursUsed(s))); // la roue ne déborde jamais
  if (hours <= 0) return;
  s.seq += 1;
  s.blocks.push({ id: `${s.day}-${s.seq}`, label, hours, cat });
}

export function addLife(s: GameState, days: number, src = 'divers') {
  s.lifeExpDays += days;
  if (days < 0) s.lifeLoss[src] = (s.lifeLoss[src] ?? 0) - days;
}

export function pivot(s: GameState, text: string, w: number) {
  s.pivots.push({ day: s.day, text, w });
}

export function achieve(s: GameState, a: string) {
  if (!s.achievements.includes(a)) {
    s.achievements.push(a);
    log(s, `★ ${a}`);
    sfx(s, 'success');
  }
}
