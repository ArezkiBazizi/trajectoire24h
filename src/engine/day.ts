import { rng } from './rng';
import { CERTS, DAYS_PER_YEAR, SALARY_CAPS, HOUSING, PARTNERS, RETIRE_AGE, VEHICLES } from './constants';
import {
  DayReport,
  Ending,
  GameState,
  LedgerLine,
  achieve,
  addBlock,
  addLife,
  ageDays,
  ageYears,
  chance,
  clamp,
  hoursLeft,
  inflation,
  isWeekend,
  log,
  netWorth,
  rand,
  sfx,
  pivot,
  socialScore,
} from './state';
import { dayGoals, teaser, yearGoals } from './goals';
import { endingExtras } from './legacy';

function gaussian() {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Loyer ou mensualité effective. */
export function housingCost(s: GameState): LedgerLine {
  const shared = s.eventSeen.cohabiting && s.partner ? 0.6 : 1;
  if (s.owner) return { label: 'Mensualité crédit', amount: -Math.round(s.mortgageMonthly * shared) };
  return { label: 'Loyer', amount: -Math.round(HOUSING[s.housing].rent * shared * inflation(s)) };
}

export function fixedCosts(s: GameState): LedgerLine[] {
  const out: LedgerLine[] = [];
  const h = housingCost(s);
  if (h.amount !== 0) out.push(h);
  const v = VEHICLES[s.vehicle];
  out.push({ label: s.vehicle === 'metro' ? 'Pass transport' : `Entretien ${v.label}`, amount: -Math.round(v.monthly * inflation(s)) });
  if (s.vehicle === 'voiture' && s.housing !== 'banlieue') out.push({ label: 'Parking', amount: -160 });
  if (s.vehicleBroken > 0 && s.vehicle !== 'metro') out.push({ label: 'Tickets (véhicule en panne)', amount: -60 });
  out.push({ label: 'Vie courante (factures, courses, tél.)', amount: -Math.round(340 * inflation(s) * (s.trait === 'econome' ? 0.85 : 1)) });
  if ((s.flags.studentLoan ?? 0) > 0) out.push({ label: 'Prêt étudiant', amount: -180 });
  if (s.partner) {
    const m = PARTNERS[s.partner.arch].monthly;
    out.push({ label: `Vie à deux (${s.partner.name})`, amount: -m });
  }
  if (s.flags.dog) out.push({ label: 'Biscotte (croquettes, véto)', amount: -60 });
  if (s.flags.child) out.push({ label: 'Alma (crèche, couches…)', amount: -Math.round(450 * inflation(s)) });
  if (s.cert) {
    out.push({ label: 'Frais de formation', amount: -CERTS[s.cert.level].fee });
  }
  return out;
}

export function incomeLine(s: GameState, sick = false): LedgerLine | null {
  if (s.entrepreneur) return { label: 'Revenu de fondateur', amount: Math.round(s.bizRevenue * 0.72 * (s.flags.dilution ? 0.8 : 1)) };
  if (s.employed) {
    const mult = (s.partner?.arch === 'carrieriste' ? 1.15 : 1) * (sick ? 0.9 : 1);
    return { label: sick ? 'Indemnités maladie' : 'Salaire', amount: Math.round(s.salary * mult) };
  }
  if (s.unemployedMonths < 18) return { label: 'Allocation chômage', amount: Math.round(s.salary * 0.57) };
  return { label: 'RSA', amount: 600 };
}

/** Clôture un mois : finances, vieillissement, relations, fins de partie. */
function closeMonth(s: GameState, rep: DayReport, opts: { sick: boolean }) {
  const ledger: LedgerLine[] = [];
  const inc = incomeLine(s, opts.sick);
  if (inc) ledger.push(inc);
  if (opts.sick && s.entrepreneur) s.bizRevenue *= 0.85;
  ledger.push(...fixedCosts(s));
  if (opts.sick) {
    ledger.push({ label: 'Repas (arrêt maladie)', amount: -300 });
  } else {
    if (s.foodCost > 0) ledger.push({ label: 'Alimentation', amount: -Math.round(s.foodCost * inflation(s)) });
    ledger.push(...s.extraCost);
  }

  // ——— Relation ———
  if (s.partner) {
    const p = s.partner;
    p.months += 1;
    s.stats.partnerMonths += 1;
    p.relation -= 4;
    if (p.arch === 'carrieriste') {
      s.stress = clamp(s.stress + 3);
      if (!opts.sick && isWeekend(s) && !s.done.includes('couple')) {
        p.relation -= 8;
        rep.notes.push(`${p.name} t’attendait pour sortir ce week-end. Relation −`);
      }
    }
    if (p.arch === 'sportive' && s.physique < 55) {
      p.relation -= 6;
      rep.notes.push(`${p.name} trouve que tu te laisses aller.`);
    }
    if (p.arch === 'fetarde') s.network = clamp(s.network + 2);
    if (p.relation >= 85 && p.months >= 12) achieve(s, 'Relation solide');
    if (p.relation <= 0) {
      rep.notes.push(`${p.name} te quitte.`);
      log(s, `Rupture avec ${p.name}.`);
      s.partner = null;
      s.stress = clamp(s.stress + 18);
      delete s.eventSeen.cohabiting;
      sfx(s, 'error');
    }
  }

  // ——— Marchés & immobilier ———
  if (s.etf > 0) {
    const r = 0.0055 + gaussian() * 0.038;
    const delta = s.etf * r;
    s.etf = Math.max(0, s.etf + delta);
    rep.notes.push(`ETF ${delta >= 0 ? '+' : ''}${Math.round(delta)} € (${(r * 100).toFixed(1)} %)`);
  }
  if (s.owner) {
    s.propertyValue *= 1 + rand(-0.002, 0.0045);
    if (s.mortgageLeft > 0) {
      const interest = s.mortgageLeft * 0.0029;
      s.mortgageLeft = Math.max(0, s.mortgageLeft - (s.mortgageMonthly - interest));
      if (s.mortgageLeft <= 0) {
        s.mortgageMonthly = 0;
        log(s, 'Dernière mensualité payée. Tu es propriétaire à 100 %.');
        achieve(s, 'Crédit remboursé');
      }
    }
  }

  // ——— Bilan bancaire ———
  const net = ledger.reduce((a, l) => a + l.amount, 0);
  s.money += net;
  if (s.money < 0) {
    const fee = Math.round(20 + Math.abs(s.money) * 0.016);
    s.money -= fee;
    ledger.push({ label: 'Agios & frais de découvert', amount: -fee });
    s.stress = clamp(s.stress + 15);
    s.stats.overdraftDays += 1;
    rep.notes.push('Découvert ! Stress massif.');
    sfx(s, 'error');
  } else if (net > 0) {
    sfx(s, 'cash');
  }
  rep.ledger.push(...ledger);
  rep.net += ledger.reduce((a, l) => a + l.amount, 0);

  if (!s.employed && !s.entrepreneur) s.unemployedMonths += 1;
  if (s.entrepreneur && !s.worked && !opts.sick) s.bizRevenue *= 0.97;
  if (s.entrepreneur && s.bizRevenue < 400 && chance(0.25)) s.pendingEvent = 'biz_fail';

  // dégradation naturelle
  if (!s.done.includes('gym') && !s.done.includes('run')) s.physique = clamp(s.physique - 0.3);
  s.style = clamp(s.style - (s.trait === 'econome' ? 0.55 : 0.35));
  if (s.flags.dog) {
    s.stress = clamp(s.stress - 1.5);
    s.physique = clamp(s.physique + 0.3);
  }
  if (s.flags.child) s.stress = clamp(s.stress + 1);
  s.network = clamp(s.network - 0.3);
  if (s.stress > 75) {
    addLife(s, -6, 'stress');
    rep.notes.push('Stress chronique : ton cœur s’emballe.');
  }

  // ——— Avancée du temps ———
  s.day += 1;
  if ((s.flags.studentLoan ?? 0) > 0) s.flags.studentLoan -= 1;
  if (s.money < 0) s.flags.everOverdraft = 1;
  s.history.push({ d: s.day, nw: Math.round(netWorth(s)), stress: Math.round(s.stress), phys: Math.round(s.physique) });
  if (s.strikeDays > 0) s.strikeDays -= 1;
  if (s.vehicleBroken > 0) s.vehicleBroken -= 1;

  if (s.day % DAYS_PER_YEAR === 0) {
    const age = ageYears(s);
    rep.birthday = `${age} ans`;
    log(s, `Joyeux anniversaire : ${age} ans.`);
    if (s.hints.includes('indice_bilan')) {
      s.revealedLife = Math.round(s.lifeExpDays / 365);
      rep.notes.push(`Bilan de santé : espérance de vie estimée à ${s.revealedLife} ans.`);
    }
    if (s.employed && !s.entrepreneur) {
      const avg = s.perfCount ? s.perfSum / s.perfCount : 0.5;
      const raise = 0.015 + (avg > 0.78 ? 0.02 : avg > 0.62 ? 0.01 : 0);
      const cap = SALARY_CAPS[s.careerLevel];
      if (s.salary >= cap) {
        rep.notes.push('Entretien annuel : plafond atteint pour ton poste. Sans formation, plus d’augmentation.');
      } else {
        s.salary = Math.min(cap, Math.round(s.salary * (1 + raise)));
        rep.notes.push(`Entretien annuel : performance ${Math.round(avg * 100)} % → +${(raise * 100).toFixed(1).replace('.0', '')} % de salaire.`);
      }
    }
    s.perfSum = 0;
    s.perfCount = 0;
    s.eventSeen.abs = 0;
    if (age >= 35) s.physique = clamp(s.physique - 1);
    if (age >= 40) s.energyMax = Math.max(70, s.energyMax - 0.7);
    if (age >= 50) addLife(s, -20, 'age');
  }

  const nw = netWorth(s);
  if (nw >= 10000) achieve(s, '10 000 € de patrimoine');
  if (nw >= 100000) achieve(s, '100 000 € de patrimoine');
  if (nw >= 1000000) achieve(s, 'Millionnaire');
}

function resetDay(s: GameState, sleep: number) {
  s.blocks = [];
  s.worked = false;
  s.meals = 0;
  s.foodCost = 0;
  s.done = [];
  s.extraCost = [];
  s.lastSleep = sleep;
  s.toast = null;
}

function checkEnd(s: GameState): boolean {
  if (s.ending) return true;
  if (ageDays(s) >= s.lifeExpDays) {
    s.ending = computeEnding(s, 'mort');
    return true;
  }
  if (s.money < -25000) {
    s.ending = computeEnding(s, 'faillite');
    return true;
  }
  if (ageYears(s) >= RETIRE_AGE) {
    s.ending = computeEnding(s, 'retraite');
    return true;
  }
  return false;
}

/** Fin de journée : le temps restant devient du sommeil. */
export function endDay(s: GameState) {
  let sleep = hoursLeft(s);
  const rep: DayReport = { day: s.day, sleep: 0, ledger: [], net: 0, notes: [], birthday: null };

  if (s.partner?.arch === 'fetarde' && sleep > 1 && chance(0.45)) {
    addBlock(s, `Afterparty avec ${s.partner.name}`, 1, 'social');
    sleep -= 1;
    s.network = clamp(s.network + 2);
    rep.notes.push(`${s.partner.name} t’a traîné en afterparty. −1h de sommeil.`);
  }
  if (sleep > 0) addBlock(s, 'Sommeil', sleep, 'sleep');
  rep.sleep = sleep;

  // absence injustifiée
  if (s.employed && !s.entrepreneur && !isWeekend(s) && !s.worked && !s.done.includes('sick')) {
    s.stats.absences += 1;
    s.eventSeen.abs = (s.eventSeen.abs ?? 0) + 1;
    s.careerXp = Math.max(0, s.careerXp - 12);
    s.stress = clamp(s.stress + 10);
    rep.notes.push('Absence injustifiée au bureau. Ton manager a noté.');
    if (s.eventSeen.abs >= 3) {
      s.employed = false;
      s.unemployedMonths = 0;
      s.cert = null;
      rep.notes.push('Licencié pour abandon de poste.');
      pivot(s, `À ${ageYears(s)} ans : licencié pour abandon de poste.`, 5);
      log(s, 'Licencié.');
    }
  }

  // repas
  let meals = s.meals;
  if (s.partner?.arch === 'sportive' && meals < 3) {
    meals += 1;
    addLife(s, 1);
    rep.notes.push(`${s.partner.name} a cuisiné un dîner sain.`);
  }
  let penalty = 0;
  if (meals < 2) {
    penalty = meals === 0 ? 22 : 12;
    s.stress = clamp(s.stress + 4);
    rep.notes.push(meals === 0 ? 'Aucun repas : tu tiens à peine debout.' : 'Repas sauté : énergie en berne demain.');
    if (meals === 0) s.physique = clamp(s.physique - 1);
  }

  // sommeil
  const effective = Math.min(sleep, 9);
  s.energy = clamp(s.energy + effective * 11 - penalty, 0, s.energyMax);
  s.tired = sleep < 6;
  if (s.tired) {
    addLife(s, -8, 'sommeil');
    s.stats.shortNights += 1;
    rep.notes.push(`Seulement ${sleep.toFixed(1).replace('.0', '')}h de sommeil. Demain : productivité et attirance en chute.`);
  }
  if (sleep >= 7) s.stress = clamp(s.stress - 6);

  closeMonth(s, rep, { sick: false });
  dayGoals(s, rep, sleep);
  resetDay(s, sleep);
  yearGoals(s, rep);
  rep.teaser = teaser(s);
  s.report = rep;
  s.flow = null;
  sfx(s, 'sleep');
  if (checkEnd(s)) return;

  if (s.stress >= 100) {
    burnout(s);
    return;
  }
  if (s.stress > 75 || s.energy < 20) sfx(s, 'heartbeat');
}

/** Burn-out : 3 mois d'arrêt. */
export function burnout(s: GameState) {
  const left = hoursLeft(s);
  if (left > 0) addBlock(s, 'Effondrement', left, 'sleep');
  const rep: DayReport = { day: s.day, sleep: 0, ledger: [], net: 0, notes: [], birthday: null };
  rep.notes.push('BURN-OUT. 3 mois d’arrêt forcé.');
  s.stats.burnouts += 1;
  s.flags.burnoutAge = s.flags.burnoutAge ?? ageYears(s);
  pivot(s, `À ${ageYears(s)} ans : le burn-out.`, 5);
  s.extraCost.push({ label: 'Frais médicaux', amount: -650 });
  closeMonth(s, rep, { sick: false });
  resetDay(s, 0);
  for (let i = 0; i < 3 && !s.ending; i++) {
    closeMonth(s, rep, { sick: true });
    resetDay(s, 10);
    checkEnd(s);
  }
  s.energy = Math.round(s.energyMax * 0.65);
  s.stress = 35;
  s.tired = false;
  s.careerXp = Math.max(0, s.careerXp - 20);
  s.perfSum += 0.2 * 3;
  s.perfCount += 3;
  addLife(s, -45, 'burnout');
  log(s, 'Burn-out. 3 mois de ta vie effacés.');
  rep.teaser = 'Demain : la reprise. Doucement.';
  s.report = rep;
  s.flow = null;
  sfx(s, 'heartbeat', 'error');
  if (!checkEnd(s)) s.pendingEvent = 'burnout';
}

// ——— Héritage ———
export function computeEnding(s: GameState, reason: Ending['reason']): Ending {
  const nw = netWorth(s);
  const died = reason === 'mort';
  const lifespan = died ? ageDays(s) / 365 : Math.max(ageYears(s), s.lifeExpDays / 365);
  const breakdown: LedgerLine[] = [
    { label: 'Patrimoine', amount: Math.round(nw >= 0 ? Math.sqrt(nw) * 20 : -Math.sqrt(-nw) * 40) },
    { label: 'Carrière', amount: s.careerLevel * 600 + s.certsDone * 400 + (s.entrepreneur ? 1500 + Math.round(s.bizRevenue / 8) : 0) },
    { label: 'Vie à deux', amount: s.stats.partnerMonths * 12 },
    { label: 'Longévité', amount: Math.round(lifespan * 150) },
    { label: 'Accomplissements', amount: s.achievements.length * 250 },
  ];
  if (s.stats.burnouts) breakdown.push({ label: 'Burn-outs', amount: -s.stats.burnouts * 400 });
  const heritage = Math.max(0, breakdown.reduce((a, b) => a + b.amount, 0));

  let archetype = 'Trajectoire équilibrée';
  if (died && ageYears(s) < RETIRE_AGE) archetype = 'Étoile filante';
  else if (lifespan >= 90 && s.physique >= 65) archetype = 'Athlète minimaliste';
  else if (nw >= 700000 && s.stats.partnerMonths < 60) archetype = 'Rat de labo ultra-riche';
  else if (s.entrepreneur) archetype = 'Bâtisseur';
  else if (socialScore(s) >= 65 && nw < 60000) archetype = 'Flambeur du crédit social';
  else if (s.stats.partnerMonths >= 240) archetype = 'Le Pilier';
  else if (nw >= 400000) archetype = 'Rentier discret';

  const age = ageYears(s);
  const text =
    reason === 'retraite'
      ? `65 ans. Le badge rend l’âme, la retraite commence. Espérance de vie estimée : ${Math.round(lifespan)} ans.`
      : reason === 'mort'
        ? `Ton cœur a lâché à ${age} ans. Tout ce que tu as accumulé reste ici.`
        : `Interdit bancaire à ${age} ans. Les huissiers emportent jusqu’au canapé orange.`;
  const extra = endingExtras(s, reason, lifespan);
  return {
    ...extra,
    reason,
    title: reason === 'retraite' ? 'Retraite' : reason === 'mort' ? 'Fin prématurée' : 'Faillite personnelle',
    text,
    heritage,
    netWorth: nw,
    lifespan: Math.round(lifespan * 10) / 10,
    archetype,
    breakdown,
  };
}
