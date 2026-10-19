# MFC-13 – Administration

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                             |
|-------------|---------------------------------------------------------|
| Référence   | MFC-13                                                  |
| Domaine     | Administration                                          |
| Priorité    | Critique                                                |
| Phase       | MVP puis enrichissements                                |
| Acteurs     | Administrateur, Support, Super Administrateur, Auditeur |
| Dépendances | Tous les modules fonctionnels                           |

## 2. Objectif

Fournir aux équipes d'administration les outils nécessaires pour piloter, configurer, superviser et sécuriser l'ensemble de la plateforme Wayicar.

## 3. Périmètre fonctionnel

- Gestion des utilisateurs et des rôles.

- Paramétrage global de la plateforme.

- Gestion des catalogues et référentiels.

- Administration des réservations, paiements et litiges.

- Gestion des campagnes et notifications.

- Tableaux de bord opérationnels.

- Journal d'audit.

- Gestion des droits d'accès.

- Surveillance technique et alertes.

## 4. Sous-modules

| Référence | Description                       |
|-----------|-----------------------------------|
| MFC-13A   | Gestion des utilisateurs et rôles |
| MFC-13B   | Paramètres et référentiels        |
| MFC-13C   | Tableaux de bord et supervision   |
| MFC-13D   | Gestion opérationnelle            |
| MFC-13E   | Journal d'audit et sécurité       |
| MFC-13F   | Configuration métier              |

## 5. Workflow principal

1.  Connexion d'un administrateur autorisé.

2.  Accès aux modules d'administration.

3.  Consultation ou modification des paramètres.

4.  Validation des opérations sensibles.

5.  Journalisation automatique des actions.

6.  Mise à disposition des tableaux de bord.

## 6. Règles métier

- Les actions sensibles nécessitent des droits spécifiques.

- Toutes les opérations administratives sont journalisées.

- Les paramètres critiques peuvent nécessiter une double validation.

- Les changements prennent effet selon leur portée métier.

- Les accès sont contrôlés par rôles et permissions.

## 7. Permissions

| Action                  | Support | Administrateur | Super Admin | Auditeur |
|-------------------------|---------|----------------|-------------|----------|
| Consulter les données   | Oui     | Oui            | Oui         | Oui      |
| Modifier les paramètres | Non     | Oui            | Oui         | Non      |
| Gérer les rôles         | Non     | Oui            | Oui         | Non      |
| Supprimer des données   | Non     | Non            | Oui         | Non      |
| Consulter les audits    | Oui     | Oui            | Oui         | Oui      |

## 8. Exigences non fonctionnelles

- Authentification forte (MFA).

- Haute disponibilité.

- Journal d'audit infalsifiable.

- Architecture modulaire et évolutive.

- Temps de réponse inférieur à 2 secondes pour les opérations courantes.

## 9. Critères d'acceptation

- Les rôles sont correctement appliqués.

- Les actions sont tracées.

- Les tableaux de bord reflètent les données en temps réel.

- Les paramètres sont pris en compte sans incohérence.

## 10. KPI

- Nombre d'administrateurs actifs.

- Nombre d'opérations administratives.

- Temps moyen d'exécution.

- Taux d'échec des opérations.

- Nombre d'alertes de sécurité.
