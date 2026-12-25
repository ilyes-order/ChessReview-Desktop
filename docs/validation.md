# Validation de la précision

Règles `3.0.1-regles3`, utilisées par la version 3.1.0.

25 décembre 2026. Mesure seule : aucune règle, courbe ni seuil modifié à la suite de ces résultats.

**Conclusion : conserver la formule actuelle, sans dépendance à l'Elo.** Elle remplit les quatre critères fixés d'avance sur les deux corpus.

## Données

| | Corpus 1 | Corpus 2 |
|---|---|---|
| Parties analysées | 260 | 293 |
| Joueurs-parties | 520 | 586 |
| Joueurs distincts | 390 | 485 |
| Tranches (0-600 / 600-1000 / 1000-1400 / 1400-1800 / 1800+) | 70/70/70/30/20 | 70/70/70/70/13 |

Parties de moins de 20 demi-coups écartées avant sélection : 326 sur 3 826, puis 1 000 sur 12 268 (plus 2 illisibles).

Parties publiques de l'API de Chess.com avec précision officielle, joueurs pseudonymisés. Stockfish 19 WebAssembly, profondeur 14, 1 fil. Aucune analyse n'a échoué. Dans le corpus 2, une position sur 21 019 s'est arrêtée à la profondeur 13. Les critères ont été écrits avant l'analyse. Les parties ne sont pas publiées, car elles permettraient de retrouver les joueurs.

**Indépendance des données :** le premier corpus partage probablement des joueurs avec les données qui ont servi à régler les notes. Le second a été constitué pour cette raison, avec d'autres pays et en écartant les joueurs du premier tirage. Un recouvrement par des adversaires reste possible.

## Précision face à Chess.com

Écarts en points ; intervalles à 95 %, rééchantillonnage par partie.

| Formule | Corpus | MAE | Médiane | Biais | Corrélation | ≤ 5 points | ≤ 10 points |
|---|---|---|---|---|---|---|---|
| **Règles actuelles** | 1 | 3,72 [3,36 ; 4,13] | 2,81 | −0,65 | 0,920 | 75,0 % | 95,0 % |
| | 2 | 3,92 [3,57 ; 4,27] | 3,01 | −0,80 | 0,917 | 71,5 % | 93,9 % |
| Règles 3.0.1 | 1 | 3,86 [3,51 ; 4,32] | 2,93 | −0,49 | 0,914 | 73,5 % | 94,6 % |
| | 2 | 4,04 [3,69 ; 4,44] | 3,09 | −0,63 | 0,910 | 69,5 % | 93,0 % |
| Formule Lichess | 1 | 8,17 [7,50 ; 8,95] | 5,83 | −0,60 | 0,742 | 42,1 % | 68,9 % |
| | 2 | 7,22 [6,65 ; 7,84] | 5,04 | +0,08 | 0,761 | 49,7 % | 75,9 % |

Règles actuelles moins règles 3.0.1 : −0,14 [−0,24 ; −0,04] puis −0,11 [−0,20 ; −0,03]. Gain reproductible, négligeable à l'usage.

### Par tranche d'Elo moyen (règles actuelles)

| Tranche | MAE corpus 1 | MAE corpus 2 | Biais 1 / 2 | Corrélation 1 / 2 |
|---|---|---|---|---|
| 0-600 | 4,76 [3,63 ; 6,14] | 5,27 [4,41 ; 6,26] | +1,02 / −1,57 | 0,873 / 0,916 |
| 600-1000 | 3,67 [2,96 ; 4,42] | 3,51 [2,95 ; 4,10] | −1,22 / −0,42 | 0,930 / 0,929 |
| 1000-1400 | 3,23 [2,78 ; 3,72] | 3,77 [3,02 ; 4,67] | −0,94 / −0,70 | 0,943 / 0,872 |
| 1400-1800 | 2,96 [2,37 ; 3,62] | 3,35 [2,81 ; 3,92] | −1,80 / −0,52 | 0,949 / 0,886 |
| 1800 et plus | 3,12 [2,43 ; 3,82] | 2,82 [1,83 ; 3,90] | −1,76 / −0,87 | 0,937 / 0,954 |

## Formule selon l'Elo et notes candidates

Notes estimées sur le corpus 1, jugées sur le corpus 2. Seuil fixé d'avance : gain de MAE d'au moins 0,3.

| Candidat | Gain | Verdict |
|---|---|---|
| Notes uniques 101 86 71 21 −18 −76 | 0,22 [0,13 ; 0,31] | non atteint |
| Notes différentes sous et au-dessus de 1000 Elo | 0,12 [−0,02 ; 0,24] | non atteint |

- Dérive du biais pour +1 000 Elo : −1,7 [−2,7 ; −0,7], puis +0,5 [−0,7 ; 1,6]. Non confirmée.
- Pente ajustée sur les résultats des parties : 0,0020 en place. Corpus 2 : 0,0029 [0,0022 ; 0,0036] entre 1000 et 1400, 0,0027 [0,0021 ; 0,0036] entre 1400 et 1800. Un effet de niveau est plausible, mais une courbe par niveau n'améliore pas nettement la précision : 0,06 [−0,33 ; 0,44], puis 0,15 [−0,17 ; 0,50].
- Note du palier 5 à 10 (12 en place) : 21 [11 ; 30], puis 36 [29 ; 44]. Seule piste allant dans le même sens deux fois ; à valider sur un troisième corpus avant tout changement.

## Catégories individuelles

L'API ne publie pas l'étiquette de chaque coup : **leur exactitude face à Chess.com n'est pas mesurée.** Par rapport à la 3.0.1, 5,4 % puis 5,7 % des étiquettes changent, presque toutes entre Meilleur, Superbe et Forcé. « Superbe » représente de 2,2 à 4,1 % des coups selon la tranche.

## Limites

- Plus de 1800 Elo : 20 et 13 parties, trop peu pour conclure.
- La ligne globale reflète un échantillon équilibré par tranche, pas la population de Chess.com.
- Quelques joueurs apparaissent plusieurs fois ; le regroupement par joueur ne change pas les conclusions.
- Profondeur 14 seulement. Repères par niveau (`baseline.json`) non recalculés.
