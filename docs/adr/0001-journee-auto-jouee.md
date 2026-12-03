# ADR-0001 : Journée auto-jouée pilotée par une machine à états du moteur

**Status:** Accepted · **Date:** 2026-12-04

## Context
Le prototype v1 reposait sur une roue de 24 h centrale et un deck de cartes d'action. Le joueur veut une vraie journée vécue : réveil dans la chambre, déplacements, choix dans le décor (option B). Contraintes : Expo Go, 45-90 s par journée, moteur testable sans React.

## Decision
Le moteur expose `beginDay / advance / choose` : chaque appel à `advance` applique **une** étape (temps, effets) et décrit l'animation à jouer ; une étape peut poser une décision. L'interface n'est qu'un lecteur : elle anime l'étape décrite à la vitesse choisie puis rappelle `advance`. Rendu : SVG (react-native-svg) à coordonnées entières, mise à l'échelle entière ; sprite du héros en rectangles SVG ; animations via `Animated` (native driver).

## Options considered
### A — Moteur pas-à-pas + UI lectrice (retenue)
Complexité moyenne ; testable ; sauvegarde possible entre deux étapes ; rejouable (graine).
### B — Timeline temps réel dans l'UI (effets appliqués par des timers)
Plus simple à prototyper, mais état fragile (double application, sauvegarde incohérente), non testable.
### C — Skia Atlas + Reanimated pour tout le rendu
Meilleures performances, mais réécriture totale des décors et plugin Babel supplémentaire ; gain inutile pour 1 sprite et des décors statiques.

## Consequences
- Plus facile : tests unitaires de journées complètes, avance rapide (on enchaîne `advance` sans animer), défi à graine.
- Plus difficile : chaque nouveau lieu doit être déclaré côté moteur (étape) et côté rendu (décor).
- À revoir : migration audio vers react-native-audio-api (development build) avant publication ; Skia si les particules deviennent nombreuses.
