# Wayicar

Marketplace P2P de location de véhicules en Afrique de l'Ouest. App mobile Flutter, backend NestJS + PostgreSQL. Réservation par conversation, paiement Mobile Money.

## Sources de vérité (ordre de priorité)

1. `docs/cahier-des-charges/` : 115 fichiers markdown convertis des Word (modules MFC-01 à MFC-16, écrans, règles métier). **Fait foi** sur le fonctionnel. Point d'entrée : `docs/cahier-des-charges/INDEX.md`. Attention : le cahier nomme le produit « Wazemi » ; c'est l'ancien nom de Wayicar, seul nom à utiliser. Lire le module concerné avant de coder une fonctionnalité, pas tout le dossier.
2. Figma, page UI : https://www.figma.com/design/HIxDO1Gi22kKrrmcV8GYEp/Wayicar?node-id=31-2 — fait foi sur le visuel et les tokens. Détail dans `docs/FIGMA.md`.
3. `docs/DECISIONS.md` : arbitrages tranchés. Prime sur 1 et 2 une fois une entrée datée.
4. `docs/PRD.md` : cadrage produit. Contexte, jamais prioritaire sur 1, 2 et 3.

En cas de conflit entre deux sources que ces règles ne tranchent pas : ne pas choisir. S'arrêter, signaler le conflit à Wilfried, proposer une entrée pour `docs/DECISIONS.md`.

## Règles tranchées par Wilfried

- **Ville de lancement** : Cotonou. Numéros : UEMOA, E.164 (D-010).
- **Conflit Figma / cahier** : le cahier gagne sur le fonctionnel, Figma sur le visuel.
- **Périmètre** : plus de MVP. Tout le cahier est à construire, phases 2 et 3 comprises (D-008).
- **Paiement** : KKiaPay, par son SDK dans l'app, toujours derrière `PaymentProvider` (`docs/api/MFC-06.md`). Le délai de versement suit celui de KKiaPay.
- **Commission** : payée par le propriétaire. Frais d'encaissement : le propriétaire. Frais de versement : celui qui reçoit l'argent. Aucune commission sur la caution retenue.
- **Caution** : en escrow, encaissée avec la location (D-001), obligatoire pour publier.
- **Paiement** après l'accord du propriétaire (D-002), délais de réponse (D-003) et de paiement réglables par l'admin.
- **Position publique d'un véhicule** : à 100 m près au maximum.
- **KYC** : seul l'admin valide ou refuse. Pas de rôle modérateur : admin et support suffisent.
- **Remboursement exceptionnel** : deux personnes différentes.

Une question encore ouverte dans `docs/DECISIONS.md` (« à renseigner », « à confirmer », « à trancher ») ne se code pas au-delà de l'interface qui l'isole.

## Ordre d'implémentation : suivre les modules du cahier, MFC-01 à MFC-16

Les fonctionnalités se construisent dans l'ordre numérique des modules du cahier. Ne pas sauter de module, ne pas en commencer deux en parallèle.

| # | Module | Dossier |
|---|---|---|
| 01 | Authentification et comptes | `MFC-01_Authentification_Comptes` |
| 02 | KYC, vérification d'identité | `MFC-02_KYC_Verification_identité` |
| 03 | Gestion des véhicules | `MFC-03_Gestion_véhicules` |
| 04 | Recherche et catalogue | `MFC-04_Recherche_Catalogue` |
| 05 | Réservation | `MFC-05_Réservation` |
| 06 | Paiement et wallet | `MFC-06_Paiement_Wallet` |
| 07 | Contrats | `MFC-07_Contrats` |
| 08 | États des lieux | `MFC-08_Etats_lieux` |
| 09 | Notifications | `MFC-09_Notifications` |
| 10 | Avis et réputation | `MFC-10_Avis_Réputation` |
| 11 | Litiges | `MFC-11_Litiges` |
| 12 | Tableau de bord propriétaire | `MFC-12_Tableau_de_bord_Propriétaire` |
| 13 | Administration | `MFC-13_Administration` |
| 14 | Reporting et analytics | `MFC-14_Reporting_Analytics` |
| 15 | IA et recommandations | `MFC-15_IA_Recommandations` |
| 16 | Paramètres et configuration | `MFC-16_Parametres_Configuration` |

Tous sous `docs/cahier-des-charges/04_Wazemi_Fonctionalités/`.

Pour chaque module :
1. Lire le fichier parent `MFC-XX_*.md` quand il existe (MFC-01 et MFC-12 n'en ont pas, seulement des sous-fichiers ; MFC-14, 15 et 16 n'ont que le fichier parent), puis les sous-fichiers dans l'ordre alphabétique : A, B, C, etc.
2. Lire les règles métier concernées dans `06_Toutes les règles métier/` et les écrans dans `05_Les_Ecrans_Wazemi.md`.
3. Implémenter les sous-fichiers dans l'ordre, avec les tests de la logique métier.
4. S'arrêter en fin de module et demander validation avant de passer au suivant.

Trois garde-fous, parce que l'ordre numérique n'est pas toujours l'ordre de dépendance :
- **Phases du cahier** : le §1.3 à §1.5 de `01_Vue_d_ensemble_Specification_Fonctionnelle.md` classe certaines fonctions en phase 2 ou 3 (wallet, suggestion de prix, livraison, demi-journée, parrainage, IA, flottes, assurance). Ces phases ne servent plus à écarter une fonction : tout est au périmètre (D-008).
- **Dépendance vers un module plus tard dans la liste** : MFC-09 (notifications) et MFC-16 (paramètres : commissions, délais, cautions configurables) sont appelés par des modules antérieurs. Ne pas implémenter le module entier en avance. Créer une interface minimale (`NotificationService`, `SettingsService`) avec une implémentation simple, et la remplacer quand on arrive au module.
- **Conflit avec une décision ouverte** : s'arrêter, voir la section précédente.

## Stack

- Mobile : Flutter (iOS + Android), Hive pour le cache offline, Dio avec retry
- Backend : NestJS (TypeScript), PostgreSQL + PostGIS, BullMQ + Redis
- Paiement : KKiaPay (`PAYMENTS_PROVIDER=kkiapay`), derrière l'interface `PaymentProvider` : le cahier demande une architecture compatible avec plusieurs PSP.
- Notifications : WhatsApp Business (canal principal), FCM, SMS pour OTP et critique
- Administration : Next.js dans `admin/`, sur la même API
- Web public (plus tard) : Next.js sur la même API

## Règles

- Tokens : jamais de couleur, taille de police, rayon, ombre ou espacement en dur dans un widget. Tout passe par `lib/core/theme/`, généré depuis les variables Figma.
- Paiement : machine d'état `INITIATED → PENDING → SUCCESS | FAILED | TIMEOUT → REFUNDED`. Webhooks idempotents. Toujours vérifier la transaction auprès du PSP avant de changer un état. Jamais de confiance dans le payload du webhook seul.
- Réseau : l'app doit tolérer la 3G et les coupures. Cache local, actions en file d'attente, bandeau hors-ligne.
- Montants : format « 35 000 FCFA » avec espace insécable. Stockés en entiers (XOF n'a pas de décimales).
- Textes UI : français, vouvoiement, verbes d'action sur les boutons.
- Commission : 25 % par défaut (README), mais le cahier la veut configurable côté admin (RG-PAY-03, calcul selon la config applicable à la date de réservation). Ne jamais la coder en dur.
- Un compte = rôles host et guest possibles. KYC validé obligatoire pour réserver ou lister.
- Secrets : jamais dans le repo. `.env` ignoré, `.env.example` à jour.

## Code

- Clean Code. Fonctions courtes, noms explicites, pas de commentaire qui répète le code.
- Tests sur la logique métier (prix, calendrier, machine d'état paiement) avant tout le reste.
- Signaler dette technique, anti-pattern ou faille de sécurité dès qu'on les voit, sans attendre qu'on le demande.
- Préférer open source et gratuit quand c'est viable.
- Proposer la solution la plus simple qui couvre le besoin réel. Si une meilleure approche existe, la dire avant d'exécuter.

## Commandes

Conventions et détail dans `docs/ARCHITECTURE.md`.

- Infra locale : `docker compose up -d` (PostGIS 127.0.0.1:5433, Redis 127.0.0.1:6380)
- API (`cd api`) : `pnpm start:dev`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build`, `pnpm migration:generate src/database/migrations/<Nom>`, `pnpm migration:run`
- Mobile (`cd mobile`) : `flutter analyze`, `flutter test`, `flutter run --dart-define=API_BASE_URL=http://localhost:3000`
- Administration (`cd admin`) : `pnpm dev` (port 3001), `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm contract` après tout changement de l'API (détail dans `admin/README.md`)
- Parcours sur appareil : `cd api && pnpm device:server`, puis `cd mobile && flutter test integration_test/app_test.dart -d <appareil> --dart-define=API_BASE_URL=<http://127.0.0.1:3000 sur iOS, http://10.0.2.2:3000 sur Android>`. Obligatoire avant de clore un module (voir `mobile/integration_test/README.md`)

## Structure prévue

```
wayicar/
├── CLAUDE.md
├── docs/
│   ├── PRD.md
│   ├── DECISIONS.md
│   ├── FIGMA.md
│   └── cahier-des-charges/     (markdown converti, généré par scripts/convert-docx.sh)
├── scripts/
│   └── convert-docx.sh
├── mobile/                     (Flutter)
├── admin/                      (Next.js, back-office)
└── api/                        (NestJS)
```

il y a aussi les skill dans .claude/skills et tu dois faire du TDD

# Règles de fidélité au design (Figma)

## Objectif
Toute UI est implémentée en pixel perfect à partir du frame Figma indiqué.
Le design Figma est la source de vérité. Ne jamais inventer une valeur.

## Process obligatoire pour chaque écran ou composant
1. Récupérer le nœud Figma via le MCP (get_design_context, get_metadata, get_variable_defs).
2. Lister les valeurs exactes (dimensions, marges, padding, gap, police, graisse,
   line-height, letter-spacing, couleurs, rayons, ombres) avant d'écrire le code.
3. Utiliser les variables Figma comme tokens CSS / Tailwind. Aucune couleur,
   espacement ou taille en dur.
4. Si une valeur manque dans Figma, le signaler au lieu de la deviner.
5. Capturer le nœud Figma (get_screenshot) et la page rendue (Playwright, même
   largeur et devicePixelRatio), puis comparer avec pixelmatch ou odiff.
6. Itérer jusqu'à moins de 1 % de pixels différents. Ne pas déclarer la tâche
   terminée sans ce rapport chiffré.

## Interdits
- Ne pas arrondir, ne pas « à peu près », ne pas remplacer une police par une voisine.
- Ne pas recalculer une marge « au feeling ».
- Ne pas considérer un état (hover, focus, erreur, vide) comme couvert s'il n'est
  pas dessiné dans Figma : le signaler.

## Rapport attendu à la fin
Pour chaque écran : pourcentage de pixels différents, écarts restants, valeurs
non trouvées dans Figma.