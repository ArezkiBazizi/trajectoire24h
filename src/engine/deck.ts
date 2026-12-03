// Deck de « storylets » à la Reigns : des cartes conditionnées par l'état du joueur,
// tirées à des moments précis de la journée. Trois familles :
//  · routine      — fréquentes, impact faible (bureau, trajet, matin, soir)
//  · conséquence  — déclenchées par un choix passé, plusieurs mois après, avec rappel
//  · rare         — ~4 %, mémorables, comptées dans le codex
import { HOUSING, PARTNERS, PartnerArch } from './constants';
import { Choice, EVENTS, EventDef, getChoice } from './events';
import { rng } from './rng';
import {
  Decision,
  GameState,
  Slot,
  achieve,
  addBlock,
  addLife,
  ageYears,
  chance,
  clamp,
  fmtMoney,
  isWeekend,
  log,
  pick,
  pivot,
  sfx,
  toast,
} from './state';

export type CardType = 'routine' | 'event' | 'consequence' | 'rare';

export interface Card extends EventDef {
  slot: Slot;
  type: CardType;
  pack?: string;
  mystery?: string; // titre affiché dans le codex tant que la carte n'a pas été vue
  urgent?: { seconds: number; fallback: 'left' | 'right' };
}

const st = (s: GameState, d: number) => (s.stress = clamp(s.stress + d));
const en = (s: GameState, d: number) => (s.energy = clamp(s.energy + d, 0, s.energyMax));
const pay = (s: GameState, label: string, amount: number) => s.extraCost.push({ label, amount });
const net = (s: GameState, d: number) => (s.network = clamp(s.network + d));
const cha = (s: GameState, d: number) => (s.charisma = clamp(s.charisma + d));
const avgPerf = (s: GameState) => (s.perfCount ? s.perfSum / s.perfCount : 0.6);
const employed = (s: GameState) => s.employed && !s.entrepreneur;
const c = (label: string, apply: (s: GameState) => string): Choice => ({ label, apply });

export function schedule(s: GameState, card: string, delayDays: number, origin: string) {
  s.consequences.push({ card, due: s.day + delayDays, origin, from: s.day });
}

// ——— Emplacement des événements existants ———
const EVENT_SLOTS: Record<string, Slot> = {
  intro: 'any',
  burnout: 'any',
  accident: 'any',
  biz_fail: 'any',
  strike: 'morning',
  breakdown: 'morning',
  invest_friend: 'evening',
  ex: 'evening',
  tax: 'morning',
  headhunter: 'work',
  flood: 'morning',
  wedding: 'evening',
  checkup: 'work',
  crash: 'morning',
  heritage_aunt: 'morning',
  afterwork: 'work',
  layoff: 'work',
  loan: 'evening',
  neighbor: 'morning',
  freelance: 'evening',
  flu: 'morning',
  cohab: 'evening',
  promo_bonus: 'work',
  rent_up: 'morning',
};

const MYSTERY: Record<string, string> = {
  strike: 'Un quai bondé',
  breakdown: 'Un moteur muet',
  invest_friend: 'L’idée de Max',
  ex: 'Un message à 23:47',
  tax: 'Une lettre recommandée',
  headhunter: 'Un inconnu sur LinkedIn',
  flood: 'Un plafond qui goutte',
  wedding: 'Un faire-part',
  checkup: 'Une prise de sang',
  crash: 'Les marchés tremblent',
  heritage_aunt: 'Une tante oubliée',
  afterwork: 'Un seul verre',
  layoff: 'Une réunion de 15 minutes',
  loan: 'Un service entre potes',
  neighbor: 'Des basses à 1h30',
  freelance: 'Une mission express',
  flu: '39,2°',
  cohab: 'Un trousseau de clés',
  promo_bonus: 'Une enveloppe',
  rent_up: 'Le propriétaire vend',
  accident: 'Une portière',
  burnout: 'Le corps dit stop',
  biz_fail: 'La trésorerie',
};

const fromEvents: Card[] = EVENTS.filter((e) => e.id !== 'intro').map((e) => ({
  ...e,
  slot: EVENT_SLOTS[e.id] ?? 'any',
  type: 'event' as CardType,
  mystery: MYSTERY[e.id],
  urgent: e.id === 'accident' ? { seconds: 5, fallback: 'right' as const } : undefined,
}));

// ——— Nouvelles cartes ———
const NEW: Card[] = [
  // ▸ BUREAU — routines
  {
    id: 'w_meeting', slot: 'work', type: 'routine', kicker: '10:00 · Salle Everest', title: 'La réunion qui déborde', icon: 'people', cooldown: 6,
    mystery: 'Une salle Everest',
    text: () => 'Prévue pour 30 minutes, elle en est à 1h15. Ton chef cherche quelqu’un pour reprendre le sujet.',
    weight: (s) => (employed(s) ? 1.2 : 0),
    left: c('Couper la caméra', (s) => (st(s, -3), (s.careerXp -= 1), 'Personne n’a remarqué. Enfin, presque.')),
    right: c('Prendre la parole', (s) => {
      st(s, 4);
      s.careerXp += 4;
      cha(s, 1);
      return 'Ton chef hoche la tête. Carrière +';
    }),
  },
  {
    id: 'w_help', slot: 'work', type: 'routine', kicker: 'Open-space', title: 'Un collègue noyé', icon: 'people', cooldown: 6,
    mystery: 'Un collègue débordé',
    text: () => 'Julien a trois livrables pour demain et des cernes jusqu’au menton. Il te regarde.',
    weight: (s) => (employed(s) ? 1 : 0),
    left: c('Garder le cap', (s) => ((s.careerXp += 2), 'Tu avances sur tes dossiers.')),
    right: c('L’aider', (s) => {
      en(s, -8);
      net(s, 4);
      cha(s, 1);
      return 'Julien te doit une fière chandelle. Réseau +';
    }),
  },
  {
    id: 'w_boss_call', slot: 'work', type: 'routine', kicker: '19:12 · Appel entrant', title: 'Ton chef appelle', icon: 'phone', cooldown: 10,
    mystery: 'Un appel à 19:12', urgent: { seconds: 5, fallback: 'left' },
    text: () => '« Tu peux rester un peu ? Le client veut la v2 ce soir. »',
    weight: (s) => (employed(s) ? 0.8 : 0),
    left: c('Ne pas décrocher', (s) => (st(s, 6), (s.careerXp -= 3), 'Trois appels manqués. Demain sera froid.')),
    right: c('Rester tard', (s) => {
      addBlock(s, 'Heures sup imprévues', 2, 'work');
      en(s, -12);
      s.careerXp += 6;
      pay(s, 'Heures sup', Math.round(s.salary * 0.06));
      return '−2h ce soir, Carrière +, prime en fin de mois.';
    }),
  },
  {
    id: 'w_credit', slot: 'work', type: 'routine', kicker: 'Comité de direction', title: 'On te vole ton idée', icon: 'target', cooldown: 20,
    mystery: 'Une idée volée',
    text: () => 'Marc présente TON analyse en comité. Avec SON nom sur la slide.',
    weight: (s) => (employed(s) && s.careerXp > 30 ? 0.6 : 0),
    left: c('Laisser couler', (s) => (st(s, 8), 'Tu serres les dents. Stress +')),
    right: c('Recadrer publiquement', (s) => {
      st(s, 5);
      if (chance(0.55 + s.charisma / 300)) {
        s.careerXp += 8;
        return 'La direction a compris. Marc rougit. Carrière ++';
      }
      net(s, -5);
      return 'Ambiance glaciale. On te trouve « difficile ». Réseau −';
    }),
  },
  {
    id: 'w_atlas', slot: 'work', type: 'routine', kicker: 'Bureau du N+2', title: 'Le projet Atlas', icon: 'rocket', cooldown: 60,
    mystery: 'Un projet au nom de titan',
    text: () => 'On te propose de piloter Atlas : visibilité énorme, soirées sacrifiées pendant des mois.',
    weight: (s) => (employed(s) && s.careerLevel >= 1 && !s.eventSeen.w_atlas ? 0.8 : 0),
    left: c('Refuser', (s) => {
      schedule(s, 'csq_atlas_refused', 4, 'tu as refusé de piloter le projet Atlas');
      return 'Tu protèges tes soirées. Pour l’instant.';
    }),
    right: c('Piloter Atlas', (s) => {
      st(s, 10);
      s.flags.atlas = 1;
      schedule(s, 'csq_atlas_done', 5, 'tu as accepté de piloter le projet Atlas');
      pivot(s, `À ${ageYears(s)} ans : tu as pris la tête du projet Atlas.`, 3);
      return 'Atlas est à toi. Stress +';
    }),
  },
  {
    id: 'w_training', slot: 'work', type: 'routine', kicker: 'RH', title: 'Formation interne', icon: 'grad', cooldown: 14,
    mystery: 'Un mail des RH',
    text: () => 'Une journée de formation gratuite « Négociation & influence ». Places limitées.',
    weight: (s) => (employed(s) ? 0.6 : 0),
    left: c('Pas le temps', (s) => ((s.careerXp += 1), 'Les dossiers n’attendent pas.')),
    right: c('S’inscrire', (s) => {
      s.careerXp += 6;
      cha(s, 2);
      en(s, -6);
      return 'Tu ressors avec des techniques plein la tête. Charisme +';
    }),
  },
  {
    id: 'w_coffee', slot: 'work', type: 'routine', kicker: 'Machine à café', title: 'Les bruits de couloir', icon: 'beer', cooldown: 5,
    mystery: 'Une rumeur',
    text: () => '« Tu savais que la boîte va être rachetée ? » La machine à café sait tout avant tout le monde.',
    weight: (s) => (employed(s) ? 0.9 : 0),
    left: c('Retourner bosser', (s) => ((s.careerXp += 2), 'Concentré. Productif.')),
    right: c('Écouter', (s) => (net(s, 3), st(s, -3), 'Tu sais désormais qui sort avec qui. Réseau +')),
  },
  {
    id: 'w_deadline', slot: 'work', type: 'routine', kicker: 'Mail · URGENT', title: 'Deadline avancée', icon: 'clock', cooldown: 12,
    mystery: 'Un mail en majuscules', urgent: { seconds: 5, fallback: 'left' },
    text: () => 'Le client avance la livraison à demain 8h. Il reste au moins trois heures de travail.',
    weight: (s) => (employed(s) ? 0.7 : 0),
    left: c('Négocier un délai', (s) => {
      if (chance(0.35 + s.charisma / 200)) return 'Le client accepte jeudi. Bien joué.';
      s.careerXp -= 5;
      st(s, 6);
      return 'Refus sec. Ton chef est déçu.';
    }),
    right: c('Charbonner ce soir', (s) => {
      addBlock(s, 'Rush client', 3, 'work');
      en(s, -15);
      st(s, 8);
      s.careerXp += 8;
      return '−3h ce soir. Livré à 7h58. Carrière ++';
    }),
  },
  {
    id: 'w_raise', slot: 'work', type: 'routine', kicker: 'Entretien informel', title: 'Demander une augmentation', icon: 'coin', cooldown: 24,
    mystery: 'Une porte entrouverte',
    text: (s) => `Ton manager a l’air de bonne humeur. Ta performance moyenne cette année : ${Math.round(avgPerf(s) * 100)} %.`,
    weight: (s) => (employed(s) && s.day % 12 > 5 ? 0.6 : 0),
    left: c('Attendre l’entretien annuel', () => 'Prudence.'),
    right: c('Oser', (s) => {
      if (chance(avgPerf(s) - 0.2)) {
        s.salary = Math.round(s.salary * 1.05);
        sfx(s, 'cash');
        return `+5 % ! Nouveau salaire : ${fmtMoney(s.salary)}.`;
      }
      st(s, 7);
      return '« Ce n’est pas le moment. » Il te faudra de meilleurs résultats.';
    }),
  },
  {
    id: 'w_intern', slot: 'work', type: 'routine', kicker: 'Open-space', title: 'Le stagiaire', icon: 'user', cooldown: 40,
    mystery: 'Un badge provisoire',
    text: () => 'On cherche quelqu’un pour encadrer Inès, la nouvelle stagiaire. Ça prend du temps.',
    weight: (s) => (employed(s) && s.careerLevel >= 1 ? 0.6 : 0),
    left: c('Décliner', () => 'Quelqu’un d’autre s’en chargera.'),
    right: c('L’encadrer', (s) => {
      en(s, -6);
      s.careerXp += 4;
      schedule(s, 'csq_intern', 6, 'tu as encadré Inès, la stagiaire');
      return 'Inès apprend vite. Carrière +';
    }),
  },
  {
    id: 'w_mistake', slot: 'work', type: 'routine', kicker: '15:42 · Alerte', title: 'Erreur en production', icon: 'skull', cooldown: 30,
    mystery: 'Une alerte rouge',
    text: () => 'Ton dernier livrable a planté chez un client. Personne ne sait encore que c’est toi.',
    weight: (s) => (employed(s) && s.tired ? 1 : employed(s) ? 0.3 : 0),
    left: c('Accuser l’outil', (s) => {
      schedule(s, 'csq_mistake', 3, 'tu as mis l’erreur sur le dos de l’outil');
      return 'Ouf. Pour l’instant.';
    }),
    right: c('Assumer', (s) => ((s.careerXp -= 3), cha(s, 2), 'Ton chef apprécie l’honnêteté. Charisme +')),
  },
  {
    id: 'w_lunch', slot: 'work', type: 'routine', kicker: '12:30', title: 'Déj d’équipe', icon: 'burger', cooldown: 5,
    mystery: 'Une table pour six',
    text: () => 'Toute l’équipe part au thaï d’en face. 25 € le pad thaï.',
    weight: (s) => (employed(s) ? 0.8 : 0),
    left: c('Manger seul', (s) => ((s.careerXp += 1), 'Calme. Efficace. Un peu triste.')),
    right: c('Y aller', (s) => (pay(s, 'Déj d’équipe', -25), net(s, 3), st(s, -4), 'Fous rires et potins. Réseau +')),
  },
  {
    id: 'w_ai', slot: 'work', type: 'routine', kicker: 'Annonce interne', title: 'Le nouvel outil IA', icon: 'laptop', cooldown: 80,
    mystery: 'Une machine qui apprend',
    text: () => 'La direction déploie un assistant IA. Ceux qui le maîtrisent vont deux fois plus vite.',
    weight: (s) => (employed(s) && !s.eventSeen.w_ai ? 0.5 : 0),
    left: c('Ignorer', (s) => {
      schedule(s, 'csq_ai', 6, 'tu as ignoré le nouvel outil IA');
      return 'Tu continues à l’ancienne.';
    }),
    right: c('Le maîtriser', (s) => ((s.careerXp += 6), en(s, -6), 'Tu deviens la référence de l’équipe. Carrière +')),
  },
  {
    id: 'w_party', slot: 'work', type: 'routine', kicker: '17:45', title: 'Pot de départ', icon: 'beer', cooldown: 15,
    mystery: 'Des gobelets en plastique',
    text: () => 'Sophie part après 12 ans. Champagne tiède et discours émouvants.',
    weight: (s) => (employed(s) ? 0.5 : 0),
    left: c('Filer à l’anglaise', () => 'Tu évites les petits fours.'),
    right: c('Rester', (s) => (addBlock(s, 'Pot de départ', 1, 'social'), net(s, 4), addLife(s, -1, 'fete'), (s.flags.dayAfterwork = 1), '−1h, Réseau +')),
  },
  {
    id: 'w_back', slot: 'work', type: 'routine', kicker: 'Ergonomie', title: 'Mal de dos', icon: 'stetho', cooldown: 30,
    mystery: 'Une chaise qui grince',
    text: () => 'Ta chaise de bureau a 15 ans. Ton dos aussi, apparemment.',
    weight: (s) => (employed(s) && ageYears(s) >= 30 ? 0.4 : 0),
    left: c('Serrer les dents', (s) => ((s.physique = clamp(s.physique - 2)), 'Physique −')),
    right: c('Exiger un siège', (s) => (st(s, 2), 'Un fauteuil ergonomique arrive. Ton dos te remercie.')),
  },
  // ▸ FONDATEUR / CHÔMAGE
  {
    id: 'w_founder_hire', slot: 'work', type: 'routine', kicker: 'Ta boîte', title: 'Premier salarié', icon: 'people', cooldown: 40,
    mystery: 'Un contrat à signer',
    text: () => 'Tu croules sous le travail. Embaucher quelqu’un coûterait cher mais te libérerait.',
    weight: (s) => (s.entrepreneur && s.bizRevenue > 3000 && !s.flags.hired ? 1 : 0),
    left: c('Tout faire seul', (s) => (st(s, 6), 'Tu gardes la main. Et les nuits blanches.')),
    right: c('Embaucher', (s) => {
      s.flags.hired = 1;
      s.bizRevenue *= 1.15;
      st(s, -10);
      return 'Ton premier salarié démarre lundi. Croissance +';
    }),
  },
  // ▸ TRAJET
  {
    id: 'c_busker', slot: 'commute', type: 'routine', kicker: 'Couloir de la ligne 4', title: 'Le violoniste', icon: 'music', cooldown: 8,
    mystery: 'Un air de Vivaldi',
    text: () => 'Un violoniste joue Vivaldi entre deux correspondances. Tout le monde passe sans regarder.',
    weight: (s) => (s.vehicle === 'metro' || s.vehicleBroken > 0 ? 1 : 0),
    left: c('Continuer', () => 'La musique s’éloigne.'),
    right: c('Donner 5 €', (s) => (pay(s, 'Violoniste', -5), st(s, -5), 'Il te sourit. La journée commence mieux.')),
  },
  {
    id: 'c_seat', slot: 'commute', type: 'routine', kicker: 'Rame bondée', title: 'Une place assise', icon: 'train', cooldown: 8,
    mystery: 'Un strapontin libre',
    text: () => 'Un strapontin se libère. Une dame âgée vient de monter.',
    weight: (s) => (s.vehicle === 'metro' || s.vehicleBroken > 0 ? 1 : 0),
    left: c('La laisser', (s) => (cha(s, 1), st(s, -3), 'Elle te remercie d’un sourire. Charisme +')),
    right: c('S’asseoir', (s) => (en(s, 5), 'Vingt minutes de répit. Énergie +')),
  },
  {
    id: 'c_incident', slot: 'commute', type: 'routine', kicker: 'Incident voyageur', title: 'Trafic interrompu', icon: 'train', cooldown: 12,
    mystery: 'Une voix dans les haut-parleurs',
    text: () => '« Le trafic est interrompu pour une durée indéterminée. »',
    weight: (s) => ((s.vehicle === 'metro' || s.vehicleBroken > 0) && employed(s) ? 0.8 : 0),
    left: c('Attendre', (s) => (addBlock(s, 'Métro bloqué', 0.75, 'commute'), st(s, 6), '−45 min et une arrivée en retard.')),
    right: c('Vélo en libre-service', (s) => (en(s, -6), (s.physique = clamp(s.physique + 1)), pay(s, 'Vélo partagé', -4), 'Tu arrives en sueur mais à l’heure.')),
  },
  {
    id: 'c_podcast', slot: 'commute', type: 'routine', kicker: 'Écouteurs', title: 'Podcast ou mails ?', icon: 'sound', cooldown: 5,
    mystery: 'Des écouteurs',
    text: () => 'Le trajet est long. Ta boîte mail affiche 43 non lus.',
    weight: (s) => (employed(s) ? 0.9 : 0),
    left: c('Podcast', (s) => (st(s, -4), cha(s, 0.5), 'Une histoire passionnante sur les volcans. Stress −')),
    right: c('Mails', (s) => ((s.careerXp += 2), st(s, 3), 'Boîte à zéro avant 9h. Carrière +')),
  },
  {
    id: 'c_rain', slot: 'commute', type: 'routine', kicker: 'Météo', title: 'Averse', icon: 'drop', cooldown: 10,
    mystery: 'Des nuages noirs',
    text: () => 'Une averse violente s’abat sur la ville. Ton deux-roues t’attend dehors.',
    weight: (s) => ((s.vehicle === 'scooter' || s.vehicle === 'velo') && s.vehicleBroken <= 0 ? 1 : 0),
    left: c('Prendre le métro', (s) => (addBlock(s, 'Détour métro', 0.5, 'commute'), '−30 min, mais au sec.')),
    right: c('Rouler quand même', (s) => {
      if (s.vehicle === 'scooter' && chance(0.12)) {
        s.pendingEvent = 'accident';
        return 'La chaussée est glissante…';
      }
      en(s, -5);
      return 'Trempé jusqu’aux os, mais à l’heure.';
    }),
  },
  {
    id: 'c_control', slot: 'commute', type: 'routine', kicker: 'Contrôle', title: 'Pass oublié', icon: 'mail', cooldown: 30,
    mystery: 'Des gilets bleus',
    text: () => 'Contrôle à la sortie. Ton pass est resté sur la table du salon.',
    weight: (s) => (s.vehicle === 'metro' ? 0.4 : 0),
    left: c('Payer l’amende', (s) => (pay(s, 'Amende transport', -50), '−50 €.')),
    right: c('Négocier', (s) => {
      if (chance(0.3 + s.charisma / 250)) return 'Le contrôleur te laisse filer. Charisme payant.';
      pay(s, 'Amende majorée', -85);
      st(s, 5);
      return 'Raté. Amende majorée : −85 €.';
    }),
  },
  {
    id: 'c_glance', slot: 'commute', type: 'routine', kicker: 'Rame 4', title: 'Un regard', icon: 'heart', cooldown: 20,
    mystery: 'Deux regards qui se croisent',
    text: () => 'Quelqu’un te sourit au-dessus de son livre. Le même livre que toi, l’an dernier.',
    weight: (s) => (!s.partner && !s.candidate ? 0.5 : 0),
    left: c('Baisser les yeux', () => 'Les portes se ferment. Tant pis.'),
    right: c('Engager la conversation', (s) => {
      if (chance(0.25 + s.charisma / 200)) {
        const arch: PartnerArch = pick(['carrieriste', 'sportive', 'fetarde']);
        s.candidate = { arch, name: pick(PARTNERS[arch].names) };
        return `Échange de numéros avec ${s.candidate.name}.`;
      }
      st(s, 3);
      return 'Elle descend à la prochaine. Sourire poli.';
    }),
  },
  {
    id: 'c_traffic', slot: 'commute', type: 'routine', kicker: 'Périphérique', title: 'Bouchons', icon: 'car', cooldown: 6,
    mystery: 'Des feux stop à perte de vue',
    text: () => 'Accident sur le périph. Le GPS annonce +40 minutes.',
    weight: (s) => (s.vehicle === 'voiture' && s.vehicleBroken <= 0 ? 1.2 : 0),
    left: c('Radio & patience', (s) => (addBlock(s, 'Bouchons', 0.75, 'commute'), st(s, 3), '−45 min, mais un bon album.')),
    right: c('Itinéraire bis', (s) => (chance(0.5) ? 'Raccourci gagnant !' : (addBlock(s, 'Itinéraire bis raté', 1, 'commute'), st(s, 8), 'Pire. −1h.'))),
  },
  // ▸ MATIN
  {
    id: 'm_karim', slot: 'morning', type: 'routine', kicker: 'Messagerie vocale', title: 'Le message de Karim', icon: 'phone', cooldown: 6,
    mystery: 'Un vocal de 3 minutes',
    text: () => '« Frérot, ça fait une éternité ! On se voit quand ? » Karim, ton meilleur ami du lycée.',
    weight: (s) => (s.flags.karimMsg !== undefined && s.day - s.flags.karimMsg <= 1 ? 6 : 0.2),
    left: c('Répondre plus tard', (s) => (net(s, -2), 'Tu oublieras sûrement.')),
    right: c('Le rappeler', (s) => (addBlock(s, 'Appel avec Karim', 0.5, 'social'), net(s, 3), st(s, -5), '30 minutes de fous rires. Stress −')),
  },
  {
    id: 'm_mirror', slot: 'morning', type: 'routine', kicker: 'Salle de bain', title: 'Premier cheveu blanc', icon: 'user', cooldown: 999,
    mystery: 'Un reflet',
    text: () => 'Le miroir ne ment pas : un cheveu blanc. Puis deux.',
    weight: (s) => (ageYears(s) >= 34 && !s.eventSeen.m_mirror ? 1 : 0),
    left: c('Coloration', (s) => (pay(s, 'Coloration', -60), (s.style = clamp(s.style + 3)), 'Personne n’en saura rien.')),
    right: c('Assumer', (s) => (cha(s, 3), 'Poivre et sel. Ça te va bien. Charisme +')),
  },
  {
    id: 'm_scale', slot: 'morning', type: 'routine', kicker: 'Salle de bain', title: 'La balance', icon: 'target', cooldown: 20,
    mystery: 'Un chiffre qui fâche',
    text: () => 'La balance affiche un chiffre que tu préfères ne pas répéter.',
    weight: (s) => (s.physique < 42 ? 1 : 0),
    left: c('Cacher la balance', (s) => (st(s, -2), 'Loin des yeux…')),
    right: c('Se reprendre en main', (s) => {
      s.flags.motivated = s.day + 3;
      return 'Tu te promets la salle cette semaine. Motivation +';
    }),
  },
  {
    id: 'm_news', slot: 'morning', type: 'routine', kicker: '07:20', title: 'Les infos du matin', icon: 'tv', cooldown: 4,
    mystery: 'Un flash info',
    text: () => 'Crise, inflation, canicule. Les notifications s’empilent sur ton écran.',
    weight: () => 0.6,
    left: c('Couper', (s) => (st(s, -3), 'Le silence. Un café. Le chant des oiseaux.')),
    right: c('Tout lire', (s) => (st(s, 3), cha(s, 0.5), 'Tu es incollable. Et un peu anxieux.')),
  },
  {
    id: 'm_mom', slot: 'morning', type: 'routine', kicker: 'Appel : Maman', title: 'Maman appelle', icon: 'heart', cooldown: 8,
    mystery: 'Un appel de famille',
    text: () => '« Tu manges bien au moins ? Tu viens dimanche ? »',
    weight: () => 0.6,
    left: c('Rappeler ce soir', (s) => (st(s, 1), 'Tu ne rappelleras pas.')),
    right: c('Décrocher', (s) => (addBlock(s, 'Appel de Maman', 0.25, 'social'), st(s, -4), '15 minutes de tendresse. Stress −')),
  },
  // ▸ SOIR
  {
    id: 'e_parents', slot: 'evening', type: 'routine', kicker: 'Dimanche', title: 'Dîner chez les parents', icon: 'home', cooldown: 10,
    mystery: 'Un rôti du dimanche',
    text: () => 'Rôti, questions sur ta vie amoureuse et restes emballés dans du papier alu.',
    weight: (s) => (isWeekend(s) ? 1.2 : 0),
    left: c('Décliner', (s) => (st(s, 1), 'Ta mère est déçue.')),
    right: c('Y aller', (s) => (addBlock(s, 'Dîner chez les parents', 3, 'social'), (s.meals += 1), (s.tupperware = Math.min(10, s.tupperware + 2)), st(s, -10), '−3h, repas gratuit et 2 tupperwares. Stress −')),
  },
  {
    id: 'e_sales', slot: 'evening', type: 'routine', kicker: 'Notification', title: 'Soldes privées', icon: 'bag', cooldown: 12,
    mystery: '−70 % jusqu’à minuit',
    text: () => '−70 % sur la marque que tu adores. Jusqu’à minuit seulement.',
    weight: () => 0.5,
    left: c('Fermer l’appli', () => 'Ton banquier te remercie.'),
    right: c('Craquer', (s) => (pay(s, 'Soldes', -290), (s.style = clamp(s.style + 5)), 'Trois colis arrivent jeudi. Style +')),
  },
  {
    id: 'e_volunteer', slot: 'evening', type: 'routine', kicker: 'Association du quartier', title: 'Bénévolat', icon: 'people', cooldown: 30,
    mystery: 'Une main tendue',
    text: () => 'L’asso du quartier cherche des bras pour la distribution alimentaire.',
    weight: () => 0.4,
    left: c('Pas ce soir', () => 'Une autre fois.'),
    right: c('Donner un coup de main', (s) => {
      addBlock(s, 'Bénévolat', 2, 'social');
      cha(s, 2);
      st(s, -6);
      schedule(s, 'csq_volunteer', 8, 'tu as aidé l’association du quartier');
      return '−2h. Un sentiment d’utilité rare.';
    }),
  },
  {
    id: 'e_insomnia', slot: 'evening', type: 'routine', kicker: '23:40', title: 'Insomnie', icon: 'moon', cooldown: 5,
    mystery: 'Le plafond à minuit',
    text: () => 'Impossible de dormir. Ton cerveau rejoue la journée en boucle.',
    weight: (s) => (s.stress > 60 ? 1.4 : 0),
    left: c('Tisane & lecture', (s) => (st(s, -5), 'Tu finis par sombrer.')),
    right: c('Scroller jusqu’à 2h', (s) => (addBlock(s, 'Scroll nocturne', 2, 'rest'), st(s, 2), '−2h de sommeil.')),
  },
  {
    id: 'e_crypto', slot: 'evening', type: 'routine', kicker: 'Repas de famille', title: 'Le cousin et la crypto', icon: 'coin', cooldown: 80,
    mystery: 'Un jeton qui monte',
    text: () => '« Mets 1 000 balles sur ce token, c’est la fusée ! » Ton cousin a une Rolex. Vraie ou fausse ?',
    weight: (s) => (s.money > 1500 && !s.eventSeen.e_crypto ? 0.4 : 0),
    left: c('Non merci', () => 'Ton cousin lève les yeux au ciel.'),
    right: c('Miser 1 000 €', (s) => {
      s.money -= 1000;
      schedule(s, 'csq_crypto', 4, 'tu as misé 1 000 € sur le token de ton cousin');
      return 'Les dés sont jetés.';
    }),
  },
  // ▸ RARES (~4 %)
  {
    id: 'r_lottery', slot: 'any', type: 'rare', kicker: 'Bureau de tabac', title: 'Le ticket gagnant', icon: 'coin', cooldown: 999,
    mystery: 'Un ticket à gratter',
    text: () => 'Le ticket que tu as gratté distraitement… affiche 2 500 €.',
    weight: () => 1,
    left: c('Tout placer', (s) => ((s.etf += 2500), sfx(s, 'cash'), '2 500 € qui travailleront pour toi.')),
    right: c('Fêter ça', (s) => ((s.money += 1800), net(s, 4), st(s, -10), sfx(s, 'cash'), 'Tournée générale ! +1 800 € restants.')),
  },
  {
    id: 'r_lisbon', slot: 'evening', type: 'rare', kicker: 'Vol de dernière minute', title: 'Une nuit à Lisbonne', icon: 'rocket', cooldown: 999,
    mystery: 'Une nuit à Lisbonne',
    text: () => 'Un aller-retour pour Lisbonne à 49 €, départ dans 3 heures. Tu as ton passeport sur toi.',
    weight: () => 1,
    left: c('Rester raisonnable', () => 'Le vol décolle sans toi.'),
    right: c('Partir', (s) => {
      pay(s, 'Lisbonne', -480);
      st(s, -30);
      net(s, 5);
      achieve(s, 'Une nuit à Lisbonne');
      if (!s.partner) schedule(s, 'csq_lisbon', 3, 'tu es parti sur un coup de tête à Lisbonne');
      return 'Fado, pastéis de nata et lever de soleil sur le Tage. Stress −−−';
    }),
  },
  {
    id: 'r_dog', slot: 'any', type: 'rare', kicker: 'Au coin de la rue', title: 'Un chien abandonné', icon: 'heart', cooldown: 999,
    mystery: 'Deux yeux tristes',
    text: () => 'Un petit chien attaché à un lampadaire, sans collier. Il te suit du regard.',
    weight: (s) => (!s.flags.dog ? 1 : 0),
    left: c('L’emmener à la SPA', (s) => (cha(s, 1), 'Il trouvera une famille. Sûrement.')),
    right: c('L’adopter', (s) => {
      s.flags.dog = 1;
      achieve(s, 'Meilleur ami');
      schedule(s, 'csq_dog', 10, 'tu as adopté Biscotte');
      return 'Bienvenue à Biscotte. Promenades quotidiennes : stress − et physique +.';
    }),
  },
  {
    id: 'r_friend', slot: 'any', type: 'rare', kicker: 'Retrouvailles', title: 'L’ami d’enfance', icon: 'people', cooldown: 999,
    mystery: 'Un visage du passé',
    text: () => 'Tom, ton voisin de pupitre en CM2, dirige une scale-up. « Rejoins-moi, j’ai besoin de gens de confiance. »',
    weight: (s) => (employed(s) ? 1 : 0),
    left: c('Rester où tu es', (s) => (net(s, 3), 'Vous vous promettez de garder contact.')),
    right: c('Le rejoindre', (s) => {
      s.salary = Math.round(s.salary * 1.15);
      st(s, 8);
      pivot(s, `À ${ageYears(s)} ans : tu as rejoint la scale-up de Tom.`, 4);
      return `Nouveau job, ${fmtMoney(s.salary)}/mois. L’aventure.`;
    }),
  },
  {
    id: 'r_tv', slot: 'any', type: 'rare', kicker: 'Production TV', title: 'Passage télé', icon: 'tv', cooldown: 999,
    mystery: 'Une caméra allumée',
    text: () => 'Une émission veut faire ton portrait : « Ces trentenaires qui réussissent ».',
    weight: (s) => (s.entrepreneur || s.network > 55 ? 1 : 0),
    left: c('Refuser', () => 'Pour vivre heureux, vivons cachés.'),
    right: c('Accepter', (s) => {
      net(s, 12);
      if (s.entrepreneur) s.bizRevenue *= 1.25;
      achieve(s, 'Quart d’heure de gloire');
      return '1,2 million de téléspectateurs. Réseau ++';
    }),
  },
  // ▸ CONSÉQUENCES
  {
    id: 'csq_atlas_refused', slot: 'work', type: 'consequence', kicker: 'Annonce interne', title: 'Atlas sans toi', icon: 'rocket', cooldown: 0,
    mystery: 'Le titan s’est levé',
    text: () => 'Atlas est un succès. Marc, qui l’a piloté, vient d’être promu.',
    weight: () => 0,
    left: c('Ruminer', (s) => (st(s, 8), 'Ça aurait pu être toi.')),
    right: c('Le féliciter', (s) => (net(s, 4), cha(s, 1), 'Marc s’en souviendra. Réseau +')),
  },
  {
    id: 'csq_atlas_done', slot: 'work', type: 'consequence', kicker: 'Comité de direction', title: 'Le verdict Atlas', icon: 'rocket', cooldown: 0,
    mystery: 'Le verdict',
    text: (s) => (avgPerf(s) > 0.6 ? 'Atlas est livré, dans les temps. La direction veut te voir.' : 'Atlas a pris du retard. La direction veut te voir.'),
    weight: () => 0,
    left: c('Rester modeste', (s) => {
      if (avgPerf(s) > 0.6) {
        s.careerXp += 15;
        pay(s, 'Prime Atlas', Math.round(s.salary * 1.2));
        return 'Prime exceptionnelle et réputation en béton.';
      }
      s.careerXp -= 8;
      return 'On te retire une partie du périmètre.';
    }),
    right: c('Réclamer une promo', (s) => {
      if (avgPerf(s) > 0.7 && s.careerLevel < 5) {
        s.careerLevel += 1;
        s.salary = Math.round(s.salary * 1.15);
        achieve(s, 'Promu sur le terrain');
        return `Promotion immédiate : ${fmtMoney(s.salary)}/mois !`;
      }
      st(s, 10);
      return '« On en reparlera. » Tu as trop tiré sur la corde.';
    }),
  },
  {
    id: 'csq_intern', slot: 'work', type: 'consequence', kicker: 'RH', title: 'Inès est embauchée', icon: 'user', cooldown: 0,
    mystery: 'Un CDI signé',
    text: () => 'Inès, ton ancienne stagiaire, signe son CDI. Elle dit à tout le monde que c’est grâce à toi.',
    weight: () => 0,
    left: c('Rester humble', (s) => (cha(s, 2), 'Charisme +')),
    right: c('L’inviter à déjeuner', (s) => (pay(s, 'Déjeuner', -30), net(s, 5), (s.careerXp += 4), 'Une alliée pour la vie. Réseau +')),
  },
  {
    id: 'csq_mistake', slot: 'work', type: 'consequence', kicker: 'Audit interne', title: 'L’erreur refait surface', icon: 'skull', cooldown: 0,
    mystery: 'Les logs ne mentent pas',
    text: () => 'L’audit a retrouvé les logs. L’outil n’y était pour rien.',
    weight: () => 0,
    left: c('Nier encore', (s) => {
      s.careerXp -= 18;
      st(s, 12);
      return 'Avertissement officiel dans ton dossier. Carrière −−';
    }),
    right: c('Avouer', (s) => ((s.careerXp -= 8), st(s, 6), 'Tu perds des points, mais pas la face.')),
  },
  {
    id: 'csq_ai', slot: 'work', type: 'consequence', kicker: 'Revue d’équipe', title: 'Distancé par l’IA', icon: 'laptop', cooldown: 0,
    mystery: 'La machine a gagné',
    text: () => 'Tes collègues livrent deux fois plus vite avec l’assistant IA. Ton manager le remarque.',
    weight: () => 0,
    left: c('Tant pis', (s) => ((s.careerXp -= 8), 'Tu restes à l’ancienne. Carrière −')),
    right: c('Rattraper ce soir', (s) => (addBlock(s, 'Autoformation IA', 1.5, 'career'), (s.careerXp += 4), en(s, -8), '−1h30, mais tu es à niveau.')),
  },
  {
    id: 'csq_crypto', slot: 'evening', type: 'consequence', kicker: 'Appli crypto', title: 'Le token du cousin', icon: 'chart', cooldown: 0,
    mystery: 'La fusée',
    text: () => 'Tu ouvres l’appli pour voir ce que vaut ta mise…',
    weight: () => 0,
    left: c('Ne pas regarder', () => 'L’ignorance est parfois une bénédiction.'),
    right: c('Regarder', (s) => {
      if (rng() < 0.22) {
        s.money += 3400;
        sfx(s, 'cash');
        return 'x3,4 ! Tu encaisses 3 400 €. Ton cousin avait raison.';
      }
      return 'Le token vaut… 37 €. Le cousin a changé de numéro.';
    }),
  },
  {
    id: 'csq_lisbon', slot: 'morning', type: 'consequence', kicker: 'SMS', title: 'Un message de Lisbonne', icon: 'phone', cooldown: 0,
    mystery: 'Un indicatif +351',
    text: () => '« C’était magique. Je suis à Paris le mois prochain… » La fille du bar de l’Alfama.',
    weight: () => 0,
    left: c('Garder le souvenir', () => 'Certaines histoires sont plus belles inachevées.'),
    right: c('Lui répondre', (s) => {
      s.candidate = { arch: 'fetarde', name: 'Lúcia' };
      return 'Lúcia attend un vrai rendez-vous.';
    }),
  },
  {
    id: 'csq_dog', slot: 'morning', type: 'consequence', kicker: 'Vétérinaire', title: 'Biscotte est malade', icon: 'stetho', cooldown: 0,
    mystery: 'Une truffe chaude',
    text: () => 'Biscotte ne mange plus depuis deux jours. Le vétérinaire parle d’une opération.',
    weight: () => 0,
    left: c('Opérer (400 €)', (s) => (pay(s, 'Vétérinaire', -400), st(s, -4), 'Biscotte remue la queue. Tout ira bien.')),
    right: c('Attendre', (s) => {
      if (chance(0.5)) return 'Fausse alerte. Biscotte va mieux.';
      st(s, 18);
      s.flags.dog = 0;
      return 'Biscotte s’est éteint dans la nuit. Ton appartement est trop silencieux.';
    }),
  },
  {
    id: 'csq_volunteer', slot: 'evening', type: 'consequence', kicker: 'Association', title: 'Un merci inattendu', icon: 'people', cooldown: 0,
    mystery: 'Une lettre manuscrite',
    text: () => 'L’asso te remet une lettre des familles aidées. La présidente connaît un DRH influent.',
    weight: () => 0,
    left: c('Garder la lettre', (s) => (st(s, -8), 'Tu la relis souvent.')),
    right: c('Rencontrer le DRH', (s) => (net(s, 8), (s.careerXp += 4), 'Un contact précieux. Réseau +')),
  },
  // ▸ PAQUETS (débloqués par l'Héritage)
  {
    id: 'p_couple_trip', slot: 'evening', type: 'routine', pack: 'couple', kicker: 'Vie à deux', title: 'Partir à deux', icon: 'heart', cooldown: 24,
    mystery: 'Deux billets',
    text: (s) => `${s.partner?.name} a trouvé une petite maison en Bretagne pour une semaine.`,
    weight: (s) => (s.partner ? 1 : 0),
    left: c('Reporter', (s) => (s.partner && (s.partner.relation = clamp(s.partner.relation - 10)), 'Elle range son téléphone, déçue.')),
    right: c('Réserver', (s) => {
      pay(s, 'Vacances en Bretagne', -1100);
      if (s.partner) s.partner.relation = clamp(s.partner.relation + 25);
      st(s, -20);
      return 'Crêpes, vent et fous rires. Relation ++';
    }),
  },
  {
    id: 'p_couple_baby', slot: 'evening', type: 'routine', pack: 'couple', kicker: 'Un soir sur le canapé', title: 'Et si on avait un enfant ?', icon: 'heart', cooldown: 60,
    mystery: 'Une question qui change tout',
    text: (s) => `${s.partner?.name} te regarde, sérieuse : « Je crois que je suis prête. »`,
    weight: (s) => (s.partner && s.partner.months >= 24 && !s.flags.child ? 1.2 : 0),
    left: c('Pas maintenant', (s) => (s.partner && (s.partner.relation = clamp(s.partner.relation - 15)), 'Silence. Elle comprend. Ou pas.')),
    right: c('Oui', (s) => {
      s.flags.child = s.day;
      if (s.partner) s.partner.relation = clamp(s.partner.relation + 30);
      st(s, 10);
      achieve(s, 'Parent');
      pivot(s, `À ${ageYears(s)} ans : la naissance de votre enfant.`, 6);
      return 'Neuf mois plus tard : une petite Alma. Dépenses +450 €/mois, cœur immense.';
    }),
  },
  {
    id: 'p_biz_angel', slot: 'work', type: 'routine', pack: 'entrepreneur', kicker: 'Levée de fonds', title: 'Un business angel', icon: 'rocket', cooldown: 40,
    mystery: 'Un chèque à six chiffres',
    text: () => 'Un investisseur propose 200 000 € contre 25 % de ta boîte.',
    weight: (s) => (s.entrepreneur ? 1 : 0),
    left: c('Garder 100 %', (s) => (st(s, 4), 'Indépendant, mais à la force du poignet.')),
    right: c('Lever', (s) => {
      s.bizRevenue *= 1.45;
      s.flags.dilution = 1;
      pivot(s, `À ${ageYears(s)} ans : la levée de fonds.`, 4);
      return 'Croissance accélérée. Tu ne décides plus seul.';
    }),
  },
  {
    id: 'p_biz_incubator', slot: 'evening', type: 'routine', pack: 'entrepreneur', kicker: 'Appel à candidatures', title: 'L’incubateur', icon: 'grad', cooldown: 40,
    mystery: 'Un dossier à rendre',
    text: () => 'Le meilleur incubateur de la ville ouvre ses candidatures. Dossier à rendre ce soir.',
    weight: (s) => (!s.entrepreneur && s.sideProject >= 20 && s.sideProject < 100 ? 1 : 0),
    left: c('Pas prêt', () => 'L’année prochaine, peut-être.'),
    right: c('Candidater', (s) => {
      addBlock(s, 'Dossier incubateur', 2, 'career');
      s.sideProject = Math.min(100, s.sideProject + 18);
      return '−2h. Retenu ! Projet +18 %.';
    }),
  },
  {
    id: 'p_expat', slot: 'work', type: 'routine', pack: 'expat', kicker: 'Mobilité internationale', title: 'Un poste à Montréal', icon: 'rocket', cooldown: 999,
    mystery: 'Un fuseau horaire de différence',
    text: () => 'Ta boîte cherche quelqu’un pour ouvrir le bureau de Montréal. +30 %, tout à reconstruire.',
    weight: (s) => (employed(s) && ageYears(s) < 42 && !s.flags.expat ? 1 : 0),
    left: c('Rester', () => 'Paris, c’est chez toi.'),
    right: c('Partir', (s) => {
      s.flags.expat = 1;
      s.salary = Math.round(s.salary * 1.3);
      s.network = 12;
      if (s.partner) s.partner.relation = clamp(s.partner.relation - 30);
      achieve(s, 'Expatrié');
      pivot(s, `À ${ageYears(s)} ans : le départ pour Montréal.`, 6);
      return `Nouvelle vie à Montréal : ${fmtMoney(s.salary)}/mois, réseau à reconstruire.`;
    }),
  },
  {
    id: 'p_expat_poutine', slot: 'evening', type: 'routine', pack: 'expat', kicker: 'Montréal', title: 'Le mal du pays', icon: 'home', cooldown: 20,
    mystery: 'Une baguette introuvable',
    text: () => 'Il fait −22°. Tu rêves d’un vrai croissant et de tes amis.',
    weight: (s) => (s.flags.expat ? 1 : 0),
    left: c('Appeler la France', (s) => (st(s, -5), 'Le décalage horaire complique tout, mais ça fait du bien.')),
    right: c('S’intégrer', (s) => (addBlock(s, 'Soirée québécoise', 3, 'social'), net(s, 7), 'Poutine et hockey. Réseau +')),
  },
];

export const DECK: Card[] = [...fromEvents, ...NEW];
export const CARD_MAP: Record<string, Card> = Object.fromEntries(DECK.map((c2) => [c2.id, c2]));
export const INTRO = EVENTS.find((e) => e.id === 'intro')!;

const SLOT_P: Record<Slot, number> = { morning: 0.14, commute: 0.18, work: 0.55, evening: 0.12, any: 0 };

function eligible(s: GameState, card: Card, slot: Slot) {
  if (card.type === 'consequence') return false;
  if (card.slot !== slot && card.slot !== 'any') return false;
  if (card.pack && !s.packs.includes(card.pack)) return false;
  if (card.weight(s) <= 0) return false;
  const last = s.eventSeen[card.id];
  return last === undefined || s.day - last >= card.cooldown;
}

/** Tire une carte pour un emplacement. Les conséquences dues passent en priorité. */
export function drawCard(s: GameState, slot: Slot): { id: string; reminder?: string } | null {
  const due = s.consequences.findIndex((q) => q.due <= s.day && (CARD_MAP[q.card]?.slot === slot || CARD_MAP[q.card]?.slot === 'any'));
  if (due >= 0) {
    const q = s.consequences.splice(due, 1)[0];
    const months = s.day - q.from;
    return { id: q.card, reminder: `Il y a ${months} mois, ${q.origin}…` };
  }
  if (s.day < 1) return null;
  // carte rare
  if (rng() < 0.04) {
    const rares = DECK.filter((c2) => c2.type === 'rare' && eligible(s, c2, slot));
    if (rares.length) return { id: pick(rares).id };
  }
  if (rng() > SLOT_P[slot]) return null;
  const pool = DECK.filter((c2) => c2.type !== 'rare' && eligible(s, c2, slot));
  const total = pool.reduce((a, c2) => a + c2.weight(s), 0);
  if (!total) return null;
  let r = rng() * total;
  for (const c2 of pool) {
    r -= c2.weight(s);
    if (r <= 0) return { id: c2.id };
  }
  return { id: pool[pool.length - 1].id };
}

export function cardFor(id: string): EventDef | null {
  if (id === 'intro') return INTRO;
  return CARD_MAP[id] ?? null;
}

export function cardDecision(s: GameState, id: string, loc: string, reminder?: string): Decision | null {
  const card = cardFor(id);
  if (!card) return null;
  const L = getChoice(s, card, 'left');
  const R = getChoice(s, card, 'right');
  const meta = CARD_MAP[id];
  return {
    id: `card:${id}`,
    kind: 'card',
    title: card.title,
    text: card.text(s),
    kicker: card.kicker,
    icon: card.icon,
    loc,
    cardId: id,
    reminder,
    rare: meta?.type === 'rare',
    urgent: meta?.urgent ? { seconds: meta.urgent.seconds, fallback: meta.urgent.fallback === 'left' ? 'L' : 'R' } : undefined,
    options: [
      { id: 'L', label: L.label, icon: 'left' },
      { id: 'R', label: R.label, icon: 'right' },
    ],
  };
}

export function resolveCard(s: GameState, id: string, side: 'L' | 'R'): string {
  const card = cardFor(id);
  if (!card) return '';
  s.eventSeen[id] = s.day;
  if (!s.seenCards.includes(id)) s.seenCards.push(id);
  const out = getChoice(s, card, side === 'L' ? 'left' : 'right').apply(s);
  log(s, `${card.title} — ${out}`);
  toast(s, out);
  sfx(s, 'swoosh');
  if (s.energy <= 0) s.energy = 1;
  return out;
}

export const housingLabel = (s: GameState) => HOUSING[s.housing].label;
