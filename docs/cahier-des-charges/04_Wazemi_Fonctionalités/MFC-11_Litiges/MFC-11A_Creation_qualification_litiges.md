# MFC-11A – Création et qualification des litiges

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                                |
|-------------|----------------------------------------------------------------------------|
| Référence   | MFC-11A                                                                    |
| Domaine     | Litiges                                                                    |
| Priorité    | Critique                                                                   |
| Acteurs     | Locataire, Propriétaire, Support, Administrateur                           |
| Dépendances | MFC-05 Réservations, MFC-06 Paiements, MFC-08 États des lieux, MFC-10 Avis |

## 2. Objectif

Permettre la création, la qualification et la priorisation des litiges afin d'assurer un traitement cohérent, rapide et traçable dès leur ouverture.

## 3. Périmètre fonctionnel

- Ouverture manuelle ou automatique d'un litige.

- Qualification par catégorie et gravité.

- Contrôle des conditions de recevabilité.

- Association automatique à la réservation concernée.

- Affectation à un gestionnaire.

- Définition de la priorité et du SLA.

- Notifications aux parties.

## 4. Catégories de litiges

- Dommages au véhicule.

- Retard de restitution.

- Annulation ou non-présentation.

- Paiement ou caution.

- Fraude ou usurpation.

- Non-conformité du véhicule.

- Comportement inapproprié.

- Autres.

## 5. Workflow principal

1.  Création du dossier.

2.  Contrôle automatique des critères de recevabilité.

3.  Qualification (catégorie, gravité, priorité).

4.  Affectation à un gestionnaire.

5.  Notification des parties.

6.  Passage en phase d'instruction.

## 6. Règles métier

- Chaque litige est lié à une seule réservation.

- Un identifiant unique est attribué à chaque dossier.

- Les catégories et niveaux de priorité sont configurables.

- Les litiges hors délai peuvent être rejetés selon les règles de la plateforme.

- Les SLA démarrent dès la qualification du dossier.

## 7. Statuts

| Statut         | Description              |
|----------------|--------------------------|
| Brouillon      | Création en cours        |
| Ouvert         | Litige recevable         |
| À qualifier    | Analyse initiale requise |
| Rejeté         | Non recevable            |
| En instruction | Pris en charge           |

## 8. Cas d'erreur

- Réservation introuvable.

- Litige déjà ouvert pour le même motif.

- Données obligatoires manquantes.

- Délai de déclaration dépassé.

- Utilisateur non autorisé.

## 9. Permissions

| Action                     | Locataire | Propriétaire | Support | Administrateur |
|----------------------------|-----------|--------------|---------|----------------|
| Créer un litige            | Oui       | Oui          | Oui     | Oui            |
| Compléter les informations | Oui       | Oui          | Oui     | Oui            |
| Qualifier                  | Non       | Non          | Oui     | Oui            |
| Modifier les catégories    | Non       | Non          | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Création d'un dossier en moins de 3 secondes.

- Journal d'audit complet.

- Traçabilité des changements de qualification.

- Architecture évolutive et sécurisée.

## 11. Critères d'acceptation

- Chaque litige reçoit un identifiant unique.

- La qualification est appliquée selon les règles métier.

- Les parties sont notifiées de l'ouverture.

- Le dossier est transmis à l'instruction avec son niveau de priorité.

## 12. KPI

- Nombre de litiges créés.

- Délai moyen de qualification.

- Répartition par catégorie.

- Taux de rejet.

- Taux de qualification automatique.
