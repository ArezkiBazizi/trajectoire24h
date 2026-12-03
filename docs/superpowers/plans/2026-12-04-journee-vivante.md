# Plan — « Journée vivante » (implémentation du rapport de recherche 24H)

Spec : rapport « 24H — La Trajectoire : game design, rétention éthique, rythme, son et mouvement » (conversation du 03/12/2026) + choix B validé (journée auto-jouée, décisions aux moments clés).
Global constraints : Expo Go SDK 58 (aucun module natif hors Expo Go) ; moteur TS pur testable ; univers visuel existant (pixel-art 2.5D, parquet sombre, skyline violet-orangé, lampadaires ambrés, open-space CODE/DESIGN/ANALYSE + LE PLAN, canapé orange, bibliothèque, salle de sport, lounge) ; zéro dark pattern (pas de loot box, pas de série, pas de notification).

## Tâches
1. RNG à graine + infrastructure de tests (node:test via tsx).
2. Extensions d'état (nom, historique mensuel, habitudes, conséquences différées, objectifs, origine/trait) + module méta persistant.
3. Deck de storylets (routines / conséquences / rares 3-5 %), emplacements matin-trajet-bureau-soir, aperçu d'ampleur sans direction.
4. Machine à états de la journée : réveil → salle de bain → cuisine (D1) → trajet → bureau (D2) → retour → soirée (D3/D4) → coucher → bilan. 1 à 4 décisions/jour, week-end, chômage, fondateur.
5. Objectifs à trois étages, fil ouvert du lendemain, bilan annuel point d'arrêt, cause de décès, nécrologie, choix décisif, Souvenirs.
6. Héritage (origines, traits à double face, paquets, indices), codex des moments de vie, enfant héritier, défi du jour à graine (sans série).
7. Sprite du héros (marche 4 temps, idle 2 images, actions 2 images, fatigue/stress) + 11 lieux en pixel-art, mise à l'échelle entière.
8. Audio : ambiances par lieu, 4 stems même tonalité (ré dorien), effets UI, pool de lecteurs, fondus, ducking, haptique réglable.
9. Écran de jeu : scène plein cadre, bulles ancrées dans le monde, horloge décor en bas à gauche, ×1/×2, appui long ×3, double tap = prochain choix, juice (chiffres flottants, pulsation, secousse 2-4 images, pièces, confettis, arrêt 80 ms), Réduire les animations.
10. Écrans : bilan du mois + teaser, bilan annuel (Continuer / Faire une pause), fin de vie riche, Héritage, Codex, Réglages (mode tension, mois rapides, haptique, mix audio), rappel doux après 30 min.
11. Vérification : tsc, tests, simulation d'équilibre, bundle iOS, captures web, revue finale.

## Review focus
Désynchronisation état/animation (double application d'une étape), décisions bloquées (aucune option valide), journées > 24 h, fuite du RNG dans l'aperçu, sauvegarde en pleine journée.
