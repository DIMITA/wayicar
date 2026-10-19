# Figma · Wayicar

Fichier : https://www.figma.com/design/HIxDO1Gi22kKrrmcV8GYEp/Wayicar
Clé de fichier : `HIxDO1Gi22kKrrmcV8GYEp`

## Accès : à lire avant le premier appel

`get_metadata` sans `node-id` ne liste que « Page 1 ». La page UI existe mais n'apparaît pas dans cette liste. **Toujours passer un `nodeId` explicite.**

Le serveur MCP Figma doit être authentifié avec un compte qui a accès au fichier. Si un appel renvoie un 403 ou un fichier introuvable, vérifier le compte connecté avant de chercher ailleurs.

## Nodes utiles

| Contenu | Node | Notes |
|---|---|---|
| Page UI | `31:2` | Racine des trois sections |
| 00 · Charte graphique | `42:83` (frame `42:84`) | Couleurs, typo, espacements, rayons, ombres, principes |
| 01 · Composants | `38:2` | Icônes, boutons, champs, puces, badges, cartes véhicule, barre d'onglets |
| 02 · Écrans | `45:157` | Écrans 01 à 14 au minimum |

Écrans connus : 01 Démarrage, 02 Bienvenue, 03 Connexion numéro, 04 Connexion code, 05 Explorer, 06a Résultats liste, 06b Résultats carte, 07 Fiche véhicule, 09 Paiement, 10 Paiement validation, 11 Réservation confirmée, 12 Mes réservations, 13b Conversation, 14 Profil. L'écran 08 n'a pas été vu. Utiliser `get_metadata` sur `45:157` pour obtenir la liste à jour.

## Tokens

Ce sont de vraies variables Figma. Les lire avec `get_variable_defs` sur `42:84` (charte) et `38:2` (composants).

- **Couleurs** : `couleur/marque/*` (vert-500 logo, vert-600 action, vert-700 pressé, vert-50, nuit-900, bleu-500/700/50), `couleur/neutre/*` (0 à 700), `couleur/etat/*` (alerte, erreur), `couleur/accent/etoile`.
- **Typo** : Poppins pour les titres et prix (Display/32, H1/24, H2/20, H3/17, Prix/18), Inter pour le texte et les libellés (Corps L/M/S, Label L/M/S, Surtitre/11).
- **Rayons** : `rayon/s` 8, `m` 12, `l` 16, `xl` 24, `plein` 999.
- **Ombres** : `Ombre/1 · carte`, `Ombre/2 · flottant`, `Ombre/3 · barre basse`.
- **Espacements** : `espace/2, 4, 8, 12, 16, 20, 24` remontés par l'API. La charte mentionne aussi 32 et 48 ; non confirmés comme variables.

Règles d'usage tirées de la charte :
- Vert 500 pour les grands éléments, vert 600 pour boutons et liens (contraste AA avec le blanc).
- Neutre 400 : icônes inactives uniquement, jamais du texte.
- Le dégradé de marque est réservé au symbole et à de rares moments forts, jamais sur un bouton ni derrière du texte.
- Grille mobile : écran de référence 393 × 852, 4 colonnes, marges 16, base de 4.
- Cibles tactiles ≥ 44 × 44.

## Cible de génération (Flutter)

Générer dans `mobile/lib/core/theme/` :
- `app_colors.dart`, `app_typography.dart`, `app_radii.dart`, `app_shadows.dart`, `app_spacing.dart`
- `app_theme.dart` : `ThemeData` clair + `ThemeExtension` pour les tokens qui n'ont pas d'équivalent Material
- Polices Poppins et Inter déclarées dans `pubspec.yaml`

Aucune valeur en dur dans les widgets.

## Commentaires Figma en cours (au 19 octobre 2026)

Auteur : Sessou Boris.

- #1 « Sauter les cautions » → voir D-001
- #2 « Agrégateur, pas à nous de gérer » → sens à confirmer, lié à D-001
- #3 « Rajouter sur l'une des interfaces le temps moyen de réponse du proprio » → déjà présent sur l'écran 07 (« répond en 10 min »), cible exacte à confirmer
- #4 « Vhamps commentaire » → illisible
- #5 « à revoir » → sans contexte, 1 réponse non lue

Ces commentaires ne sont pas des décisions tant qu'ils ne sont pas reportés dans `docs/DECISIONS.md`.

## Contradictions connues avec le cahier des charges

Voir `docs/DECISIONS.md` : D-001 (caution), D-002 (moment du paiement), D-003 (délai propriétaire), D-004 (ville). Le Figma est cohérent avec le cahier sur la cible (Bénin, Cotonou) ; c'est le README qui s'en écarte.
