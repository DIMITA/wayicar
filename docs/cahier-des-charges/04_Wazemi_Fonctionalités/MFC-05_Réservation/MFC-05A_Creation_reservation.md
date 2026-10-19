# MFC-05A – Création d'une réservation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                             |
|-------------|-----------------------------------------|
| Référence   | MFC-05A                                 |
| Domaine     | Réservations                            |
| Priorité    | Critique                                |
| Acteurs     | Locataire, Propriétaire, Administrateur |
| Dépendances | MFC-02, MFC-03, MFC-04, MFC-07          |

## 2. Objectif

Permettre à un locataire de créer une demande de réservation fiable et sécurisée en sélectionnant un véhicule disponible, les dates de location et les options souhaitées.

## 3. Périmètre fonctionnel

- Création d'une demande de réservation.

- Sélection des dates et heures.

- Choix du lieu de prise en charge et de restitution.

- Ajout d'options (livraison, siège bébé, conducteur additionnel, etc.).

- Calcul du prix estimatif en temps réel.

- Validation des prérequis avant confirmation.

## 4. Données collectées

- Identifiant du véhicule.

- Identité du locataire.

- Dates et heures de début/fin.

- Lieu de prise en charge et de restitution.

- Options sélectionnées.

- Prix détaillé (location, options, frais, caution, taxes).

- Devise.

## 5. Workflow principal

1.  Le locataire ouvre la fiche d'un véhicule.

2.  Il sélectionne les dates et heures souhaitées.

3.  Le système vérifie la disponibilité et les conditions d'éligibilité (KYC, âge, permis, etc.).

4.  Le prix est calculé en temps réel.

5.  Le locataire confirme sa demande.

6.  La réservation passe au statut 'En attente' ou 'Confirmée' selon les règles du véhicule.

## 6. Règles métier

- Le véhicule doit être disponible sur toute la période demandée.

- Le locataire doit satisfaire aux exigences KYC et de permis.

- Les réservations en conflit sont refusées.

- Le prix affiché correspond au moteur tarifaire actif.

- Les options sélectionnées sont intégrées au montant total.

- Une réservation instantanée est confirmée automatiquement lorsque cette option est activée.

## 7. Statuts

| Statut     | Description                                   |
|------------|-----------------------------------------------|
| Brouillon  | Création en cours                             |
| En attente | En attente d'acceptation ou de paiement       |
| Confirmée  | Réservation validée                           |
| Refusée    | Conditions non remplies ou refus propriétaire |
| Expirée    | Demande non finalisée dans le délai imparti   |

## 8. Cas d'erreur

- Véhicule indisponible.

- Dates invalides ou chevauchantes.

- KYC incomplet.

- Permis non conforme.

- Erreur de calcul tarifaire.

- Session expirée.

## 9. Permissions

| Action                    | Locataire | Propriétaire | Administrateur |
|---------------------------|-----------|--------------|----------------|
| Créer une réservation     | Oui       | Non          | Oui            |
| Consulter une demande     | Oui       | Oui          | Oui            |
| Modifier avant validation | Oui       | Non          | Oui            |
| Supprimer un brouillon    | Oui       | Non          | Oui            |

## 10. Notifications

- Demande de réservation créée.

- Confirmation de réception.

- Action du propriétaire requise.

- Réservation confirmée ou refusée.

## 11. Exigences non fonctionnelles

- Temps de calcul tarifaire inférieur à 1 seconde.

- Vérification atomique de la disponibilité pour éviter les doubles réservations.

- Traçabilité complète des actions.

- Compatibilité web et mobile.

## 12. Critères d'acceptation

- Une demande valide est créée avec toutes les informations requises.

- Les conflits de calendrier sont détectés avant validation.

- Le prix affiché correspond au prix enregistré.

- Chaque création de réservation est historisée et notifiée.

## 13. KPI

- Nombre de demandes créées.

- Taux d'abandon avant confirmation.

- Délai moyen de création.

- Taux de conversion demande → réservation confirmée.

- Nombre de conflits de disponibilité détectés.
