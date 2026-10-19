# MFC-13A – Gestion des utilisateurs, rôles et permissions

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                             |
|-------------|---------------------------------------------------------|
| Référence   | MFC-13A                                                 |
| Domaine     | Administration                                          |
| Priorité    | Critique                                                |
| Acteurs     | Super Administrateur, Administrateur, Support, Auditeur |
| Dépendances | MFC-01 Comptes, MFC-13 Administration                   |

## 2. Objectif

Permettre la gestion sécurisée des utilisateurs internes, des rôles, des permissions et des politiques d'accès afin de garantir une administration conforme au principe du moindre privilège.

## 3. Périmètre fonctionnel

- Création, modification et désactivation des comptes administratifs.

- Gestion des rôles et groupes.

- Gestion fine des permissions (RBAC).

- Attribution et retrait des droits.

- Réinitialisation des accès.

- Activation du MFA.

- Blocage et déblocage des comptes.

- Historique des changements de droits.

## 4. Rôles recommandés

| Rôle                 | Responsabilités                        |
|----------------------|----------------------------------------|
| Super Administrateur | Gestion complète de la plateforme      |
| Administrateur       | Administration métier et configuration |
| Support              | Assistance opérationnelle              |
| Modérateur           | Gestion des contenus et avis           |
| Auditeur             | Consultation et audit uniquement       |

## 5. Workflow principal

1.  Création d'un compte administrateur.

2.  Attribution d'un rôle.

3.  Activation des permissions.

4.  Validation (double approbation pour les rôles sensibles).

5.  Connexion avec MFA.

6.  Journalisation des actions.

## 6. Règles métier

- Chaque utilisateur possède au moins un rôle.

- Les permissions sont héritées des rôles avec possibilité d'exceptions contrôlées.

- Le MFA est obligatoire pour les comptes privilégiés.

- Les changements de rôles sont immédiatement tracés.

- Les comptes inactifs peuvent être désactivés automatiquement selon une politique configurable.

## 7. Statuts

| Statut     | Description                         |
|------------|-------------------------------------|
| Actif      | Compte opérationnel                 |
| Suspendu   | Accès temporairement bloqué         |
| Désactivé  | Compte désactivé                    |
| En attente | Activation ou validation requise    |
| Verrouillé | Suite à des tentatives de connexion |

## 8. Cas d'erreur

- Rôle inexistant.

- Permissions incompatibles.

- Échec d'activation MFA.

- Compte déjà existant.

- Accès refusé.

## 9. Permissions

| Action                   | Support | Administrateur | Super Admin | Auditeur |
|--------------------------|---------|----------------|-------------|----------|
| Créer un compte          | Non     | Oui            | Oui         | Non      |
| Attribuer un rôle        | Non     | Oui            | Oui         | Non      |
| Supprimer un compte      | Non     | Non            | Oui         | Non      |
| Consulter les journaux   | Oui     | Oui            | Oui         | Oui      |
| Modifier les permissions | Non     | Oui            | Oui         | Non      |

## 10. Exigences non fonctionnelles

- Authentification MFA.

- Journal d'audit infalsifiable.

- Temps de propagation des droits inférieur à 30 secondes.

- Conformité aux bonnes pratiques OWASP et principe du moindre privilège.

## 11. Critères d'acceptation

- Les rôles sont correctement attribués.

- Les permissions sont appliquées immédiatement.

- Les actions sont historisées.

- Les comptes privilégiés nécessitent le MFA.

## 12. KPI

- Nombre de comptes administratifs.

- Taux d'utilisation du MFA.

- Nombre de changements de rôles.

- Tentatives d'accès refusées.

- Délai moyen d'attribution des droits.
