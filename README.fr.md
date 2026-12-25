# ChessReview

**Analyse gratuite et privée de tes parties d'échecs sous Windows, avec Stockfish 19.** [English](README.md)

Importe tes parties, repère les coups qui les ont décidées et entraîne-toi sur tes propres erreurs. Sans compte, sans abonnement, sans limite. Tes parties restent sur ton ordinateur.

![Relecture de la partie de l'Opéra, Morphy, 1858](docs/images/review.fr.png)

## Utiliser

1. **Importer** : dépose un ou plusieurs fichiers PGN, ou colle un texte.
2. **Parties** : clique sur « Lancer l'analyse ». Tu peux mettre en pause ou fermer ; seule la partie en cours est à refaire.
3. **Une partie** : lis le bilan, puis « Voir les coups un par un ». Déplace une pièce pour tester une idée.
4. **Bilan** : statistiques, ouvertures, compétences et progression. Les conseils commencent à 10 parties analysées.
5. **Entraînement** : rejoue tes propres erreurs.

Raccourcis : flèches pour naviguer, Début et Fin, F pour retourner l'échiquier. Profondeur 18 pour une partie importante, 12 à 14 pour des centaines.

## Précision mesurée

Sur 553 parties publiques, la précision s'écarte de celle de Chess.com de 3,8 points en moyenne (profondeur 14). L'exactitude des étiquettes n'est pas mesurable : Chess.com ne les publie pas dans son API. Méthode et limites : [docs/validation.md](docs/validation.md). Règles des étiquettes : [docs/classification.md](docs/classification.md).

## Installer ou compiler

Télécharge `ChessReview-Setup-x.y.z.exe` sur la page [Releases](../../releases), puis lance-le. Les installateurs sont construits à partir de ce code par GitHub, et chaque version indique l'empreinte SHA-256 du fichier. Le programme n'est pas signé : Windows peut afficher un avertissement.

L'interface existe en français et en anglais. Elle suit la langue de Windows et se change dans les Paramètres.

Pour compiler, il faut Windows 10 ou 11 (64 bits), Node.js 24 et pnpm 10 :

```powershell
pnpm install
pnpm engine     # télécharge le Stockfish 19 officiel et vérifie son empreinte
pnpm test
pnpm package
```

## Données et licence

Les données sont dans `%APPDATA%\ChessReview`. Aucune télémétrie ni serveur ; le moteur Chromium intégré peut contacter Google pour ses propres composants.

Code sous [GNU GPL v3](LICENSE). Pièces d'échecs de Colin M. L. Burnett, adaptées, sous [CC BY-SA 3.0](vendor/ATTRIBUTION.md). Projet indépendant, sans lien avec Chess.com, Lichess ou l'équipe de Stockfish.
