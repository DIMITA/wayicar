# MFC-16 – Paramètres & Configuration

## 1. Identification

| Élément          | Description                                                                                           |
|------------------|-------------------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-16                                                                                                |
| Nom              | Paramètres & Configuration                                                                            |
| Objectif         | Administrer les paramètres globaux, les référentiels et les règles de configuration de la plateforme. |
| Priorité         | Critique                                                                                              |
| Phase            | MVP puis enrichissements                                                                              |

## 2. Objectif

Ce module permet aux administrateurs de configurer le fonctionnement général de la plateforme sans intervention technique : paramètres métier, référentiels, options fonctionnelles, intégrations, sécurité et personnalisation.

## 3. Fonctionnalités principales

### Paramètres généraux

- Nom et identité de la plateforme

- Langues

- Fuseaux horaires

- Devises

- Paramètres régionaux

### Règles métier

- Commissions

- Frais

- Pénalités

- Délais d'annulation

- Durées minimales et maximales de location

### Référentiels

- Marques et modèles

- Catégories de véhicules

- Équipements

- Carburants

- Villes et zones desservies

### Sécurité

- Politique de mot de passe

- Authentification multifacteur

- Gestion des sessions

- Paramètres KYC

### Notifications

- Modèles d'e-mails

- SMS

- Notifications push

- Canaux et préférences par défaut

### Intégrations

- Passerelles de paiement

- Services KYC

- Cartographie

- Analytics

- API externes

### Journalisation

- Historique des modifications

- Versionnement

- Restauration des paramètres

- Journal d'audit

## 4. Workflow principal

- Un administrateur ouvre le module Paramètres & Configuration.

- Il sélectionne une catégorie de paramètres.

- Les modifications sont saisies puis validées.

- Le système contrôle la cohérence des nouvelles valeurs.

- Les paramètres sont enregistrés et appliqués selon leur date d'effet.

- Toutes les modifications sont consignées dans le journal d'audit.

## 5. Règles métier

- Seuls les administrateurs autorisés peuvent modifier les paramètres globaux.

- Les paramètres critiques peuvent nécessiter une double validation.

- Chaque modification est historisée avec l'auteur et l'horodatage.

- Les paramètres invalides ou incohérents sont refusés.

- Les versions précédentes peuvent être restaurées lorsque cela est autorisé.

## 6. Permissions

| Action                      | Super administrateur | Administrateur | Lecture seule |
|-----------------------------|----------------------|----------------|---------------|
| Consulter les paramètres    | Oui                  | Oui            | Oui           |
| Modifier les paramètres     | Oui                  | Selon droits   | Non           |
| Restaurer une version       | Oui                  | Selon droits   | Non           |
| Configurer les intégrations | Oui                  | Selon droits   | Non           |
| Exporter la configuration   | Oui                  | Oui            | Oui           |

## 7. Critères d'acceptation

- Les paramètres sont modifiables depuis le back-office.

- Chaque modification est enregistrée dans le journal d'audit.

- Les contrôles de cohérence empêchent les configurations invalides.

- Les référentiels sont utilisables par les autres modules.

- Les exports de configuration sont disponibles pour les administrateurs autorisés.

## 8. MVP / Évolutions

### MVP

- Paramètres généraux

- Référentiels

- Commissions

- Notifications

- Sécurité de base

### Phase 2

- Versionnement

- Double validation

- Gestion avancée des intégrations

- Paramètres multi-pays

### Phase 3

- Configuration dynamique

- Moteur de règles métier

- Recommandations IA de configuration

- Gestion multi-tenant
