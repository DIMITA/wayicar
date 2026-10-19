# MFC-03E – Tarification et règles de prix

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                    |
|-------------|------------------------------------------------|
| Référence   | MFC-03E                                        |
| Domaine     | Gestion tarifaire                              |
| Priorité    | Critique                                       |
| Acteurs     | Propriétaire, Locataire, Administrateur        |
| Dépendances | MFC-03D, MFC-04 Réservations, MFC-07 Paiements |

## 2. Objectif

Permettre aux propriétaires de définir des règles tarifaires flexibles tout en garantissant un calcul fiable et transparent des montants facturés aux locataires.

## 3. Périmètre fonctionnel

- Prix journalier de base.

- Tarifs horaires (si activés).

- Tarifs saisonniers.

- Réductions longue durée.

- Suppléments (livraison, kilométrage, conducteur additionnel…).

- Promotions.

- Prix minimum et maximum.

- Simulation tarifaire.

## 4. Composants tarifaires

- Prix journalier.

- Caution.

- Frais de service Wayicar.

- Frais de livraison.

- Options payantes.

- Taxes applicables.

- Assurance complémentaire (si proposée).

## 5. Workflow principal

1.  Le propriétaire définit ses règles tarifaires.

2.  Le système valide les valeurs.

3.  Le locataire effectue une simulation.

4.  Le prix est calculé selon les règles applicables.

5.  Le montant est figé lors de la confirmation de réservation.

## 6. Règles métier

- Le prix final est calculé automatiquement à partir des règles actives.

- Une seule promotion principale est appliquée sauf configuration contraire.

- Les réductions longue durée sont calculées après le prix de base.

- Les frais obligatoires sont affichés avant confirmation.

- Les modifications tarifaires n'affectent pas les réservations déjà confirmées.

## 7. Statuts

| Statut    | Description                   |
|-----------|-------------------------------|
| Brouillon | Règles en préparation         |
| Actif     | Tarification appliquée        |
| Planifié  | Application à une date future |
| Expiré    | Règle arrivée à échéance      |
| Suspendu  | Désactivé temporairement      |

## 8. Cas d'erreur

- Prix inférieur au minimum autorisé.

- Dates de validité incohérentes.

- Conflit entre règles tarifaires.

- Devise non prise en charge.

## 9. Permissions

| Action                   | Propriétaire | Support    | Administrateur |
|--------------------------|--------------|------------|----------------|
| Créer une règle          | Oui          | Assistance | Oui            |
| Modifier une règle       | Oui          | Assistance | Oui            |
| Supprimer une règle      | Oui          | Assistance | Oui            |
| Forcer une désactivation | Non          | Non        | Oui            |

## 10. Notifications

- Tarification mise à jour.

- Promotion arrivée à échéance.

- Erreur de configuration détectée.

## 11. Exigences non fonctionnelles

- Calcul du prix en moins d'une seconde.

- Traçabilité des changements.

- Prise en charge multi-devise (Phase 2).

- Historique des versions tarifaires.

## 12. Critères d'acceptation

- Le prix affiché correspond aux règles actives.

- Les frais sont détaillés avant paiement.

- Les réservations confirmées conservent leur prix.

- Les conflits tarifaires sont détectés.

## 13. KPI

- Prix moyen par jour.

- Taux d'utilisation des promotions.

- Revenu moyen par véhicule.

- Nombre de modifications tarifaires.

- Taux d'erreurs tarifaires.
