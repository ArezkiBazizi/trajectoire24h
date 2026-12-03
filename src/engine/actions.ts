import { rng } from './rng';
import { CERTS, Category, MEAL_MULT, PARTNERS, PartnerArch, SALARY_CAPS, CERT_XP } from './constants';
import {
  GameState,
  achieve,
  addBlock,
  ageYears,
  pivot,
  addLife,
  attraction,
  chance,
  clamp,
  clockHour,
  commuteOneWay,
  fmtHours,
  hoursLeft,
  hoursUsed,
  isWeekend,
  log,
  pick,
  rand,
  sfx,
  socialScore,
  statusScore,
  toast,
} from './state';
import { burnout } from './day';

export type Tab = 'vital' | 'corps' | 'carriere' | 'social';

export const TABS: { id: Tab; label: string }[] = [
  { id: 'vital', label: 'Essentiel' },
  { id: 'corps', label: 'Corps' },
  { id: 'carriere', label: 'Carrière' },
  { id: 'social', label: 'Social' },
];

export interface Hint {
  energy?: number;
  money?: number; // € (négatif = dépense), en équivalent mois
  tags: string[];
}

export interface ActionDef {
  id: string;
  tab: Tab;
  cat: Category;
  icon: string;
  label: (s: GameState) => string;
  hours: (s: GameState) => number;
  visible?: (s: GameState) => boolean;
  check?: (s: GameState) => string | null;
  once?: boolean;
  featured?: (s: GameState) => boolean;
  hint: (s: GameState) => Hint;
  apply: (s: GameState) => void;
}

// ——— helpers ———
const tiredMult = (s: GameState) => (s.tired ? 1.25 : 1);
export function energy(s: GameState, d: number) {
  s.energy = clamp(s.energy + d, 0, s.energyMax);
}
const stress = (s: GameState, d: number) => {
  s.stress = clamp(s.stress + d);
};
const gain = (cur: number, base: number, cap = 120) => base * Math.max(0.15, 1 - cur / cap);
const isWorkday = (s: GameState) => !isWeekend(s);

function workHours(s: GameState) {
  if (s.entrepreneur) return 9;
  if (!s.employed) return 3;
  const c = s.done.includes('telework') ? 0 : commuteOneWay(s);
  return c * 2 + 9;
}

export function doWork(s: GameState, blocks = true) {
  const clock = clockHour(s);
  const late = clock > 9.75 && clock < 20;
  const lunchHealthy = s.tupperware > 0;
  let perf =
    (s.energy / s.energyMax) * 0.55 +
    (s.tired ? 0.02 : 0.3) +
    (lunchHealthy ? 0.1 : 0.03) +
    (s.stress < 50 ? 0.05 : 0) -
    (late ? 0.18 : 0);
  if (s.trait === 'anxieux') perf += 0.08;
  perf = clamp(perf, 0.05, 1);

  // pause déj
  if (lunchHealthy) {
    s.tupperware -= 1;
    s.meals += 1;
    s.stats.healthy += 1;
    addLife(s, 1);
  } else {
    s.meals += 1;
    s.foodCost += 12 * 22;
    s.stats.fastFood += 1;
    s.physique = clamp(s.physique - 0.3);
    addLife(s, -3, 'malbouffe');
  }

  if (s.entrepreneur) {
    if (blocks) addBlock(s, 'Ma boîte', 9, 'work');
    s.bizRevenue = Math.max(0, s.bizRevenue * (1 + (perf * 0.07 - 0.025 + rand(-0.05, 0.05)) * (1 - s.bizRevenue / 45000)));
    s.careerXp += perf * 8;
    energy(s, -28 * tiredMult(s));
    stress(s, 8);
    s.worked = true;
    s.perfSum += perf;
    s.perfCount += 1;
    toast(s, `Journée de fondateur · efficacité ${Math.round(perf * 100)} %`);
    return;
  }

  const tele = s.done.includes('telework');
  const c = tele ? 0 : commuteOneWay(s);
  if (blocks) {
    if (c > 0) addBlock(s, 'Trajet', c, 'commute');
    addBlock(s, tele ? 'Télétravail' : 'Bureau', 9, 'work');
    if (c > 0) addBlock(s, 'Trajet', c, 'commute');
  }

  energy(s, -(24 + c * 2 * 5) * tiredMult(s));
  stress(s, (6 + (s.partner?.arch === 'carrieriste' ? 2 : 0) - (perf > 0.7 ? 2 : 0) + (late ? 4 : 0)) * (s.trait === 'anxieux' ? 1.25 : 1));
  s.careerXp += perf * 10 * (tele ? 0.8 : 1);
  s.perfSum += perf;
  s.perfCount += 1;
  s.worked = true;
  if (s.vehicle === 'velo' && s.vehicleBroken <= 0 && !tele) s.physique = clamp(s.physique + 0.5);
  if ((s.vehicle === 'scooter' || s.vehicle === 'voiture') && s.vehicleBroken <= 0 && !tele) sfx(s, 'engine');

  // risque d'accident en deux-roues
  if (s.vehicle === 'scooter' && s.vehicleBroken <= 0 && !tele && chance(0.012)) {
    s.pendingEvent = 'accident';
  }
  toast(
    s,
    `${late ? 'En retard ! ' : ''}Efficacité ${Math.round(perf * 100)} % · ${lunchHealthy ? 'Tupperware maison' : 'Sandwich à 12 €'}`,
  );
}

function promote(s: GameState) {
  const def = CERTS[s.certsDone];
  s.certsDone += 1;
  s.cert = null;
  s.careerLevel = Math.min(5, s.careerLevel + 1);
  s.salary = Math.min(SALARY_CAPS[s.careerLevel], Math.round(s.salary * def.raise));
  s.careerXp += 20;
  sfx(s, 'success', 'cash');
  log(s, `Diplômé : ${def.name}. Promotion ! Salaire → ${Math.round(s.salary)} €`);
  toast(s, `Promotion ! +${Math.round((def.raise - 1) * 100)} % de salaire`);
  achieve(s, 'Certifié');
  pivot(s, `À ${ageYears(s)} ans : la formation « ${def.name} ».`, 4);
  if (s.careerLevel >= 5) achieve(s, 'Directeur');
}

// ——— Le deck ———
export const ACTIONS: ActionDef[] = [
  {
    id: 'work',
    tab: 'vital',
    cat: 'work',
    icon: 'briefcase',
    label: (s) =>
      s.entrepreneur ? 'Bosser sur ma boîte' : s.employed ? (s.done.includes('telework') ? 'Télétravail' : 'Aller bosser') : 'Chercher un job',
    hours: workHours,
    once: true,
    featured: (s) => (s.employed && !s.entrepreneur ? isWorkday(s) && !s.worked : !s.worked),
    visible: (s) => s.entrepreneur || !s.employed || isWorkday(s) || s.worked,
    check: (s) => {
      if (s.worked) return 'Déjà fait';
      if (s.employed && !s.entrepreneur && hoursUsed(s) >= 5) return 'Trop tard (12h passées)';
      return null;
    },
    hint: (s) => {
      if (!s.employed && !s.entrepreneur)
        return { energy: -10, tags: ['Candidatures', `${Math.round(jobChance(s) * 100)} % de chance`] };
      const c = s.entrepreneur ? 0 : s.done.includes('telework') ? 0 : commuteOneWay(s);
      return {
        energy: -Math.round((s.entrepreneur ? 28 : 24 + c * 10) * tiredMult(s)),
        tags: [
          c ? `dont ${fmtHours(c * 2)} de trajet` : 'Sans trajet',
          s.tupperware > 0 ? 'Déj : tupperware' : 'Déj : 264 €/mois',
          'Carrière +',
        ],
      };
    },
    apply: (s) => {
      if (!s.employed && !s.entrepreneur) {
        addBlock(s, 'Candidatures', 3, 'career');
        energy(s, -10);
        stress(s, 4);
        s.worked = true;
        if (chance(jobChance(s))) {
          s.employed = true;
          s.unemployedMonths = 0;
          s.salary = Math.round(s.salary * rand(0.92, 1.05));
          sfx(s, 'success');
          log(s, `Nouveau CDI signé : ${Math.round(s.salary)} €/mois.`);
          toast(s, 'Embauché ! Tu reprends lundi.');
        } else {
          toast(s, 'Aucune réponse. Encore.');
        }
        return;
      }
      doWork(s);
    },
  },
  {
    id: 'overtime',
    tab: 'carriere',
    cat: 'work',
    icon: 'clock',
    label: () => 'Heures sup',
    hours: () => 2,
    once: true,
    visible: (s) => s.employed && !s.entrepreneur && s.worked,
    hint: (s) => ({ energy: -Math.round(12 * tiredMult(s)), money: Math.round(s.salary * 0.07), tags: ['Stress +', 'Carrière +'] }),
    apply: (s) => {
      energy(s, -12 * tiredMult(s));
      stress(s, 6);
      s.careerXp += 5;
      s.stats.overtime += 1;
      s.extraCost.push({ label: 'Heures sup', amount: Math.round(s.salary * 0.07) });
    },
  },
  {
    id: 'cook',
    tab: 'vital',
    cat: 'food',
    icon: 'pot',
    label: () => 'Cuisiner sain',
    hours: () => 0.75,
    check: (s) => (s.meals >= 3 ? 'Tu n’as plus faim' : null),
    hint: (s) => ({
      energy: 8,
      money: -(s.partner?.arch === 'sportive' ? 75 : 5 * MEAL_MULT),
      tags: ['Santé +', 'Physique +'],
    }),
    apply: (s) => {
      s.meals += 1;
      s.foodCost += s.partner?.arch === 'sportive' ? 75 : 5 * MEAL_MULT;
      energy(s, 8);
      s.physique = clamp(s.physique + 0.4);
      addLife(s, 1.5);
      stress(s, -2);
      s.stats.healthy += 1;
    },
  },
  {
    id: 'fastfood',
    tab: 'vital',
    cat: 'food',
    icon: 'burger',
    label: () => 'Fast-food / Livraison',
    hours: () => 0.25,
    check: (s) => (s.meals >= 3 ? 'Tu n’as plus faim' : null),
    hint: () => ({ energy: 15, money: -15 * MEAL_MULT, tags: ['Santé −−', 'Physique −'] }),
    apply: (s) => {
      s.meals += 1;
      s.foodCost += 15 * MEAL_MULT;
      energy(s, s.trait === 'gourmand' ? 20 : 15);
      s.physique = clamp(s.physique - 0.7);
      addLife(s, s.trait === 'gourmand' ? -8 : -6, 'malbouffe');
      s.stats.fastFood += 1;
    },
  },
  {
    id: 'batch',
    tab: 'vital',
    cat: 'food',
    icon: 'box',
    label: () => 'Meal prep du dimanche',
    hours: () => 2,
    once: true,
    visible: (s) => isWeekend(s),
    check: (s) => (s.tupperware >= 10 ? 'Frigo plein' : null),
    hint: () => ({ energy: -5, money: -90, tags: ['+5 déj sains au bureau'] }),
    apply: (s) => {
      s.tupperware = Math.min(10, s.tupperware + 5);
      s.foodCost += 90;
      energy(s, -5);
      stress(s, -3);
    },
  },
  {
    id: 'gym',
    tab: 'corps',
    cat: 'body',
    icon: 'dumbbell',
    label: () => 'Salle de sport',
    hours: () => 1.5,
    once: true,
    hint: (s) => ({ energy: -Math.round(18 * tiredMult(s)), money: -40, tags: ['Physique ++', 'Énergie max +', 'Santé +'] }),
    apply: (s) => {
      energy(s, -18 * tiredMult(s));
      s.energyMax = Math.min(130, s.energyMax + 0.6);
      s.physique = clamp(s.physique + gain(s.physique, 2.6));
      stress(s, -10);
      addLife(s, 5);
      s.stats.sport += 1;
      s.extraCost.push({ label: 'Salle de sport', amount: -40 });
      if (s.physique >= 85) achieve(s, 'Athlète');
    },
  },
  {
    id: 'run',
    tab: 'corps',
    cat: 'body',
    icon: 'run',
    label: () => 'Footing',
    hours: () => 1,
    once: true,
    hint: (s) => ({ energy: -Math.round(13 * tiredMult(s)), tags: ['Gratuit', 'Physique +', 'Santé +'] }),
    apply: (s) => {
      energy(s, -13 * tiredMult(s));
      s.energyMax = Math.min(130, s.energyMax + 0.3);
      s.physique = clamp(s.physique + gain(s.physique, 1.5));
      stress(s, -8);
      addLife(s, 3);
      s.stats.sport += 1;
      if (s.physique >= 85) achieve(s, 'Athlète');
    },
  },
  {
    id: 'nap',
    tab: 'corps',
    cat: 'rest',
    icon: 'bed',
    label: () => 'Sieste',
    hours: () => 1,
    once: true,
    hint: () => ({ energy: 12, tags: ['Stress −'] }),
    apply: (s) => {
      energy(s, 12);
      stress(s, -3);
    },
  },
  {
    id: 'meditate',
    tab: 'corps',
    cat: 'rest',
    icon: 'lotus',
    label: () => 'Méditation',
    hours: () => 0.5,
    once: true,
    hint: () => ({ energy: 3, tags: ['Stress −−'] }),
    apply: (s) => {
      energy(s, 3);
      stress(s, -11);
    },
  },
  {
    id: 'netflix',
    tab: 'corps',
    cat: 'rest',
    icon: 'tv',
    label: () => 'Canapé & séries',
    hours: () => 1,
    hint: () => ({ energy: 4, tags: ['Stress −', 'Rien d’autre'] }),
    apply: (s) => {
      energy(s, 4);
      stress(s, -6);
    },
  },
  {
    id: 'enroll',
    tab: 'carriere',
    cat: 'career',
    icon: 'grad',
    label: (s) => `S'inscrire : ${CERTS[s.certsDone]?.name ?? ''}`,
    hours: () => 0.5,
    visible: (s) => !s.cert && s.employed && !s.entrepreneur && s.certsDone < CERTS.length,
    check: (s) =>
      s.careerXp < CERT_XP[s.certsDone]
        ? `Expérience ${Math.floor(s.careerXp)}/${CERT_XP[s.certsDone]}`
        : null,
    hint: (s) => {
      const c = CERTS[s.certsDone];
      return {
        money: -c.fee,
        tags: [`${c.sessions} cours de 1h30`, `Promo +${Math.round((c.raise - 1) * 100)} %`, 'Frais chaque mois'],
      };
    },
    apply: (s) => {
      s.cert = { level: s.certsDone, progress: 0 };
      log(s, `Inscrit : ${CERTS[s.certsDone].name}`);
      toast(s, 'Inscrit. Les cours du soir commencent.');
    },
  },
  {
    id: 'class',
    tab: 'carriere',
    cat: 'career',
    icon: 'book',
    label: (s) => `Cours du soir (${(s.cert?.progress ?? 0) + 1}/${s.cert ? CERTS[s.cert.level].sessions : 0})`,
    hours: () => 1.5,
    once: true,
    visible: (s) => !!s.cert,
    featured: (s) => !!s.cert,
    hint: (s) => ({ energy: -Math.round(12 * tiredMult(s)), tags: ['Stress +', 'Vers la promo'] }),
    apply: (s) => {
      energy(s, -12 * tiredMult(s));
      stress(s, 4);
      s.charisma = clamp(s.charisma + 0.3);
      if (!s.cert) return;
      s.cert.progress += s.tired ? 0.5 : 1;
      if (s.tired) toast(s, 'Trop fatigué : tu as somnolé. Demi-séance.');
      if (s.cert.progress >= CERTS[s.cert.level].sessions) promote(s);
    },
  },
  {
    id: 'side',
    tab: 'carriere',
    cat: 'career',
    icon: 'laptop',
    label: () => 'Projet perso',
    hours: () => 1.5,
    once: true,
    visible: (s) => !s.entrepreneur,
    hint: (s) => ({
      energy: -Math.round(10 * tiredMult(s)),
      tags: [`Projet ${Math.min(100, Math.round(s.sideProject))} %`, s.sideProject >= 100 ? 'Prêt à lancer !' : 'Vers ta boîte'],
    }),
    apply: (s) => {
      energy(s, -10 * tiredMult(s));
      stress(s, 2);
      const before = s.sideProject;
      s.sideProject = Math.min(100, s.sideProject + (5 + s.careerLevel * 1.2 + s.charisma / 40) * (s.tired ? 0.5 : 1));
      s.careerXp += 2;
      if (before < 100 && s.sideProject >= 100) {
        sfx(s, 'success');
        toast(s, 'Ton projet est prêt. Tu peux lancer ta boîte (menu Vie).');
        log(s, 'Projet perso abouti : la boîte peut naître.');
      }
    },
  },
  {
    id: 'read',
    tab: 'carriere',
    cat: 'career',
    icon: 'book',
    label: () => 'Lire / se former seul',
    hours: () => 1,
    once: true,
    hint: () => ({ energy: -2, tags: ['Carrière +', 'Charisme +'] }),
    apply: (s) => {
      energy(s, -2);
      stress(s, -3);
      s.careerXp += 3;
      s.charisma = clamp(s.charisma + 0.6);
    },
  },
  {
    id: 'friends',
    tab: 'social',
    cat: 'social',
    icon: 'people',
    label: () => 'Sortie entre amis',
    hours: () => 3,
    once: true,
    hint: () => ({ energy: -10, money: -110, tags: ['Réseau +', 'Stress −−'] }),
    apply: (s) => {
      energy(s, -10);
      stress(s, -12);
      s.network = clamp(s.network + gain(s.network, 4, 130) * (s.trait === 'sociable' ? 1.4 : 1));
      s.charisma = clamp(s.charisma + 1.2);
      s.extraCost.push({ label: 'Sorties', amount: s.trait === 'sociable' ? -132 : -110 });
      if (socialScore(s) >= 80) achieve(s, 'Roi de la ville');
    },
  },
  {
    id: 'club',
    tab: 'social',
    cat: 'social',
    icon: 'disco',
    label: () => 'Nuit en club',
    hours: () => 4,
    once: true,
    hint: () => ({ energy: -22, money: -160, tags: ['Réseau ++', 'Santé −', 'Stress −−'] }),
    apply: (s) => {
      energy(s, -22);
      stress(s, -16);
      s.network = clamp(s.network + gain(s.network, 6, 130));
      s.charisma = clamp(s.charisma + 1);
      addLife(s, -3, 'fete');
      s.stats.nightsOut += 1;
      s.extraCost.push({ label: 'Club & cocktails', amount: -160 });
      if (socialScore(s) >= 80) achieve(s, 'Roi de la ville');
    },
  },
  {
    id: 'shopping',
    tab: 'social',
    cat: 'social',
    icon: 'bag',
    label: () => 'Refaire sa garde-robe',
    hours: () => 1.5,
    once: true,
    hint: () => ({ money: -380, tags: ['Style ++', 'Crédit social +'] }),
    apply: (s) => {
      s.style = clamp(s.style + gain(s.style, 6));
      stress(s, -4);
      s.extraCost.push({ label: 'Shopping', amount: -380 });
    },
  },
  {
    id: 'dating',
    tab: 'social',
    cat: 'love',
    icon: 'phone',
    label: () => 'Applis & rencontres',
    hours: () => 2,
    once: true,
    visible: (s) => !s.partner && !s.candidate,
    hint: (s) => ({
      energy: -5,
      money: -50,
      tags: [`Attirance ${Math.round(attraction(s))}`, eligible(s).length ? `${eligible(s).length} profil(s) accessible(s)` : 'Aucun profil accessible'],
    }),
    apply: (s) => {
      energy(s, -5);
      s.extraCost.push({ label: 'Verres & appli', amount: -50 });
      const pool = eligible(s);
      if (!pool.length) {
        stress(s, 4);
        toast(s, 'Personne ne matche. Monte ton physique, ton statut ou ton réseau.');
        return;
      }
      if (chance(attraction(s) / 110 + 0.1)) {
        const arch = pick(pool);
        s.candidate = { arch, name: pick(PARTNERS[arch].names) };
        sfx(s, 'success');
        toast(s, `Match : ${s.candidate.name} — ${PARTNERS[arch].title}`);
      } else {
        stress(s, 3);
        toast(s, 'Des “vu” sans réponse. La prochaine fois.');
      }
    },
  },
  {
    id: 'date',
    tab: 'social',
    cat: 'love',
    icon: 'heart',
    label: (s) => `Rendez-vous avec ${s.candidate?.name}`,
    hours: () => 3,
    once: true,
    featured: (s) => !!s.candidate,
    visible: (s) => !!s.candidate && !s.partner,
    hint: (s) => ({
      energy: -8,
      money: -(s.candidate ? PARTNERS[s.candidate.arch].dateCost : 0),
      tags: [s.candidate ? PARTNERS[s.candidate.arch].title : '', `${Math.round(dateChance(s) * 100)} % de feeling`],
    }),
    apply: (s) => {
      const c = s.candidate;
      if (!c) return;
      energy(s, -8);
      s.stats.dates += 1;
      s.extraCost.push({ label: `Rendez-vous (${c.name})`, amount: -PARTNERS[c.arch].dateCost });
      if (chance(dateChance(s))) {
        s.partner = { arch: c.arch, name: c.name, relation: 55, months: 0 };
        pivot(s, `À ${ageYears(s)} ans : ta rencontre avec ${c.name}.`, 4);
        s.stats.partners += 1;
        s.candidate = null;
        stress(s, -10);
        sfx(s, 'success');
        log(s, `En couple avec ${c.name} (${PARTNERS[c.arch].title}).`);
        toast(s, `${c.name} et toi, c’est officiel.`);
        achieve(s, 'En couple');
      } else {
        s.candidate = null;
        stress(s, 6);
        toast(s, `${c.name} ne donne plus de nouvelles.`);
      }
    },
  },
  {
    id: 'couple',
    tab: 'social',
    cat: 'love',
    icon: 'heart',
    label: (s) =>
      s.partner?.arch === 'carrieriste'
        ? 'Dîner chic à deux'
        : s.partner?.arch === 'sportive'
          ? 'Trail à deux'
          : 'Soirée rooftop à deux',
    hours: (s) => (s.partner?.arch === 'fetarde' ? 3 : 2),
    once: true,
    visible: (s) => !!s.partner,
    featured: (s) => !!s.partner && s.partner.relation < 35,
    hint: (s) => {
      const a = s.partner?.arch;
      return {
        energy: a === 'sportive' ? -12 : a === 'fetarde' ? -12 : -4,
        money: a === 'carrieriste' ? -180 : a === 'fetarde' ? -140 : 0,
        tags: [`Relation ${Math.round(s.partner?.relation ?? 0)}`, a === 'sportive' ? 'Physique +' : 'Stress −'],
      };
    },
    apply: (s) => {
      const p = s.partner;
      if (!p) return;
      p.relation = clamp(p.relation + 13);
      stress(s, -8);
      if (p.arch === 'carrieriste') {
        energy(s, -4);
        s.extraCost.push({ label: 'Dîner chic', amount: -180 });
        s.network = clamp(s.network + 1.5);
      } else if (p.arch === 'sportive') {
        energy(s, -12);
        s.physique = clamp(s.physique + gain(s.physique, 1.8));
        addLife(s, 3);
      } else {
        energy(s, -12);
        s.extraCost.push({ label: 'Rooftop', amount: -140 });
        s.network = clamp(s.network + 3);
        addLife(s, -2, 'fete');
      }
    },
  },
];

export const ACTION_MAP: Record<string, ActionDef> = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

export function jobChance(s: GameState) {
  return clamp(0.16 + s.careerLevel * 0.04 + s.network / 400 + s.charisma / 500, 0, 0.8);
}

export function dateChance(s: GameState) {
  return clamp(0.3 + attraction(s) / 180 - (s.tired ? 0.15 : 0), 0.1, 0.9);
}

export function eligible(s: GameState): PartnerArch[] {
  const out: PartnerArch[] = [];
  const a = attraction(s);
  if (statusScore(s) >= 40 && a >= 48) out.push('carrieriste');
  if (s.physique >= 55) out.push('sportive');
  if (socialScore(s) >= 38) out.push('fetarde');
  return out;
}

export function actionState(s: GameState, a: ActionDef): { ok: boolean; reason: string | null } {
  if (a.once && s.done.includes(a.id)) return { ok: false, reason: 'Déjà fait' };
  const r = a.check?.(s) ?? null;
  if (r) return { ok: false, reason: r };
  if (a.hours(s) > hoursLeft(s) + 1e-6) return { ok: false, reason: 'Pas le temps' };
  return { ok: true, reason: null };
}

/** Joue une action. Mute l'état. Retourne false si impossible. */
export function runAction(s: GameState, id: string): boolean {
  const a = ACTION_MAP[id];
  if (!a) return false;
  const st = actionState(s, a);
  if (!st.ok) {
    sfx(s, 'error');
    toast(s, st.reason ?? 'Impossible');
    return false;
  }
  const h = a.hours(s);
  if (id !== 'work') addBlock(s, a.label(s), h, a.cat);
  a.apply(s);
  s.done.push(id);
  sfx(s, 'tap');
  if (hoursLeft(s) < 2 && hoursLeft(s) > 0) sfx(s, 'tick');
  if (s.energy <= 0 || s.stress >= 100) {
    burnout(s);
  }
  return true;
}
