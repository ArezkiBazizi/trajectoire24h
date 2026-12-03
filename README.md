# 24H — La Trajectoire

Simulateur de vie minimaliste et sans pitié. Expo SDK 58 · TypeScript · jouable dans **Expo Go** sur iPhone.

## Lancer sur ton iPhone

1. Installe **Node.js 20+** sur ton ordinateur et **Expo Go** sur ton iPhone (App Store).
2. Dans ce dossier :
   ```bash
   npm install
   npx expo start
   ```
3. Scanne le QR code avec l'appareil photo de l'iPhone → ça s'ouvre dans Expo Go.
   (iPhone et ordinateur sur le même Wi-Fi. Sinon : `npx expo start --tunnel`.)

Bonus : `npx expo start --web` pour jouer dans le navigateur.

## Comment ça se joue

- **1 journée jouée = 1 mois de vie.** 12 journées = 1 an. De 25 à 65 ans (480 journées), si ton cœur tient.
- **La Roue des 24h** commence à 07:00. Chaque action mange une part du cercle. Quand tu appuies sur **Dormir**, tout ce qui reste devient du sommeil. Moins de 6h → productivité et attirance en chute le lendemain, et tu perds des jours de vie.
- **Bilan du mois** à chaque nuit : salaire, loyer, transport, repas (un repas quotidien = 30 repas dans le mois), sorties, formations. Découvert = stress massif + agios. Sous −25 000 € : faillite.
- **Jauges** : Énergie (0 = burn-out, 3 mois d'arrêt), Stress (100 = burn-out), Physique, Crédit social, Statut pro, Attirance / Relation.
- **Espérance de vie invisible** : fast-food, nuits courtes et stress chronique la grignotent ; sport et cuisine maison la rallongent. Un bilan de santé peut te la révéler.
- **Menu « Vie »** : déménager (banlieue / T2 proche / loft), acheter son logement à crédit, vélo / scooter / voiture, placer en ETF, formations, lancer sa boîte, couple, journal.
- **Événements façon Reigns** : glisse la carte à gauche ou à droite (grève, panne, ex, contrôle fiscal, débauchage, krach, plan social…).
- **Héritage** final = patrimoine + carrière + vie à deux + longévité + accomplissements, et un archétype de vie.

## Structure

```
App.tsx                    écran principal, sauvegarde, sons
src/engine/constants.ts    tout l'équilibrage (loyers, véhicules, salaires, formations, partenaires)
src/engine/state.ts        état du jeu + calculs dérivés
src/engine/actions.ts      le deck d'actions quotidiennes
src/engine/day.ts          fin de journée, bilan mensuel, burn-out, héritage
src/engine/events.ts       cartes d'événements
src/engine/life.ts         décisions du menu Vie
src/components/            roue, HUD, cartes, décors pixel-art (SVG), écrans
assets/sounds/             effets sonores générés (tic-tac, cœur, notif bancaire, moteur…)
```

Le moteur (`src/engine`) est en TypeScript pur, sans dépendance React : facile à tester ou rééquilibrer.
