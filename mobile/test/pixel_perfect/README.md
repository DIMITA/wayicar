# Comparaison avec Figma

Chaque écran est rendu par `flutter test` au format du frame (393 × 852, 2x), puis comparé à l'image Figma avec pixelmatch. L'application est native : Playwright ne peut pas la capturer.

```bash
cd mobile
../scripts/pixel-diff/run.sh search 05 06a 06b   # <suite> <écrans>
node ../scripts/pixel-diff/compare.mjs <dossier> 05-explorer   # Figma | app | écarts
node ../scripts/pixel-diff/bands.mjs 05-explorer               # où sont les écarts
```

- Limite : 1 % de pixels différents (seuil 0,1). L'antialiasing du texte est mesuré à part.
- `reference/` : exports Figma en 2x. `photos/` et `chrome/` : contenu des maquettes et barres système.
- Captures et écarts : `build/pixel_perfect/`.

## Résultats au 30 décembre 2026

| Écran | Pixels différents | Écart principal |
|---|---|---|
| 01 Démarrage | 0,01 % |  |
| 02 Bienvenue | 0,12 % |  |
| 03 Connexion numéro | 0,39 % |  |
| 04 Connexion code | 0,39 % |  |
| 05 Explorer | 0,14 % |  |
| 06a Résultats liste | **1,04 %** | « Propriétaire vérifié » sur toutes les cartes, 0,75 % (D-088) |
| 06b Résultats carte | 0,85 % | mention OpenStreetMap, 0,66 % (D-090) |
| 07 Fiche véhicule | 0,97 % | caution au lieu de l'assurance, avis, nom (D-097) |
| 07b Profil conducteur | 0,37 % | une phrase |
| 08 Demande de réservation | 0,38 % | options au lieu de l'assurance (D-091) |
| 08b Demande envoyée | 0,74 % | heure limite de réponse |
| 08c Demande acceptée | 0,12 % |  |
| 09 Paiement | 0,13 % |  |
| 10 Validation du paiement | 0,14 % |  |
| 11 Réservation confirmée | 0,61 % | référence au lieu du code (D-092) |
| 12 Mes réservations | 0,59 % | référence au lieu du code (D-092) |
| 12b En cours | 0,06 % |  |
| 12c Passées | 0,57 % | textes exacts |
| 13a Messages | 0,28 % | D-091 |
| 13b Conversation | 0,36 % | D-091 |
| 13c Assistance | 0,31 % | D-091 |
| 13d Litige | 0,28 % | D-091 |
| 13e Koffi | 0,29 % | D-091 |
| 13f Afi | 0,27 % | D-091 |
| 14 Profil | 0,11 % |  |
| 15 Tableau de bord propriétaire | 0,47 % | infos du demandeur (D-091) |
| 16 Ajouter un véhicule, photos | 0,76 % | 8 étapes (D-094), « Ajouter d'autres photos » (D-096) |
| 17 Remise du véhicule | 0,61 % | D-092 |
| 18 Retour du véhicule | 0,07 % |  |
| 19 Calendrier et prix | 0,14 % |  |
| 20 Versements | 0,72 % | date, commission (D-091, D-094) |
| 21 Location en cours | 0,34 % | D-091 |
| 22 Assistance | 0,42 % | D-091 |
| 23 Déclarer un accident | 0,78 % | D-091 |
| 24 Prolonger la location | 0,20 % |  |
| 25 Annuler la réservation | 0,28 % | D-091 |
| 26 Retour avec frais | 0,33 % | D-093 |
| 26b Paiement des frais | 0,16 % |  |
| 27 Dommage signalé | 0,85 % | D-093 |
| 27b Paiement du dommage | 0,34 % |  |
| 28 Annulation par le propriétaire | 0,17 % | D-095 |

Les captures montrent des données choisies pour coller au dessin ; les états non dessinés (vide, erreur, chargement) ne sont pas mesurés.
