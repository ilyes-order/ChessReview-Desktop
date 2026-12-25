# Classification des coups (règles `3.0.1-regles3`, utilisées par la 3.1.0)

Le code de référence est `src/model.ts`. Cette note résume l’implémentation locale ; elle ne décrit pas l’algorithme interne de Chess.com.

## Perte de points attendus

Le modèle humain utilise `HUMAN_K = 0.002044`. L’évaluation en centipions est bornée à ±1000, puis convertie par une courbe logistique du point de vue du joueur. `humanLoss` est la baisse entre les points attendus avant et après le coup. Cette perte fonde les catégories ordinaires.

La perte de points attendus calculée à partir du WDL Stockfish est conservée séparément. Elle n’est plus qu’une mesure affichée : toutes les étiquettes reposent sur la courbe humaine. Elle n’est pas présentée comme une probabilité Chess.com ajustée au classement. La précision globale, la perte en centipions, le WDL et la catégorie restent des mesures distinctes.

## Catégories

- `Meilleur` : première variante Stockfish, ou coup qui donne mat. La perte humaine est alors nulle et la note de précision maximale, même si l’évaluation suivante varie : cet écart vient de la recherche.
- `Forcé` : coup légal unique, sauf s’il donne mat ou suit le répertoire d’ouvertures. Les coups légaux uniques n’entrent pas dans la précision.
- `Excellent` : perte humaine ≤ 0,02.
- `Bon` : perte > 0,02 et ≤ 0,05.
- `Imprécision` : perte > 0,05 et ≤ 0,10.
- `Erreur` : perte > 0,10 et ≤ 0,20.
- `Gaffe` : perte > 0,20.
- `Théorique` : certains coups d’ouverture classés `Meilleur`, `Excellent` ou `Bon` sont remplacés par `Théorique` lorsqu’ils correspondent au répertoire local.
- `Superbe` : premier choix, seul bon coup. La deuxième variante perd au moins 0,10 point humain et laisse moins de 0,70, alors que la position avant le coup valait au moins 0,30. Les captures sont admises, sauf la reprise sur la case où l’adversaire vient de prendre. Dans le répertoire, `Théorique` l’emporte.
- `Brillant` : coup qualifié de sacrifice par la logique de matériel, presque aussi bon que le meilleur, qui garde une position suffisante selon les seuils locaux. Ce test n’est pas une reproduction certifiée des règles Chess.com.
- `Manqué` : occasion de mat ou erreur adverse précédente non exploitée, avec une perte humaine d’au moins 0,10 et sans coup forcé.
- Mat court manqué : un mat en 5 coups ou moins laissé échapper (ou un mat en un non joué) est signalé dans l’explication. L’étiquette et la précision ne changent pas si la position reste écrasante.

Le modèle garde aussi des catégories historiques pour afficher d’anciennes analyses. Leur présence dans le type ne signifie pas qu’elles sont émises par le classificateur actuel.

## Limites

Chess.com ne publie pas la formule complète de CAPS2. ChessReview ne prétend donc pas reproduire CAPS2 ni attribuer exactement les mêmes catégories. Les seuils et règles ci-dessus sont ceux du code ChessReview et doivent être évalués sur des références dont les données sont disponibles.
