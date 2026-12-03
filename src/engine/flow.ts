// Machine à états de la journée (ADR-0001).
// beginDay() compose la file d'étapes ; advance() applique UNE étape et décrit
// l'animation à jouer ; une étape peut poser une décision, résolue par choose().
import { ACTION_MAP, actionState, doWork, energy, runAction } from './actions';
import { DAY_START_HOUR, MEAL_MULT } from './constants';
import { cardDecision, cardFor, drawCard, resolveCard } from './deck';
import { endDay } from './day';
import { AMBITIONS, setDayGoals } from './goals';
import { withRngSandbox } from './rng';
import {
  Decision,
  DecisionOption,
  GameState,
  Impact,
  QueueItem,
  Slot,
  Step,
  achieve,
  addBlock,
  addLife,
  attraction,
  clamp,
  clone,
  commuteOneWay,
  fmtHours,
  fmtMoney,
  hoursLeft,
  hoursUsed,
  isWeekend,
  pick,
  sfx,
  socialScore,
  statusScore,
  toast,
} from './state';
import { rng } from './rng';

// ——— Lieux & animations des actions ———
export const ACTION_LOC: Record<string, string> = {
  gym: 'gym',
  run: 'parc',
  class: 'ecole',
  side: 'salon',
  read: 'salon',
  netflix: 'salon',
  meditate: 'salon',
  nap: 'chambre',
  friends: 'lounge',
  club: 'lounge',
  date: 'lounge',
  dating: 'salon',
  shopping: 'rue',
  enroll: 'salon',
  batch: 'cuisine',
  cook: 'cuisine',
  fastfood: 'salon',
  overtime: 'bureau',
  work: 'salon',
};

export const ACTION_ANIM: Record<string, string> = {
  gym: 'lift',
  run: 'run',
  class: 'type',
  side: 'type',
  read: 'read',
  netflix: 'sit',
  meditate: 'meditate',
  nap: 'sleep',
  friends: 'drink',
  club: 'dance',
  date: 'drink',
  couple: 'drink',
  dating: 'phone',
  shopping: 'walk',
  enroll: 'type',
  batch: 'cook',
  cook: 'cook',
  fastfood: 'eat',
  overtime: 'type',
  work: 'phone',
};

const step = (loc: string, anim: string, label: string, hours: number, effect?: string, extra: Partial<Step> = {}): QueueItem => ({
  t: 'step',
  step: { loc, anim, label, hours, ...extra },
  effect,
});
const decide = (key: string): QueueItem => ({ t: 'decide', key });
const card = (slot: Slot): QueueItem => ({ t: 'card', slot });

const age = (s: GameState) => 25 + Math.floor(s.day / 12);
const commuteLoc = (s: GameState) => (s.vehicle === 'metro' || s.vehicleBroken > 0 ? 'metro' : 'route');

// ——— Début de journée ———
export function beginDay(s: GameState) {
  setDayGoals(s);
  const q: QueueItem[] = [];
  const we = isWeekend(s);
  q.push(step('chambre', 'wake', 'Réveil', 0.25, 'wake', { transition: 'fade' }));
  const age = 25 + Math.floor(s.day / 12);
  if (s.day > 0 && s.day % 12 === 0 && age % 10 === 5 && s.objectives.ambition && !s.flags.ambitionDone) q.push(decide('ambition_review'));
  q.push(step('sdb', 'brush', 'Salle de bain', 0.5, 'bathroom', { transition: 'slide' }));
  q.push(card('morning'));
  q.push(decide('breakfast'));
  if (!we && s.entrepreneur) {
    q.push(step('salon', 'type', 'Ma boîte', 5, 'work1', { montage: ['Mails clients', 'Prototype', 'Appel investisseur'] }));
    q.push(card('work'));
    q.push(step('salon', 'type', 'Ma boîte', 4, 'work2', { montage: ['Compta', 'Démo produit'] }));
  } else if (!we && s.employed) {
    q.push(step('rue', 'walk', 'Départ', 0, 'leave', { transition: 'fade' }));
    q.push(step(commuteLoc(s), 'commute', 'Trajet', 1, 'commute', { transition: 'fade' }));
    q.push(card('commute'));
    q.push(step('bureau', 'type', 'Bureau', 5, 'work1', { transition: 'fade', montage: ['CODE', 'Réunion — LE PLAN', 'Pause café'] }));
    q.push(card('work'));
    q.push(step('bureau', 'type', 'Bureau', 4, 'work2', { montage: ['DESIGN', 'ANALYSE', 'Derniers mails'] }));
    q.push(step(commuteLoc(s), 'commute', 'Retour', 1, 'commuteBack', { transition: 'fade' }));
    q.push(step('salon', 'walk', 'À la maison', 0, 'home', { transition: 'fade' }));
  } else if (!we) {
    q.push(decide('jobday'));
  } else {
    q.push(decide('weekend_morning'));
    q.push(decide('weekend_afternoon'));
  }
  q.push(decide('dinner'));
  q.push(card('evening'));
  q.push(decide('evening'));
  q.push(decide('night'));
  s.flow = { queue: q, decision: null, loc: 'chambre', decisions: 0 };
}

// ——— Décisions d'activité ———
interface Opt extends DecisionOption {
  fx: QueueItem[];
}

const optFromAction = (s: GameState, id: string): Opt | null => {
  const a = ACTION_MAP[id];
  if (!a) return null;
  if (a.visible && !a.visible(s)) return null;
  if (!actionState(s, a).ok) return null;
  const h = a.hint(s);
  const bits = [fmtHours(a.hours(s))];
  if (h.money) bits.push(fmtMoney(h.money, true));
  const loc = id === 'couple' ? (s.partner?.arch === 'sportive' ? 'parc' : 'lounge') : ACTION_LOC[id] ?? 'salon';
  return {
    id,
    label: a.label(s),
    icon: a.icon,
    sub: bits.join(' · '),
    fx: [step(loc, ACTION_ANIM[id] ?? 'idle', a.label(s), a.hours(s), `action:${id}`, { transition: loc === 'salon' || loc === 'chambre' || loc === 'cuisine' ? 'slide' : 'fade' })],
  };
};

const POOLS: Record<string, string[]> = {
  evening: ['class', 'date', 'couple', 'gym', 'run', 'side', 'friends', 'dating', 'read', 'meditate', 'shopping', 'enroll'],
  weekend_morning: ['batch', 'gym', 'run', 'side', 'read', 'shopping', 'enroll', 'meditate'],
  weekend_afternoon: ['date', 'couple', 'friends', 'gym', 'run', 'side', 'shopping', 'dating', 'read'],
  evening_we: ['club', 'friends', 'date', 'couple', 'read', 'meditate', 'dating'],
  night: ['side', 'read', 'meditate', 'club'],
};

function scoreAction(s: GameState, id: string, key: string): number {
  let sc = rng() * 3;
  const h = s.habits[key];
  if (h && h.opt === id) sc += 7;
  if (id === 'class' && s.cert) sc += 10;
  if (id === 'date' && s.candidate) sc += 9;
  if (id === 'couple' && s.partner) sc += s.partner.relation < 50 ? 8 : 3;
  if (id === 'enroll') sc += 4;
  if ((id === 'gym' || id === 'run') && (s.physique < 45 || (s.flags.motivated ?? -1) >= s.day)) sc += 4;
  if ((id === 'meditate' || id === 'read') && s.stress > 65) sc += 4;
  if ((id === 'friends' || id === 'dating') && s.network < 30) sc += 3;
  if (id === 'side' && s.sideProject > 0) sc += 2;
  if (id === 'club' && !isWeekend(s)) sc -= 4;
  return sc;
}

function activityDecision(s: GameState, key: string, title: string, kicker: string, loc: string, rest: string): Decision & { options: Opt[] } | null {
  const poolKey = key === 'evening' && isWeekend(s) ? 'evening_we' : key;
  const pool = POOLS[poolKey] ?? [];
  const opts = pool
    .map((id) => ({ id, sc: scoreAction(s, id, key) }))
    .sort((a, b) => b.sc - a.sc)
    .map(({ id }) => optFromAction(s, id))
    .filter((o): o is Opt => !!o)
    .slice(0, 2);
  const restOpt = rest === 'sleep' ? sleepOpt(s) : optFromAction(s, rest);
  if (restOpt) opts.push(restOpt);
  if (!opts.length) return null;
  return { id: `act:${key}`, kind: 'activity', title, kicker, icon: 'clock', loc, options: opts, habitKey: key };
}

function sleepOpt(s: GameState): Opt {
  return { id: 'sleep', label: 'Aller dormir', icon: 'moon', sub: `${fmtHours(Math.max(0, hoursLeft(s)))} de sommeil`, fx: [] };
}

const meal = (id: string, label: string, icon: string, sub: string, loc: string, anim: string, hours: number): Opt => ({
  id,
  label,
  icon,
  sub,
  fx: hours > 0 || id !== 'skip' ? [step(loc, anim, label, hours, `meal:${id}`, { transition: 'slide' })] : [{ t: 'step', step: { loc, anim: 'idle', label, hours: 0 }, effect: 'meal:skip' }],
});

function buildDecision(s: GameState, key: string): (Decision & { options: Opt[] }) | null {
  const clock = DAY_START_HOUR + hoursUsed(s);
  switch (key) {
    case 'ambition_review': {
      const cur = AMBITIONS.find((a) => a.id === s.objectives.ambition);
      const others = AMBITIONS.filter((a) => a.id !== cur?.id).sort(() => rng() - 0.5).slice(0, 2);
      return {
        id: 'card:ambition_review', kind: 'card', title: 'Une nouvelle décennie', kicker: `${age(s)} ans · Bilan`, icon: 'target', loc: 'chambre',
        text: `Dix ans de plus. Ton ambition, « ${cur?.label ?? '—'} », te fait-elle encore vibrer ? Tu ne pourras la changer qu’une fois par décennie.`,
        options: [
          { id: 'keep', label: 'Garder le cap', icon: 'target', sub: cur?.desc ?? '', fx: [] },
          ...others.map((a) => ({ id: a.id, label: a.label, icon: 'target', sub: a.desc, fx: [] as QueueItem[] })),
        ],
      };
    }
    case 'wake_weekend':
      return {
        id: 'act:wake_weekend', kind: 'activity', title: 'Samedi matin', kicker: '07:15 · Réveil', icon: 'bed', loc: 'chambre', habitKey: 'wake_weekend',
        options: [
          { id: 'up', label: 'Se lever', icon: 'run', sub: 'Profiter de la journée', fx: [] },
          { id: 'grasse', label: 'Grasse matinée', icon: 'bed', sub: '2h · Énergie +', fx: [step('chambre', 'sleep', 'Grasse matinée', 2, 'grasse')] },
        ],
      };
    case 'breakfast':
      return {
        id: 'act:breakfast', kind: 'activity', title: 'Le petit-déjeuner', kicker: `${String(Math.floor(clock)).padStart(2, '0')}:${String(Math.round((clock % 1) * 60)).padStart(2, '0')} · Cuisine`, icon: 'pot', loc: 'cuisine', habitKey: 'breakfast',
        options: [
          meal('bf_cook', 'Petit-déj maison', 'pot', `30 min · ${fmtMoney(-3 * MEAL_MULT)}/mois`, 'cuisine', 'cook', 0.5),
          meal('bf_coffee', 'Café-croissant en route', 'beer', `15 min · ${fmtMoney(-6 * MEAL_MULT)}/mois`, 'cuisine', 'drink', 0.25),
          meal('skip', 'Sauter le petit-déj', 'clock', 'Gagner du temps', 'cuisine', 'idle', 0),
        ],
      };
    case 'lunch':
    case 'dinner': {
      if (s.meals >= 2) return null;
      const dinner = key === 'dinner';
      return {
        id: `act:${key}`, kind: 'activity', title: dinner ? 'Le frigo est presque vide' : 'Déjeuner', kicker: dinner ? 'Le soir' : '13:00', icon: 'pot', loc: 'cuisine', habitKey: key,
        options: [
          meal('cook', 'Cuisiner sain', 'pot', `45 min · ${fmtMoney(-5 * MEAL_MULT)}/mois`, 'cuisine', 'cook', 0.75),
          meal('fastfood', dinner ? 'Commander une livraison' : 'Fast-food', 'burger', `15 min · ${fmtMoney(-15 * MEAL_MULT)}/mois`, 'salon', 'eat', 0.25),
          meal('skip', 'Sauter le repas', 'clock', 'Énergie −', 'cuisine', 'idle', 0),
        ],
      };
    }
    case 'jobday': {
      const opts: Opt[] = [];
      const w = optFromAction(s, 'work');
      if (w) opts.push(w);
      const side = optFromAction(s, s.sideProject < 100 ? 'side' : 'read');
      if (side) opts.push(side);
      const rest = optFromAction(s, 'nap');
      if (rest) opts.push(rest);
      return { id: 'act:jobday', kind: 'activity', title: 'Une journée sans bureau', kicker: s.entrepreneur ? 'Ta boîte' : 'Pôle emploi', icon: 'briefcase', loc: 'salon', options: opts, habitKey: 'jobday' };
    }
    case 'weekend_morning':
      {
        const d = activityDecision(s, key, 'Ta matinée', 'Week-end · le temps t’appartient', 'salon', 'nap');
        if (d) d.options[d.options.length - 1] = { id: 'grasse', label: 'Grasse matinée', icon: 'bed', sub: '2h · Énergie +', fx: [step('chambre', 'sleep', 'Grasse matinée', 2, 'grasse', { transition: 'slide' })] };
        return d;
      }
    case 'weekend_afternoon':
      return activityDecision(s, key, 'Ton après-midi', '14:00', 'salon', 'netflix');
    case 'evening': {
      if (hoursLeft(s) < 7) return null;
      return activityDecision(s, key, 'Ta soirée', `${String(Math.floor(clock) % 24).padStart(2, '0')}h · Salon`, 'salon', 'netflix');
    }
    case 'night': {
      const left = hoursLeft(s);
      if (left < 8.5 || clock >= 23) return null;
      const d = activityDecision(s, 'night', 'Encore un peu ?', `${String(Math.floor(clock) % 24).padStart(2, '0')}h · ${fmtHours(left)} avant le réveil`, 'salon', 'sleep');
      if (d) d.options = d.options.filter((o) => o.id === 'sleep' || (ACTION_MAP[o.id]?.hours(s) ?? 9) <= left - 6) as Opt[];
      return d;
    }
  }
  return null;
}

// ——— Effets des étapes ———
function processStep(s: GameState, item: Extract<QueueItem, { t: 'step' }>): Step | null {
  const st: Step = { ...item.step };
  const fx = item.effect ?? '';
  const tele = s.done.includes('telework');
  const sick = s.done.includes('sick');
  switch (true) {
    case fx === 'wake':
      addBlock(s, 'Réveil', st.hours, 'rest');
      if (s.trait === 'leve_tot') energy(s, 8);
      sfx(s, 'alarm');
      break;
    case fx === 'bathroom':
      addBlock(s, 'Salle de bain', st.hours, 'rest');
      break;
    case fx === 'leave':
      if (tele || sick) return null;
      sfx(s, 'door');
      break;
    case fx === 'home':
      if (tele || sick) return null;
      sfx(s, 'door');
      break;
    case fx === 'commute':
    case fx === 'commuteBack': {
      if (tele || sick || !s.employed || s.entrepreneur) return null;
      if (fx === 'commuteBack' && !s.worked) return null;
      const h = commuteOneWay(s);
      st.hours = h;
      st.loc = commuteLoc(s);
      if (h <= 0) return null;
      addBlock(s, st.label, h, 'commute');
      if (s.vehicle !== 'metro' && s.vehicleBroken <= 0) sfx(s, 'engine');
      break;
    }
    case fx === 'work1': {
      if (sick) return null;
      if (s.employed && !s.entrepreneur && hoursUsed(s) >= 5) {
        toast(s, 'Trop tard pour aller au bureau aujourd’hui.');
        return null;
      }
      if (!s.employed && !s.entrepreneur) return null;
      doWork(s, false);
      if (tele) st.loc = 'salon';
      addBlock(s, s.entrepreneur ? 'Ma boîte' : tele ? 'Télétravail' : 'Bureau', st.hours, 'work');
      break;
    }
    case fx === 'work2':
      if (sick || !s.worked) return null;
      if (tele) st.loc = 'salon';
      addBlock(s, s.entrepreneur ? 'Ma boîte' : tele ? 'Télétravail' : 'Bureau', st.hours, 'work');
      break;
    case fx === 'grasse':
      addBlock(s, 'Grasse matinée', 2, 'sleep');
      energy(s, 15);
      s.stress = clamp(s.stress - 4);
      break;
    case fx.startsWith('meal:'):
      if (!applyMeal(s, fx.slice(5), st.hours)) return null;
      break;
    case fx.startsWith('action:'): {
      const id = fx.slice(7);
      if (!runAction(s, id)) return null;
      st.hours = 0; // le bloc a déjà été posé par l'action
      st.hours = s.blocks[s.blocks.length - 1]?.hours ?? 0;
      break;
    }
  }
  return st;
}

function applyMeal(s: GameState, id: string, hours: number): boolean {
  if (id === 'skip') {
    energy(s, -6);
    s.flags.skipped = (s.flags.skipped ?? 0) + 1;
    return true;
  }
  if (id === 'bf_cook') {
    if (hours > hoursLeft(s)) return false;
    addBlock(s, 'Petit-déj maison', hours, 'food');
    s.meals += 1;
    s.foodCost += 3 * MEAL_MULT;
    energy(s, 10);
    addLife(s, 1);
    s.stats.healthy += 1;
    return true;
  }
  if (id === 'bf_coffee') {
    addBlock(s, 'Café-croissant', hours, 'food');
    s.meals += 1;
    s.foodCost += 6 * MEAL_MULT;
    energy(s, 8);
    addLife(s, -2, 'malbouffe');
    s.stats.fastFood += 1;
    return true;
  }
  return runAction(s, id);
}

// ——— Boucle publique ———
export function advance(s: GameState): Step | null {
  if (s.ending || s.report) return null;
  if (!s.flow) beginDay(s);
  const f = s.flow!;
  if (f.decision) return null;
  if (s.pendingEvent) {
    const id = s.pendingEvent;
    s.pendingEvent = null;
    f.decision = id === 'intro' ? introDecision(s) : cardDecision(s, id, f.loc);
    if (f.decision) return null;
  }
  while (f.queue.length) {
    const item = f.queue.shift()!;
    if (item.t === 'card') {
      const r = drawCard(s, item.slot);
      if (r) {
        f.decision = cardDecision(s, r.id, f.loc, r.reminder);
        if (f.decision) {
          sfx(s, 'pop');
          return null;
        }
      }
      continue;
    }
    if (item.t === 'decide') {
      const d = buildDecision(s, item.key);
      if (d && d.options.length) {
        const h = d.habitKey ? s.habits[d.habitKey] : undefined;
        if (h?.auto && d.options.some((o) => o.id === h.opt)) d.habit = h.opt;
        f.decision = d;
        sfx(s, 'pop');
        return null;
      }
      continue;
    }
    const st = processStep(s, item);
    if (!s.flow) {
      // burn-out déclenché par l'action : la journée s'arrête net.
      return { loc: 'chambre', anim: 'collapse', label: 'Effondrement', hours: 0, end: true, transition: 'fade' };
    }
    if (st) {
      f.loc = st.loc;
      return st;
    }
  }
  // Fin de journée
  if (s.trait === 'leve_tot' && hoursUsed(s) >= 17) s.stress = clamp(s.stress + 6);
  const sleep = hoursLeft(s);
  endDay(s);
  return { loc: 'chambre', anim: 'sleep', label: 'Sommeil', hours: sleep, end: true, transition: 'fade' };
}

function introDecision(s: GameState): Decision {
  const opts = [...AMBITIONS].sort(() => rng() - 0.5).slice(0, 3);
  return {
    id: 'card:intro',
    kind: 'card',
    cardId: 'intro',
    title: 'Premier CDI',
    kicker: '25 ans · Jour 1',
    icon: 'briefcase',
    loc: 'chambre',
    text: `${s.name}, 25 ans. 2 200 € net, un studio à 55 minutes du bureau. Le métro va te voler 2h par jour. Avant de commencer : quelle est l’ambition de ta vie ?`,
    options: opts.map((a) => ({ id: a.id, label: a.label, icon: 'target', sub: a.desc })),
  };
}

export function choose(s: GameState, optionId: string) {
  const f = s.flow;
  if (!f?.decision) return;
  const d = f.decision;
  const opt = (d.options as Opt[]).find((o) => o.id === optionId);
  if (!opt || opt.disabled) return;
  f.decision = null;
  f.decisions += 1;
  sfx(s, 'select');

  if (d.habitKey) {
    const h = s.habits[d.habitKey];
    if (h && h.opt === optionId) h.streak += 1;
    else s.habits[d.habitKey] = { opt: optionId, streak: 1, auto: false };
    const nh = s.habits[d.habitKey];
    if (nh.streak >= 5 && !nh.auto) {
      nh.auto = true;
      toast(s, `Habitude prise : « ${opt.label} »`);
      achieve(s, 'Créature d’habitudes');
    }
  }

  if (d.id === 'card:intro') {
    s.objectives.ambition = optionId;
    s.objectives.ambitionDay = s.day;
    toast(s, `Ambition de vie : ${opt.label}`);
    return;
  }
  if (d.id === 'card:ambition_review') {
    if (optionId !== 'keep') {
      s.objectives.ambition = optionId;
      s.objectives.ambitionDay = s.day;
    }
    return;
  }
  if (d.kind === 'card' && d.cardId) {
    resolveCard(s, d.cardId, optionId as 'L' | 'R');
    return;
  }
  if (optionId === 'sleep') return; // la file continue jusqu'au coucher
  const fx = opt.fx ?? [];
  if (fx.length) f.queue.unshift(...fx);
  if (d.id === 'act:night') f.queue.splice(fx.length, 0, { t: 'decide', key: 'night' });
}

export function breakHabit(s: GameState) {
  const d = s.flow?.decision;
  if (!d?.habitKey || !d.habit) return;
  s.habits[d.habitKey] = { opt: d.habit, streak: 0, auto: false };
  d.habit = undefined;
  s.stress = clamp(s.stress + 5);
  toast(s, 'Habitude brisée. Un peu de stress, beaucoup de liberté.');
}

// ——— Aperçu de l'ampleur (pas de la direction) ———
function snap(s: GameState) {
  const cash = s.money + s.extraCost.reduce((a, l) => a + l.amount, 0) - s.foodCost;
  return {
    energy: s.energy,
    money: cash,
    stress: s.stress,
    physique: s.physique,
    social: socialScore(s),
    career: statusScore(s) + s.careerXp / 5 + s.salary / 100,
    love: s.partner ? s.partner.relation : attraction(s) + (s.candidate ? 10 : 0),
    health: s.lifeExpDays,
  };
}

const TH: Record<keyof ReturnType<typeof snap>, [number, number, number]> = {
  energy: [1, 8, 16],
  money: [10, 200, 800],
  stress: [1, 6, 12],
  physique: [0.3, 1.5, 3],
  social: [0.5, 2, 5],
  career: [0.5, 3, 8],
  love: [1, 8, 15],
  health: [1, 4, 15],
};

export function previewImpact(s: GameState, optionId: string): Impact {
  return withRngSandbox(() => {
    const c = clone(s);
    const a = snap(c);
    choose(c, optionId);
    const q = c.flow?.queue ?? [];
    let n = 0;
    while (q.length && q[0].t === 'step' && n++ < 3) processStep(c, q.shift() as Extract<QueueItem, { t: 'step' }>);
    const b = snap(c);
    const out: Impact = {};
    (Object.keys(TH) as (keyof typeof TH)[]).forEach((k) => {
      if (k === 'health' && !s.hints.includes('indice_sante')) return;
      const d = Math.abs(b[k] - a[k]);
      const [t1, t2, t3] = TH[k];
      if (d >= t3) out[k] = 3;
      else if (d >= t2) out[k] = 2;
      else if (d >= t1) out[k] = 1;
    });
    return out;
  });
}

/** Joue une journée sans animation (mois rapides, simulations). */
export function autoDay(s: GameState, o: { stopOnEvents: boolean }): 'done' | 'interrupt' {
  if (!s.flow && !s.report) beginDay(s);
  for (let g = 0; g < 300; g++) {
    if (s.ending) return 'done';
    const d = s.flow?.decision;
    if (d) {
      if (o.stopOnEvents && d.kind === 'card') {
        const meta = d.cardId ? cardFor(d.cardId) : null;
        const routine = d.cardId && !d.reminder && !d.rare && (meta as { type?: string } | null)?.type === 'routine';
        if (!routine) return 'interrupt';
      }
      const pickId = d.habit ?? (d.kind === 'card' ? pick(d.options).id : (s.habits[d.habitKey ?? '']?.opt && d.options.some((x) => x.id === s.habits[d.habitKey!].opt) ? s.habits[d.habitKey!].opt : d.options[0].id));
      choose(s, pickId);
      continue;
    }
    const st = advance(s);
    if (st?.end) return 'done';
    if (!st && !s.flow?.decision && s.report) return 'done';
  }
  return 'done';
}
