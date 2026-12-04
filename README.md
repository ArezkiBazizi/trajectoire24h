# 24H — La Trajectoire

Un simulateur de vie en pixel-art. Une journée égale un mois, de 25 à 65 ans.

<p align="center">
  <img src="docs/images/journee.png" alt="Une journée : réveil, bureau, bulles de choix et fin de bilan" width="92%">
</p>

<p align="center">
  <img src="docs/images/lieux.png" alt="Les lieux : trajet, salle de sport, lounge, footing, shopping" width="92%">
</p>

---

## Expérience

- **Une journée vécue dans le décor.** Le personnage se réveille dans son lit, traverse la ville et rejoint son bureau. Le temps se fige aux moments clés, et des bulles de choix apparaissent dans la scène.
- **Des choix qui pèsent.** Maintiens une bulle pour voir l'ampleur de son impact sur les jauges. Les effets réapparaissent parfois des mois plus tard.
- **Une vie complète.** Carrière, logement, argent, santé, relations. La fin de vie est racontée : nécrologie, cause, choix décisif et courbe de vie.
- **Une progression par vie.** Chaque partie rapporte des Souvenirs, qui débloquent origines, traits, paquets d'événements et un codex.

## Lancer sur iPhone

1. Installe **Node.js 20+** sur ton ordinateur et **Expo Go** sur ton iPhone.
2. Dans le dossier du projet :
   ```bash
   npm install
   npx expo start
   ```
3. Scanne le QR code avec l'appareil photo de l'iPhone.

Si l'iPhone et l'ordinateur ne sont pas sur le même réseau Wi-Fi, utilise `npx expo start --tunnel`. Pour jouer dans le navigateur : `npx expo start --web`.

## Commandes

| Action | Geste |
| --- | --- |
| Vitesse | Bouton `×1` / `×2` |
| Accélérer | Maintenir l'écran (`×3`) |
| Passer au choix suivant | Double-tap |
| Voir l'impact d'un choix | Maintenir la bulle |
| Valider | Relâcher la bulle |

## Son

Les ambiances changent avec les lieux, la musique suit l'heure, le stress et l'énergie, et les effets d'interface ponctuent les choix. Tous les sons sont générés par le projet, voir [`AUDIO_CREDITS.txt`](AUDIO_CREDITS.txt).

## Éthique

Aucune notification, aucune série à entretenir, aucun achat, aucune loot box. Un rappel doux s'affiche après 30 minutes de jeu continu. Le réglage « Réduire les animations » du système est respecté.

## Développement

```bash
npm test          # tests du moteur (node:test + tsx)
npx tsc --noEmit  # vérification des types
```

Le moteur est en TypeScript pur, sans React. Il est testé et simulé sur des vies entières.

```
App.tsx                          navigation, sauvegardes, rappel 30 min
src/engine/flow.ts               machine à états de la journée
src/engine/deck.ts               storylets : routines, conséquences, cartes rares
src/engine/goals.ts              objectifs jour, année, ambition
src/engine/legacy.ts             cause de décès, nécrologie, choix décisif
src/engine/meta.ts               Souvenirs, héritage, codex, défi du jour
src/components/world/            scène pixel-art, héros, bulles, effets
src/audio.ts                     ambiances, musique adaptative, effets, haptique
docs/adr/0001-…                  décision d'architecture
```
