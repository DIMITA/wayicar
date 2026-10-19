# MFC-01E – Paramètres utilisateur

**Référence :** MFC-01E  
**Domaine :** Authentification & Comptes  
**Priorité :** Haute

## 1. Objectif

Permettre à chaque utilisateur de personnaliser son expérience Wayicar en gérant ses préférences de langue, notifications, confidentialité, communication et paramètres d'utilisation.

## 2. Périmètre fonctionnel

- MVP : langue, notifications, confidentialité, GPS, cookies, préférences de recherche, désactivation et suppression du compte.

- Phase 2 : mode sombre, préférences avancées, WhatsApp, appareils de confiance.

- Phase 3 : personnalisation intelligente basée sur l'IA.

## 3. Fonctionnalités principales

- Choix de la langue

- Gestion des notifications (Choix du canal de com)

- Paramètres de confidentialité

- Préférences de recherche

- Autorisations GPS

- Gestion des cookies

- Préférences de communication

- Désactivation du compte

- Suppression du compte

- Réinitialisation des paramètres

## 4. Workflows

- Modification d'un paramètre : Paramètres → Modifier → Validation → Synchronisation → Confirmation.

- Gestion des notifications : Choix des canaux Email/SMS/Push → Enregistrement.

- Suppression du compte : Confirmation → OTP → Vérification des réservations → Suppression ou refus.

## 5. Règles métier

- Les notifications de sécurité restent obligatoires.

- La suppression du compte nécessite une authentification renforcée (OTP).

- Les paramètres sont synchronisés sur tous les appareils (phase 2).

- Les réservations ou litiges en cours empêchent la suppression du compte.

## 6. Permissions

- Utilisateur : modifier ses paramètres, notifications, confidentialité, supprimer ou désactiver son compte.

- Support : assistance uniquement.

- Administrateur : réinitialisation et gestion exceptionnelle.

## 7. Critères d'acceptation

- Modification immédiate de la langue.

- Synchronisation des paramètres.

- OTP obligatoire pour suppression.

- Notifications de sécurité toujours actives.

## 8. KPI

- Nombre de modifications de paramètres.

- Répartition des langues.

- Comptes supprimés.

- Comptes désactivés.

- Temps moyen de synchronisation.

## 9. Priorisation

- MVP : fonctionnalités essentielles.

- Phase 2 : personnalisation avancée.

- Phase 3 : IA et personnalisation adaptative.
