import { rng } from './rng';
import { HOUSING, PARTNERS, PartnerArch, SALARY_CAPS } from './constants';
import {
  GameState,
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
  sfx,
  socialScore,
  toast,
} from './state';

export interface Choice {
  label: string;
  apply: (s: GameState) => string; // texte de conséquence
}

export interface EventDef {
  id: string;
  kicker: string; // petit libellé au-dessus
  title: string;
  icon: string;
  text: (s: GameState) => string;
  weight: (s: GameState) => number;
  cooldown: number; // en jours
  left: Choice | ((s: GameState) => Choice);
  right: Choice | ((s: GameState) => Choice);
}

const st = (s: GameState, d: number) => (s.stress = clamp(s.stress + d));
const en = (s: GameState, d: number) => (s.energy = clamp(s.energy + d, 0, s.energyMax));
const pay = (s: GameState, label: string, amount: number) => s.extraCost.push({ label, amount });
const avgPerf = (s: GameState) => (s.perfCount ? s.perfSum / s.perfCount : 0.6);

export const EVENTS: EventDef[] = [
  {
    id: 'intro',
    kicker: 'Jour 1',
    title: 'Premier CDI',
    icon: 'briefcase',
    text: () =>
      '25 ans. 2 200 € net, un studio à 55 minutes du bureau et 1 500 € d’épargne. Le métro va te voler 2h par jour. Chaque minute compte. Comment tu abordes ce premier jour ?',
    weight: () => 0,
    cooldown: 9999,
    left: { label: 'Rester discret', apply: (s) => (en(s, 6), 'Tu observes. +Énergie') },
    right: {
      label: 'Impressionner',
      apply: (s) => {
        s.careerXp += 6;
        st(s, 6);
        return 'Ton manager a retenu ton prénom. +Carrière, +Stress';
      },
    },
  },
  {
    id: 'burnout',
    kicker: 'Arrêt maladie',
    title: 'Burn-out',
    icon: 'skull',
    text: () =>
      'Ton corps a dit stop. Trois mois à fixer le plafond, frais médicaux, carrière en pause. Tes années de vie en ont pris un coup. Il faut repartir — autrement ?',
    weight: () => 0,
    cooldown: 0,
    left: { label: 'Ralentir', apply: (s) => (st(s, -10), 'Tu te promets d’écouter ton corps. Stress −') },
    right: {
      label: 'Revenir plus fort',
      apply: (s) => {
        s.careerXp += 6;
        return 'Tu rattrapes le retard. Carrière +';
      },
    },
  },
  {
    id: 'accident',
    kicker: 'Sur la route',
    title: 'La portière',
    icon: 'scooter',
    text: () => 'Une portière s’ouvre sans prévenir. Tu glisses sur 10 mètres. Le scooter est en vrac, ton épaule aussi.',
    weight: () => 0,
    cooldown: 0,
    left: {
      label: 'Urgences',
      apply: (s) => {
        pay(s, 'Urgences & réparations', -1300);
        addLife(s, -15, 'accident');
        en(s, -25);
        s.physique = clamp(s.physique - 3);
        s.vehicleBroken = 3;
        return 'Clavicule fêlée. −1 300 €, scooter immobilisé 3 jours.';
      },
    },
    right: {
      label: 'Ça va, je repars',
      apply: (s) => {
        s.vehicleBroken = 3;
        if (chance(0.45)) {
          pay(s, 'Complications médicales', -2600);
          addLife(s, -80, 'accident');
          en(s, -35);
          return 'Mauvaise idée. Hématome interne. −2 600 € et des années de vie.';
        }
        st(s, 10);
        return 'Tu serres les dents. Stress +';
      },
    },
  },
  {
    id: 'strike',
    kicker: 'Transports',
    title: 'Grève générale',
    icon: 'train',
    text: () => 'Préavis de grève : un métro sur trois. Le quai déborde déjà.',
    weight: (s) => (s.employed && !s.entrepreneur && (s.vehicle === 'metro' || s.vehicleBroken > 0) && !isWeekend(s) ? 1.2 : 0),
    cooldown: 20,
    left: {
      label: 'Télétravail',
      apply: (s) => {
        s.done.push('telework');
        return 'Pas de trajet aujourd’hui, mais ton manager aime voir les têtes.';
      },
    },
    right: {
      label: 'Y aller quand même',
      apply: (s) => {
        s.strikeDays = 1;
        s.careerXp += 3;
        return 'Trajet doublé aujourd’hui. Carrière + pour la motivation.';
      },
    },
  },
  {
    id: 'breakdown',
    kicker: 'Mécanique',
    title: 'Panne',
    icon: 'wrench',
    text: (s) => `Ton ${s.vehicle === 'scooter' ? 'scooter' : 'véhicule'} refuse de démarrer. Le garagiste parle d’embrayage.`,
    weight: (s) => (s.vehicle === 'scooter' || s.vehicle === 'voiture' ? 1 : 0),
    cooldown: 15,
    left: {
      label: 'Laisser traîner',
      apply: (s) => {
        s.vehicleBroken = 4;
        return 'Retour au métro pendant 4 jours.';
      },
    },
    right: (s) => {
      const cost = s.vehicle === 'voiture' ? 1100 : 450;
      return {
        label: `Réparer (${fmtMoney(cost)})`,
        apply: (g) => {
          pay(g, 'Garagiste', -cost);
          return 'Réparé pour demain matin.';
        },
      };
    },
  },
  {
    id: 'invest_friend',
    kicker: 'Opportunité',
    title: 'La startup de Max',
    icon: 'rocket',
    text: () => 'Ton pote Max lève des fonds pour sa startup de vélos-cargos. Ticket d’entrée : 3 000 €. “Ça va x5, crois-moi.”',
    weight: (s) => (s.money > 3000 ? 0.8 : 0),
    cooldown: 60,
    left: { label: 'Décliner', apply: () => 'Max fait la tête. Le temps dira qui avait raison.' },
    right: {
      label: 'Investir 3 000 €',
      apply: (s) => {
        s.money -= 3000;
        if (chance(0.27)) {
          s.money += 15000;
          sfx(s, 'cash');
          log(s, 'La startup de Max rachetée : +15 000 €.');
          return 'Rachat par un géant du secteur : tu récupères 15 000 € !';
        }
        log(s, 'La startup de Max a coulé. −3 000 €.');
        return 'Liquidation judiciaire 8 mois plus tard. Les 3 000 € sont partis.';
      },
    },
  },
  {
    id: 'ex',
    kicker: '23:47 · Message',
    title: 'Ton ex',
    icon: 'phone',
    text: (s) =>
      s.partner
        ? `“Tu me manques…” Ton ex refait surface. ${s.partner.name} dort à côté.`
        : '“On se boit un verre ? Pour le bon vieux temps.” Ton ex refait surface.',
    weight: () => 0.7,
    cooldown: 40,
    left: { label: 'Ignorer', apply: (s) => (st(s, -2), 'Tu ranges ton téléphone. Sage.') },
    right: (s) =>
      s.partner
        ? {
            label: 'Répondre',
            apply: (g) => {
              if (g.partner && chance(0.55)) {
                g.partner.relation = clamp(g.partner.relation - 40);
                st(g, 14);
                return `${g.partner.name} a vu la notif. Ambiance glaciale. Relation −40`;
              }
              g.charisma = clamp(g.charisma + 2);
              return 'Quelques messages nostalgiques, rien de plus.';
            },
          }
        : {
            label: 'Y aller',
            apply: (g) => {
              const arch: PartnerArch = pick(['carrieriste', 'sportive', 'fetarde']);
              g.candidate = { arch, name: pick(PARTNERS[arch].names) };
              return `L’étincelle est là. ${g.candidate.name} attend un vrai rendez-vous.`;
            },
          },
  },
  {
    id: 'tax',
    kicker: 'Courrier recommandé',
    title: 'Contrôle fiscal',
    icon: 'mail',
    text: () => 'L’administration fiscale relève une “incohérence” dans ta déclaration de l’an dernier.',
    weight: (s) => (s.money > 2000 ? 0.5 : 0),
    cooldown: 60,
    left: {
      label: 'Payer sans discuter',
      apply: (s) => {
        const amt = Math.max(300, Math.round(s.money * 0.06));
        pay(s, 'Redressement fiscal', -amt);
        return `Tu règles ${fmtMoney(amt)}. Rideau.`;
      },
    },
    right: {
      label: 'Contester',
      apply: (s) => {
        st(s, 12);
        if (chance(0.55)) return 'Dossier classé. Mais quelles nuits blanches… Stress +';
        const amt = Math.max(600, Math.round(s.money * 0.12));
        pay(s, 'Redressement + pénalités', -amt);
        st(s, 8);
        return `Perdu. ${fmtMoney(amt)} avec pénalités.`;
      },
    },
  },
  {
    id: 'headhunter',
    kicker: 'LinkedIn',
    title: 'Débauchage',
    icon: 'target',
    text: (s) => `Un chasseur de têtes te propose un poste concurrent : +22 % (${fmtMoney(Math.round(s.salary * 1.22))}/mois). Ambiance réputée toxique.`,
    weight: (s) => (s.employed && !s.entrepreneur && s.careerLevel >= 1 ? 0.7 : 0),
    cooldown: 30,
    left: { label: 'Rester fidèle', apply: (s) => ((s.careerXp += 6), 'Ton manager l’apprend. Il apprécie. Carrière +') },
    right: {
      label: 'Signer',
      apply: (s) => {
        s.salary = Math.round(Math.min(SALARY_CAPS[s.careerLevel] * 1.1, s.salary * 1.22));
        st(s, 14);
        s.perfSum = 0;
        s.perfCount = 0;
        sfx(s, 'cash');
        log(s, `Débauché : ${Math.round(s.salary)} €/mois.`);
        return 'Nouveau badge, nouveau salaire, nouvelle pression. Stress +';
      },
    },
  },
  {
    id: 'flood',
    kicker: '06:12',
    title: 'Dégât des eaux',
    icon: 'drop',
    text: () => 'Le voisin du dessus a laissé couler son bain. Ton plafond goutte sur ton lit.',
    weight: () => 0.5,
    cooldown: 50,
    left: { label: 'Payer l’artisan', apply: (s) => (pay(s, 'Dégât des eaux', -650), '−650 €, problème réglé en 48h.') },
    right: {
      label: 'Batailler avec l’assurance',
      apply: (s) => {
        st(s, 9);
        en(s, -8);
        if (chance(0.5)) return 'L’assurance couvre tout. Mais que de paperasse.';
        pay(s, 'Dégât des eaux (aggravé)', -950);
        return 'Refus de prise en charge. Le dégât s’est étendu : −950 €.';
      },
    },
  },
  {
    id: 'wedding',
    kicker: 'Faire-part',
    title: 'Le mariage de Sam',
    icon: 'ring',
    text: () => 'Ton meilleur pote se marie dans le Périgord. Hôtel, costume, cadeau… et tout le monde sera là.',
    weight: () => 0.6,
    cooldown: 40,
    left: { label: 'Trouver une excuse', apply: (s) => ((s.network = clamp(s.network - 6)), 'Sam est déçu. Réseau −') },
    right: {
      label: 'Y aller',
      apply: (s) => {
        pay(s, 'Mariage de Sam', -480);
        s.network = clamp(s.network + 8);
        s.charisma = clamp(s.charisma + 2);
        st(s, -6);
        return 'Discours mémorable. Réseau +, Charisme +';
      },
    },
  },
  {
    id: 'checkup',
    kicker: 'Médecine du travail',
    title: 'Bilan de santé',
    icon: 'stetho',
    text: () => 'Prise de sang, tension, questions gênantes sur ton hygiène de vie. Le médecin a les résultats.',
    weight: (s) => (ageYears(s) >= 28 ? 0.45 + (s.stress > 70 ? 0.5 : 0) : 0),
    cooldown: 36,
    left: { label: 'Pas le temps', apply: () => 'Tu ne sauras pas. Pour l’instant.' },
    right: {
      label: 'Voir les résultats',
      apply: (s) => {
        const yrs = Math.round(s.lifeExpDays / 365 + (rng() * 4 - 2));
        s.revealedLife = yrs;
        return `Le médecin estime ton espérance de vie autour de ${yrs} ans. ${yrs < 78 ? 'Il fronce les sourcils.' : 'Il a l’air satisfait.'}`;
      },
    },
  },
  {
    id: 'crash',
    kicker: 'Marchés',
    title: 'Krach boursier',
    icon: 'chartdown',
    text: (s) => `Les indices plongent de 28 % en une semaine. Ton portefeuille vaut ${fmtMoney(Math.round(s.etf * 0.72))}. Panique sur les réseaux.`,
    weight: (s) => (s.etf > 3000 ? 0.45 : 0),
    cooldown: 60,
    left: {
      label: 'Tout vendre',
      apply: (s) => {
        s.money += s.etf * 0.72;
        s.etf = 0;
        return 'Tu sécurises ce qui reste. Perte réalisée.';
      },
    },
    right: {
      label: 'Tenir bon',
      apply: (s) => {
        s.etf *= 0.72;
        st(s, 8);
        return 'Mains de diamant. Les marchés finissent toujours par remonter… non ?';
      },
    },
  },
  {
    id: 'heritage_aunt',
    kicker: 'Notaire',
    title: 'Tante Odile',
    icon: 'mail',
    text: () => 'Ta grand-tante Odile, que tu as vue trois fois, t’a couché sur son testament : 8 000 €.',
    weight: (s) => (ageYears(s) >= 30 && !s.eventSeen.heritage_aunt ? 0.25 : 0),
    cooldown: 9999,
    left: {
      label: 'Tout placer',
      apply: (s) => {
        s.etf += 8000;
        sfx(s, 'cash');
        return '8 000 € placés en ETF. Odile serait fière.';
      },
    },
    right: {
      label: 'Se faire plaisir',
      apply: (s) => {
        s.money += 5000;
        s.style = clamp(s.style + 12);
        st(s, -12);
        sfx(s, 'cash');
        return 'Montre, costume, week-end à Lisbonne. +5 000 € restants, Style ++';
      },
    },
  },
  {
    id: 'afterwork',
    kicker: '18:30 · Slack',
    title: 'Afterwork improvisé',
    icon: 'beer',
    text: () => 'L’équipe descend au bar d’en face. “Allez, un seul verre !” Ton manager y sera.',
    weight: (s) => (s.employed && !s.entrepreneur && !isWeekend(s) ? 0.8 : 0),
    cooldown: 8,
    left: { label: 'Rentrer', apply: () => 'Tu files. Ton temps t’appartient.' },
    right: {
      label: 'Un seul verre',
      apply: (s) => {
        addBlock(s, 'Afterwork', 2, 'social');
        pay(s, 'Afterwork', -35);
        s.network = clamp(s.network + 4);
        s.careerXp += 3;
        en(s, -6);
        return 'Ce n’était pas un seul verre. −2h, Réseau +, Carrière +';
      },
    },
  },
  {
    id: 'layoff',
    kicker: 'Réunion 15 min',
    title: 'Plan social',
    icon: 'door',
    text: () => 'La direction annonce une “réorganisation”. Ton poste est sur la liste. Les RH te proposent un départ négocié.',
    weight: (s) => (s.employed && !s.entrepreneur ? (avgPerf(s) < 0.55 ? 0.6 : 0.15) : 0),
    cooldown: 80,
    left: {
      label: 'Négocier un départ',
      apply: (s) => {
        const amt = Math.round(s.salary * 4);
        s.money += amt;
        s.employed = false;
        s.unemployedMonths = 0;
        s.cert = null;
        sfx(s, 'cash');
        log(s, `Rupture conventionnelle : +${amt} €.`);
        return `${fmtMoney(amt)} d’indemnités. Chômage. Liberté ?`;
      },
    },
    right: {
      label: 'Se battre',
      apply: (s) => {
        st(s, 15);
        if (avgPerf(s) > 0.62 || chance(0.35)) return 'Tes résultats parlent pour toi. Poste sauvé. Stress +';
        s.employed = false;
        s.unemployedMonths = 0;
        s.cert = null;
        log(s, 'Licencié économique.');
        return 'Licencié sans prime. Il fallait négocier.';
      },
    },
  },
  {
    id: 'loan',
    kicker: 'Message',
    title: 'Un service',
    icon: 'coin',
    text: () => '“Frérot, j’ai besoin de 1 000 € pour finir le mois. Je te rends tout en mars, promis.”',
    weight: (s) => (s.money > 1500 ? 0.5 : 0),
    cooldown: 50,
    left: { label: 'Refuser', apply: (s) => ((s.network = clamp(s.network - 4)), 'Silence radio depuis. Réseau −') },
    right: {
      label: 'Prêter',
      apply: (s) => {
        if (chance(0.6)) {
          s.network = clamp(s.network + 4);
          return 'Il t’a tout rendu, avec un resto en bonus. Réseau +';
        }
        s.money -= 1000;
        return 'Tu ne reverras jamais ces 1 000 €.';
      },
    },
  },
  {
    id: 'neighbor',
    kicker: '01:30',
    title: 'Le voisin DJ',
    icon: 'music',
    text: () => 'Basses à fond à travers la cloison. Pour la troisième fois cette semaine.',
    weight: (s) => (s.housing === 'banlieue' ? 0.6 : 0.15),
    cooldown: 20,
    left: { label: 'Boules Quies', apply: (s) => (en(s, -10), 'Nuit hachée. Énergie −') },
    right: {
      label: 'Aller frapper',
      apply: (s) => {
        st(s, 6);
        if (chance(0.5)) {
          s.network = clamp(s.network + 3);
          return 'Il s’excuse et t’invite à sa prochaine soirée. Réseau +';
        }
        en(s, -12);
        return 'Il monte le son. Nuit blanche.';
      },
    },
  },
  {
    id: 'freelance',
    kicker: 'Opportunité',
    title: 'Mission express',
    icon: 'laptop',
    text: (s) =>
      `${s.partner?.arch === 'fetarde' ? `Un ami de ${s.partner.name}` : 'Un contact'} a besoin de toi ce soir pour une mission urgente : 1 800 €, à rendre avant minuit.`,
    weight: (s) => (s.partner?.arch === 'fetarde' ? 1 : 0) + (socialScore(s) > 50 ? 0.5 : 0),
    cooldown: 15,
    left: { label: 'Décliner', apply: () => 'Tu laisses passer.' },
    right: {
      label: 'Accepter',
      apply: (s) => {
        addBlock(s, 'Mission freelance', 3, 'career');
        pay(s, 'Mission freelance', 1800);
        en(s, -15);
        st(s, 8);
        s.careerXp += 4;
        return '−3h ce soir, +1 800 € à la fin du mois.';
      },
    },
  },
  {
    id: 'flu',
    kicker: '07:00',
    title: 'Grippe',
    icon: 'thermo',
    text: () => '39,2°. Tout ton corps proteste.',
    weight: (s) => 0.4 + (s.tired ? 0.6 : 0) + (s.physique < 35 ? 0.4 : 0),
    cooldown: 25,
    left: {
      label: 'Rester au lit',
      apply: (s) => {
        s.done.push('sick');
        addBlock(s, 'Malade au lit', 6, 'rest');
        en(s, 20);
        return 'Arrêt d’une journée. −6h, Énergie +';
      },
    },
    right: {
      label: 'Serrer les dents',
      apply: (s) => {
        en(s, -22);
        addLife(s, -5, 'maladie');
        return 'Doliprane et café. Énergie −−';
      },
    },
  },
  {
    id: 'cohab',
    kicker: 'Dimanche matin',
    title: 'Emménager ensemble ?',
    icon: 'key',
    text: (s) => `${s.partner?.name} te regarde : “Et si on prenait un appart à deux ?” Loyer partagé, liberté réduite.`,
    weight: (s) => (s.partner && s.partner.months >= 10 && s.partner.relation >= 60 && !s.eventSeen.cohabiting ? 1.5 : 0),
    cooldown: 20,
    left: {
      label: 'Pas encore',
      apply: (s) => {
        if (s.partner) s.partner.relation = clamp(s.partner.relation - 18);
        return 'Elle encaisse. Relation −18';
      },
    },
    right: {
      label: 'Oui !',
      apply: (s) => {
        s.eventSeen.cohabiting = 1;
        if (s.partner) s.partner.relation = clamp(s.partner.relation + 20);
        achieve(s, 'Sous le même toit');
        return 'Logement partagé : −40 % sur le loyer. Relation ++';
      },
    },
  },
  {
    id: 'biz_fail',
    kicker: 'Expert-comptable',
    title: 'Trésorerie à sec',
    icon: 'chartdown',
    text: () => 'Ta boîte ne couvre plus ses charges. Ton comptable te conseille de fermer avant que ça ne coûte plus cher.',
    weight: () => 0,
    cooldown: 0,
    left: {
      label: 'Fermer la boîte',
      apply: (s) => {
        s.entrepreneur = false;
        s.employed = false;
        s.unemployedMonths = 0;
        s.bizRevenue = 0;
        s.sideProject = 0;
        log(s, 'Liquidation de ta boîte.');
        return 'Rideau. Retour à la case recherche d’emploi.';
      },
    },
    right: {
      label: 'Tout miser',
      apply: (s) => {
        s.money -= 4000;
        s.bizRevenue *= 1.6;
        st(s, 18);
        return 'Tu réinjectes 4 000 € perso. Pivot désespéré. Stress ++';
      },
    },
  },
  {
    id: 'promo_bonus',
    kicker: 'Fin de trimestre',
    title: 'Prime exceptionnelle',
    icon: 'coin',
    text: (s) => `Tes résultats ont été remarqués. Prime de ${fmtMoney(Math.round(s.salary * 0.8))}.`,
    weight: (s) => (s.employed && !s.entrepreneur && avgPerf(s) > 0.72 ? 0.6 : 0),
    cooldown: 24,
    left: {
      label: 'Placer',
      apply: (s) => {
        s.etf += Math.round(s.salary * 0.8);
        sfx(s, 'cash');
        return 'Directement sur le portefeuille ETF.';
      },
    },
    right: {
      label: 'Encaisser',
      apply: (s) => {
        s.money += Math.round(s.salary * 0.8);
        sfx(s, 'cash');
        return 'Le compte courant respire.';
      },
    },
  },
  {
    id: 'rent_up',
    kicker: 'Courrier du proprio',
    title: 'Révision du bail',
    icon: 'key',
    text: (s) => `Ton propriétaire vend. Soit tu pars, soit tu paies 3 mois de “frais” pour rester. (${fmtMoney(HOUSING[s.housing].rent * 3)})`,
    weight: (s) => (!s.owner && s.housing !== 'banlieue' ? 0.25 : 0),
    cooldown: 80,
    left: {
      label: 'Payer pour rester',
      apply: (s) => {
        pay(s, 'Arrangement propriétaire', -HOUSING[s.housing].rent * 3);
        return 'Tu gardes ton nid. Cher payé.';
      },
    },
    right: {
      label: 'Déménager en banlieue',
      apply: (s) => {
        s.housing = 'banlieue';
        pay(s, 'Déménagement', -500);
        st(s, 10);
        return 'Retour au studio excentré. Trajets longs.';
      },
    },
  },
];

export const EVENT_MAP: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]));

export function getChoice(s: GameState, e: EventDef, side: 'left' | 'right'): Choice {
  const c = e[side];
  return typeof c === 'function' ? c(s) : c;
}

export function rollEvent(s: GameState): string | null {
  if (s.day < 2) return null;
  if (!chance(0.32)) return null;
  const pool = EVENTS.filter((e) => {
    const w = e.weight(s);
    if (w <= 0) return false;
    const last = s.eventSeen[e.id];
    return last === undefined || s.day - last >= e.cooldown;
  });
  const total = pool.reduce((a, e) => a + e.weight(s), 0);
  if (!total) return null;
  let r = rng() * total;
  for (const e of pool) {
    r -= e.weight(s);
    if (r <= 0) return e.id;
  }
  return pool[pool.length - 1].id;
}

export function resolveEvent(s: GameState, side: 'left' | 'right'): string {
  const id = s.pendingEvent;
  if (!id) return '';
  const e = EVENT_MAP[id];
  s.pendingEvent = null;
  if (!e) return '';
  s.eventSeen[id] = s.day;
  const out = getChoice(s, e, side).apply(s);
  log(s, `${e.title} — ${out}`);
  toast(s, out);
  sfx(s, 'swoosh');
  if (s.energy <= 0) s.energy = 1;
  return out;
}
