// Décisions structurantes, prises depuis le menu « Vie ».
import { HOUSING, HousingId, VEHICLES, VehicleId } from './constants';
import { GameState, achieve, ageYears, fmtMoney, log, pivot, sfx, toast, vehicleValue } from './state';
import { incomeLine } from './day';

type Res = { ok: boolean; msg: string };
const fail = (s: GameState, msg: string): Res => {
  sfx(s, 'error');
  toast(s, msg);
  return { ok: false, msg };
};
const ok = (s: GameState, msg: string, snd: 'cash' | 'success' | 'engine' | 'tap' = 'success'): Res => {
  sfx(s, snd);
  toast(s, msg);
  log(s, msg);
  return { ok: true, msg };
};

export function moveCost(s: GameState, id: HousingId) {
  return HOUSING[id].rent + 450;
}

export function sellProperty(s: GameState): number {
  if (!s.owner) return 0;
  const cash = Math.round(s.propertyValue * 0.95 - s.mortgageLeft);
  s.money += cash;
  s.owner = false;
  s.propertyValue = 0;
  s.mortgageLeft = 0;
  s.mortgageMonthly = 0;
  return cash;
}

export function moveHousing(s: GameState, id: HousingId): Res {
  if (id === s.housing && !s.owner) return fail(s, 'Tu y habites déjà.');
  const cost = moveCost(s, id);
  const sale = s.owner ? s.propertyValue * 0.95 - s.mortgageLeft : 0;
  if (s.money + sale < cost) return fail(s, `Il te faut ${fmtMoney(cost)} (caution + déménageurs).`);
  if (s.owner) sellProperty(s);
  s.money -= cost;
  s.housing = id;
  pivot(s, `À ${ageYears(s)} ans : tu as emménagé dans ${HOUSING[id].label.toLowerCase()}.`, id === 'banlieue' ? 2 : 3);
  return ok(s, `Emménagé : ${HOUSING[id].label}.`, 'tap');
}

export function propertyTerms(s: GameState) {
  const price = HOUSING[s.housing].price;
  const down = Math.round(price * 0.28); // 20 % d'apport + 8 % de frais
  const principal = price * 0.8;
  const monthly = Math.round(principal * 0.0058); // ~20 ans à 3,5 %
  const inc = incomeLine(s)?.amount ?? 0;
  const debtRatio = inc > 0 ? monthly / inc : 9;
  return { price, down, principal, monthly, debtRatio };
}

export function buyProperty(s: GameState): Res {
  if (s.owner) return fail(s, 'Tu es déjà propriétaire.');
  if (!s.employed && !s.entrepreneur) return fail(s, 'La banque exige des revenus.');
  const t = propertyTerms(s);
  if (s.money < t.down) return fail(s, `Apport insuffisant : ${fmtMoney(t.down)} requis.`);
  if (t.debtRatio > 0.36) return fail(s, `Refus bancaire : mensualité = ${Math.round(t.debtRatio * 100)} % de tes revenus (max 35 %).`);
  s.money -= t.down;
  s.owner = true;
  s.propertyValue = t.price;
  s.mortgageLeft = t.principal;
  s.mortgageMonthly = t.monthly;
  achieve(s, 'Propriétaire');
  pivot(s, `À ${ageYears(s)} ans : tu as acheté ${HOUSING[s.housing].label.toLowerCase()}.`, 5);
  s.flags.ownerAge = s.flags.ownerAge ?? ageYears(s);
  return ok(s, `Acte signé : ${HOUSING[s.housing].label} acheté ${fmtMoney(t.price)}.`, 'success');
}

export function buyVehicle(s: GameState, id: VehicleId): Res {
  if (id === s.vehicle) return fail(s, 'C’est déjà ton moyen de transport.');
  const resale = vehicleValue(s);
  const cost = VEHICLES[id].price - resale;
  if (s.money < cost) return fail(s, `Il manque ${fmtMoney(cost - s.money)}.`);
  s.money -= cost;
  s.vehicle = id;
  s.vehicleBroken = 0;
  pivot(s, `À ${ageYears(s)} ans : ${VEHICLES[id].label.toLowerCase()}.`, id === 'voiture' ? 3 : 2);
  return ok(s, `Nouveau : ${VEHICLES[id].label}${resale ? ` (ancien revendu ${fmtMoney(resale)})` : ''}.`, id === 'metro' || id === 'velo' ? 'tap' : 'engine');
}

export function invest(s: GameState, amount: number): Res {
  const a = Math.min(amount, s.money);
  if (a < 50) return fail(s, 'Pas assez de liquidités.');
  s.money -= a;
  s.etf += a;
  return ok(s, `${fmtMoney(a)} placés en ETF Monde.`, 'cash');
}

export function withdraw(s: GameState, amount: number): Res {
  const a = Math.min(amount, s.etf);
  if (a < 1) return fail(s, 'Portefeuille vide.');
  s.etf -= a;
  s.money += a;
  return ok(s, `${fmtMoney(a)} rapatriés sur le compte courant.`, 'cash');
}

export function launchBusiness(s: GameState): Res {
  if (s.sideProject < 100) return fail(s, 'Ton projet perso n’est pas prêt.');
  if (s.entrepreneur) return fail(s, 'C’est déjà fait.');
  s.entrepreneur = true;
  s.employed = false;
  s.cert = null;
  s.bizRevenue = 1400 + s.careerLevel * 500 + s.charisma * 10;
  achieve(s, 'Fondateur');
  pivot(s, `À ${ageYears(s)} ans : tu as quitté ton CDI pour lancer ta boîte.`, 6);
  return ok(s, 'Démission posée. Ta boîte est immatriculée.', 'success');
}

export function closeBusiness(s: GameState): Res {
  if (!s.entrepreneur) return fail(s, 'Pas de boîte.');
  s.entrepreneur = false;
  s.employed = false;
  s.unemployedMonths = 0;
  s.bizRevenue = 0;
  s.sideProject = 0;
  return ok(s, 'Boîte fermée. Retour au marché du travail.', 'tap');
}

export function breakUp(s: GameState): Res {
  if (!s.partner) return fail(s, 'Personne à quitter.');
  const n = s.partner.name;
  s.partner = null;
  s.stress = Math.min(100, s.stress + 10);
  delete s.eventSeen.cohabiting;
  return ok(s, `Tu as rompu avec ${n}.`, 'tap');
}

export function quitJob(s: GameState): Res {
  if (!s.employed || s.entrepreneur) return fail(s, 'Pas de CDI à quitter.');
  s.employed = false;
  s.unemployedMonths = 18; // démission : pas de chômage
  s.cert = null;
  return ok(s, 'Démission. Pas d’allocations pour toi.', 'tap');
}
