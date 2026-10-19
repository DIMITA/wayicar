# MFC-13F – Configuration métier et règles de gestion

**Code :** MFC-13F  
**Module parent :** MFC-13 – Administration  
**Objectif :** Permettre aux administrateurs autorisés de configurer les règles métier de la plateforme Wayicar sans modification du code applicatif.

## 1. Fonctionnalités principales

- Gestion des paramètres globaux de la plateforme.

- Configuration des règles de réservation, annulation, prolongation et validation.

- Paramétrage des commissions, frais, pénalités et plafonds.

- Configuration des politiques KYC et des seuils de vérification.

- Gestion des règles de paiement, caution et remboursement.

- Configuration des notifications automatiques.

- Gestion des règles de réputation et de modération.

- Activation/désactivation de fonctionnalités (feature flags).

- Gestion des valeurs de référence (listes, catégories, types de véhicules, carburants, etc.).

- Historique des modifications et gestion des versions.

## 2. Workflow

- L'administrateur ouvre le module de configuration.

- Le système vérifie ses permissions.

- L'administrateur sélectionne une catégorie de règles.

- Il modifie les paramètres souhaités.

- Le système valide les contraintes métier.

- Les modifications sont enregistrées avec horodatage.

- Une entrée est créée dans le journal d'audit.

- Les nouvelles règles sont appliquées selon leur date d'effet.

## 3. Règles métier

- Toute modification critique nécessite une permission dédiée.

- Les changements doivent être journalisés.

- Certaines règles peuvent nécessiter une double validation.

- Les versions précédentes doivent pouvoir être restaurées.

- Les règles ne doivent pas créer d'incohérence fonctionnelle.

- Les modifications peuvent être programmées pour une date future.

## 4. Permissions

- Super administrateur : accès complet.

- Administrateur plateforme : gestion des règles métier.

- Responsable conformité : consultation et validation selon les cas.

- Support : lecture seule.

- Autres utilisateurs : aucun accès.

## 5. Critères d'acceptation

- Toutes les règles sont modifiables via le back-office.

- Chaque modification est historisée.

- Les anciennes versions sont consultables.

- Les changements sont appliqués conformément à leur date d'effet.

- Les paramètres sensibles sont protégés par un contrôle d'accès.

## 6. Découpage

- MVP : paramètres essentiels (réservation, paiements, notifications, commissions).

- Phase 2 : versionning avancé, validation à deux niveaux.

- Phase 3 : moteur de règles dynamiques, simulation d'impact et gestion multi-pays.
