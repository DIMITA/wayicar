# MFC-13D – Gestion opérationnelle

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                   |
|-------------|-----------------------------------------------|
| Référence   | MFC-13D                                       |
| Domaine     | Administration                                |
| Priorité    | Critique                                      |
| Acteurs     | Support, Administrateur, Super Administrateur |
| Dépendances | Tous les modules métiers                      |

## 2. Objectif

Fournir aux équipes Back Office les outils nécessaires pour administrer et intervenir sur les opérations quotidiennes de la plateforme.

## 3. Périmètre fonctionnel

- Gestion des utilisateurs et comptes.

- Gestion des véhicules et annonces.

- Gestion des réservations.

- Gestion des paiements, wallets et cautions.

- Gestion des litiges et modérations.

- Support client et opérations exceptionnelles.

- Recherche globale et actions rapides.

- Historique des interventions.

## 4. Opérations disponibles

| Module        | Actions                           |
|---------------|-----------------------------------|
| Utilisateurs  | Blocage, déblocage, KYC           |
| Véhicules     | Validation, suspension, archivage |
| Réservations  | Modification, annulation          |
| Paiements     | Remboursements, retenues          |
| Litiges       | Affectation, suivi, clôture       |
| Notifications | Relance, envoi manuel             |

## 5. Workflow principal

1.  Recherche d'un dossier.

2.  Analyse de la demande.

3.  Exécution de l'action autorisée.

4.  Validation si nécessaire.

5.  Notification des parties.

6.  Journalisation.

## 6. Règles métier

- Les actions sensibles peuvent nécessiter une double validation.

- Toutes les interventions sont journalisées.

- Les opérations financières sont transactionnelles.

- Les droits dépendent du rôle.

## 7. Statuts

| Statut     | Description  |
|------------|--------------|
| En cours   | Traitement   |
| En attente | Validation   |
| Exécutée   | Terminée     |
| Annulée    | Non réalisée |
| Échec      | Erreur       |

## 8. Cas d'erreur

- Accès refusé.

- Conflit de modification.

- Opération interdite.

- Erreur technique.

- Données introuvables.

## 9. Permissions

| Action                 | Support | Administrateur | Super Admin |
|------------------------|---------|----------------|-------------|
| Consulter              | Oui     | Oui            | Oui         |
| Modifier               | Oui     | Oui            | Oui         |
| Opérations financières | Non     | Oui            | Oui         |
| Suppression définitive | Non     | Non            | Oui         |

## 10. Exigences non fonctionnelles

- Temps de réponse \<2 s.

- Journal d'audit complet.

- Haute disponibilité.

- Sécurité renforcée.

## 11. Critères d'acceptation

- Chaque intervention est tracée.

- Les permissions sont respectées.

- Les notifications sont envoyées.

- Les opérations sont cohérentes.

## 12. KPI

- Nombre d'interventions.

- Temps moyen de traitement.

- Taux de succès.

- Nombre d'actions sensibles.

- SLA support.
