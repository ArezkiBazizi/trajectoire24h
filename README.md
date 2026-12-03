# 24H — La Trajectoire

Simulateur de vie en pixel-art. Expo SDK 58 · TypeScript · jouable dans **Expo Go** sur iPhone.

## Lancer sur ton iPhone

1. Installe **Node.js 20+** sur ton ordinateur et **Expo Go** sur ton iPhone (App Store).
2. Dans ce dossier :
   ```bash
   npm install
   npx expo start
   ```
3. Scanne le QR code avec l'appareil photo de l'iPhone : le jeu s'ouvre dans Expo Go.
   (iPhone et ordinateur sur le même Wi-Fi, sinon `npx expo start --tunnel`.)

`npm test` lance les tests du moteur. `npx expo start --web` permet de jouer dans le navigateur.

## Comment se joue une journée

- **1 journée = 1 mois de vie**, de 25 à 65 ans, si ton corps tient.
- Tu te **réveilles dans ton lit**, le réveil sonne, puis le personnage vit sa journée tout seul :
  salle de bain → cuisine → rue → métro ou route → open-space → retour → salon → lit.
- Aux **moments clés**, le temps se fige et des **bulles de choix** apparaissent dans le décor :
  petit-déjeuner, imprévu au bureau, soirée (sport, cours du soir, amis, rendez-vous…), « encore un peu ? ».
  **Maintiens le doigt** sur une bulle pour voir l'**ampleur** de son impact sur les jauges (pas son sens).
  Relâche pour valider.
- **L'horloge** fait partie du décor, en bas à gauche : c'est la Roue des 24h en miniature.
- **Vitesse** : bouton `>> x1/x2` ; **maintenir** l'écran = ×3 ; **double-tape** = passer au prochain choix.
- Un choix répété 5 fois devient une **habitude** : il se fait tout seul (tu peux la casser, au prix d'un peu de stress).

## Ce qui donne envie de jouer « encore un jour »

- **Objectifs sur trois étages**, toujours visibles : aujourd'hui, cette année, ambition de vie (choisie à 25 ans, révisable une fois par décennie).
- **Fil ouvert** à la fin de chaque bilan (« Demain : dernier cours avant le diplôme »).
- **Deck d'environ 75 cartes** : routines, **conséquences différées** (« Il y a 6 mois, tu as refusé le projet Atlas… ») et **cartes rares** (~4 %).
- **Bilan annuel** tous les 12 jours : un vrai point d'arrêt, avec « Continuer » ou « Faire une pause ».
- **Fin de vie riche** : nécrologie, cause, le choix qui a tout changé, courbe de vie, score d'**Héritage**, archétype.
- **Méta-progression** : chaque vie rapporte des **Souvenirs**. Ils débloquent des origines, des traits à double face, des paquets d'événements (couple, entrepreneuriat, expatriation) et des indices sur l'espérance de vie cachée. Tu peux aussi **jouer l'enfant** de ton personnage.
- **Codex des moments de vie** à compléter, et un **défi du jour** à graine commune.
- **Effets visuels** : chiffres flottants, jauges qui pulsent, petite secousse, pièces, confettis.

**Éthique** : aucune notification, aucune série à entretenir, aucun achat, aucune loot box. Un rappel doux s'affiche après 30 minutes de jeu continu. Le réglage iOS « Réduire les animations » est respecté.

## Son

- Une **ambiance par lieu** (oiseaux du matin, eau, cafetière, métro, claviers de l'open-space, salle de sport, lounge sous la pluie, parc…), en fondu enchaîné.
- Une **musique en 4 couches** en ré dorien, qui suit l'heure, le stress (pulsation, puis battement de cœur) et l'énergie (nappe étouffée).
- La musique **baisse pendant les décisions**.
- **Effets** d'interface : bulle, clic, pièces avec ±5 % de hauteur, palier, ritournelle du bilan, réveil, porte.
- **Vibrations** réservées aux moments clés.
- Réglages : sons, musique, vibrations, « le jeu coupe ma musique ».

Tous les sons sont générés par le projet (voir `AUDIO_CREDITS.txt`).

## Architecture

```
App.tsx                         navigation, sauvegardes, mois rapides, rappel 30 min
src/engine/flow.ts              machine à états de la journée (beginDay / advance / choose)
src/engine/deck.ts              deck de storylets (routines, conséquences, rares, paquets)
src/engine/goals.ts             objectifs jour / année / ambition, fil ouvert
src/engine/legacy.ts            cause de décès, nécrologie, choix décisif
src/engine/meta.ts              Souvenirs, Héritage, codex, défi du jour
src/engine/day.ts               bilan mensuel, burn-out, héritage
src/engine/rng.ts               aléa à graine (défi du jour, aperçus sans effet de bord)
src/components/world/Stage.tsx  la scène vivante (lecteur des étapes du moteur)
src/components/world/scenes.tsx 12 lieux en pixel-art, échelle entière
src/components/world/Hero.tsx   sprite du héros (marche 4 temps, gestes, fatigue, stress)
src/audio.ts                    ambiances, stems, effets, ducking, haptique
docs/adr/0001-…                 décision d'architecture
```

Le moteur est en TypeScript pur, sans React : il est testé (`tests/`) et simulé sur des vies entières.
