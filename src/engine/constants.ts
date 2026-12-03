// Données d'équilibrage — tout ce qui se règle est ici.
// Rappel : 1 journée jouée = 1 mois de vie. 12 journées = 1 an. 25 → 65 ans = 480 journées.

export const START_AGE = 25;
export const RETIRE_AGE = 65;
export const DAYS_PER_YEAR = 12;
export const DAY_START_HOUR = 7; // la roue commence à 07:00
export const HOURS = 24;
export const MEAL_MULT = 30; // un repas quotidien = 30 repas dans le mois

export type HousingId = 'banlieue' | 'proche' | 'loft';
export type VehicleId = 'metro' | 'velo' | 'scooter' | 'voiture';
export type PartnerArch = 'carrieriste' | 'sportive' | 'fetarde';
export type Category =
  | 'sleep'
  | 'work'
  | 'commute'
  | 'food'
  | 'body'
  | 'career'
  | 'social'
  | 'rest'
  | 'love';

export interface HousingDef {
  id: HousingId;
  label: string;
  desc: string;
  rent: number; // €/mois
  commuteMin: number; // minutes, aller simple
  social: number; // bonus crédit social
  price: number; // prix d'achat
}

export const HOUSING: Record<HousingId, HousingDef> = {
  banlieue: {
    id: 'banlieue',
    label: 'Studio excentré',
    desc: '18 m², RER bondé. Pas cher, mais le trajet te vole tes soirées.',
    rent: 680,
    commuteMin: 55,
    social: 0,
    price: 150000,
  },
  proche: {
    id: 'proche',
    label: 'T2 proche du taf',
    desc: '38 m² à 20 min du bureau. Tes soirées t’appartiennent.',
    rent: 1180,
    commuteMin: 20,
    social: 10,
    price: 290000,
  },
  loft: {
    id: 'loft',
    label: 'Loft centre-ville',
    desc: 'Briques, verrière, vue sur la skyline. Ça impressionne.',
    rent: 2150,
    commuteMin: 10,
    social: 25,
    price: 520000,
  },
};

export interface VehicleDef {
  id: VehicleId;
  label: string;
  desc: string;
  price: number;
  monthly: number;
  factorSuburb: number; // multiplicateur trajet depuis la banlieue
  factorCity: number; // multiplicateur trajet en ville
  social: number;
  resale: number; // part récupérée à la revente
}

export const VEHICLES: Record<VehicleId, VehicleDef> = {
  metro: {
    id: 'metro',
    label: 'Pass Navigo',
    desc: 'Fiable. Gris. Debout.',
    price: 0,
    monthly: 86,
    factorSuburb: 1,
    factorCity: 1,
    social: 0,
    resale: 0,
  },
  velo: {
    id: 'velo',
    label: 'Vélo électrique',
    desc: 'Trajets -10 %, +physique chaque jour bossé.',
    price: 1400,
    monthly: 15,
    factorSuburb: 0.9,
    factorCity: 0.85,
    social: 2,
    resale: 0.4,
  },
  scooter: {
    id: 'scooter',
    label: 'Scooter 125',
    desc: 'Trajets -50 %. Un peu de style. Risque d’accident.',
    price: 3200,
    monthly: 75,
    factorSuburb: 0.5,
    factorCity: 0.5,
    social: 8,
    resale: 0.45,
  },
  voiture: {
    id: 'voiture',
    label: 'Coupé allemand',
    desc: 'Crédit social massif. En ville, les bouchons te rattrapent.',
    price: 26000,
    monthly: 460,
    factorSuburb: 0.75,
    factorCity: 1.05,
    social: 28,
    resale: 0.55,
  },
};

export const CAREER_TITLES = [
  'Junior',
  'Confirmé',
  'Senior',
  'Lead',
  'Manager',
  'Directeur',
];

// Plafond de salaire net mensuel par palier : sans formation, ton salaire stagne.
export const SALARY_CAPS = [3300, 5000, 7000, 9500, 13500, 21000];
export const INFLATION = 0.02; // par an
// Expérience minimale pour s'inscrire à la formation du palier suivant.
export const CERT_XP = [0, 110, 320, 620, 1000];

export interface CertDef {
  name: string;
  sessions: number;
  fee: number; // €/mois tant que la formation est active
  raise: number; // multiplicateur de salaire à l'obtention
}

// Une certification par palier de carrière.
export const CERTS: CertDef[] = [
  { name: 'Certif Data & Automatisation', sessions: 6, fee: 320, raise: 1.4 },
  { name: 'Spécialisation avancée', sessions: 7, fee: 480, raise: 1.28 },
  { name: 'Leadership & Management', sessions: 8, fee: 650, raise: 1.22 },
  { name: 'Master du soir', sessions: 10, fee: 900, raise: 1.2 },
  { name: 'MBA Exécutif', sessions: 12, fee: 1400, raise: 1.25 },
];

export interface PartnerDef {
  arch: PartnerArch;
  title: string;
  names: string[];
  desc: string;
  perks: string;
  monthly: number; // impact sur les dépenses mensuelles
  dateCost: number;
}

export const PARTNERS: Record<PartnerArch, PartnerDef> = {
  carrieriste: {
    arch: 'carrieriste',
    title: 'La Carriériste',
    names: ['Inès', 'Clara', 'Margaux', 'Victoire'],
    desc: 'Agenda serré, ambitions XXL. Elle veut un partenaire à sa hauteur.',
    perks: '+15 % revenus · +stress · sorties chic le week-end',
    monthly: 380,
    dateCost: 220,
  },
  sportive: {
    arch: 'sportive',
    title: 'La Sportive',
    names: ['Léa', 'Jade', 'Maëlle', 'Nora'],
    desc: 'Trail le dimanche, batch cooking le lundi. Les voitures, elle s’en fiche.',
    perks: '-150 €/mois · dîner sain offert · exige un bon physique',
    monthly: -150,
    dateCost: 40,
  },
  fetarde: {
    arch: 'fetarde',
    title: 'La Mondaine',
    names: ['Alba', 'Zoé', 'Lou', 'Anaïs'],
    desc: 'Elle connaît tout le monde et tous les rooftops.',
    perks: '+réseau chaque jour · opportunités pro · ruine ton sommeil et ton compte',
    monthly: 480,
    dateCost: 160,
  },
};

export const CAT_COLORS: Record<Category, string> = {
  sleep: '#3d3a8c',
  work: '#8b5cf6',
  commute: '#5b5f6e',
  food: '#f59e0b',
  body: '#22c55e',
  career: '#38bdf8',
  social: '#ec4899',
  rest: '#a78bfa',
  love: '#f43f5e',
};

export const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
export const MONTHS = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];
