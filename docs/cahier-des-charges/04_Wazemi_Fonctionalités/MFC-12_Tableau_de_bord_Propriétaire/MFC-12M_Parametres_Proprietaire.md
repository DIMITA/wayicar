# MFC-12M – Paramètres Propriétaire

## 1. Identification

| Élément          | Description                                                                                 |
|------------------|---------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12M                                                                                     |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                                       |
| Objectif         | Permettre au propriétaire de personnaliser les paramètres de son compte et de son activité. |
| Priorité         | Élevée                                                                                      |
| Phase            | MVP                                                                                         |

## 2. Objectif

Ce sous-module regroupe l'ensemble des paramètres permettant au propriétaire de configurer ses préférences, ses informations de paiement, ses conditions de location et les règles de fonctionnement de son espace propriétaire.

## 3. Fonctionnalités principales

### Profil propriétaire

- Informations personnelles

- Coordonnées

- Photo de profil

- Langue

- Fuseau horaire

### Préférences de location

- Acceptation automatique ou manuelle

- Délais de réponse

- Durée minimale et maximale

- Conditions particulières

### Coordonnées de paiement

- Compte bancaire

- Portefeuille électronique

- Méthodes de versement

- Modification sécurisée

### Notifications

- Préférences par canal

- Fréquence

- Heures de silence

- Catégories d'événements

### Sécurité

- Modification du mot de passe

- Authentification multifacteur

- Gestion des appareils

- Historique des connexions

### Gestion du compte

- Désactivation temporaire

- Suppression du compte

- Consentements

- Téléchargement des données personnelles

## 4. Workflow principal

- Le propriétaire ouvre les paramètres.

- Il sélectionne une catégorie de configuration.

- Il modifie les paramètres souhaités.

- Le système vérifie les règles de validation.

- Les modifications sont enregistrées et, si nécessaire, confirmées par une authentification renforcée.

- Les changements sont historisés dans le journal d'audit.

## 5. Règles métier

- Les coordonnées bancaires nécessitent une vérification renforcée avant prise en compte.

- Les paramètres critiques sont historisés.

- Certaines modifications peuvent nécessiter une double validation.

- Les préférences utilisateur ne peuvent pas désactiver les notifications critiques.

- Les suppressions de compte suivent la politique de conservation des données.

## 6. Permissions

| Action                             | Propriétaire            | Administrateur   |
|------------------------------------|-------------------------|------------------|
| Consulter les paramètres           | Oui                     | Oui              |
| Modifier ses paramètres            | Oui                     | Oui selon droits |
| Modifier les coordonnées bancaires | Oui (avec vérification) | Oui              |
| Exporter ses données               | Oui                     | Oui              |
| Supprimer un compte                | Demande                 | Oui              |

## 7. Critères d'acceptation

- Les paramètres sont sauvegardés immédiatement après validation.

- Les préférences sont appliquées sur l'ensemble de la plateforme.

- Les paramètres critiques sont protégés par des contrôles de sécurité.

- Les modifications sont historisées.

- Les données personnelles sont exportables conformément aux règles applicables.

## 8. MVP / Évolutions

### MVP

- Profil

- Préférences

- Paiement

- Notifications

- Sécurité

### Phase 2

- Paramètres avancés

- Gestion multi-comptes

- Personnalisation du tableau de bord

### Phase 3

- Assistant IA de configuration

- Recommandations automatiques

- Profils de configuration prédéfinis
