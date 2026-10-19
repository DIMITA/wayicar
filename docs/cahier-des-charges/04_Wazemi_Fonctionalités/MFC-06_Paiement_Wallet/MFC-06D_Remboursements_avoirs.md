# MFC-06D – Remboursements et avoirs

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                           |
|-------------|-------------------------------------------------------|
| Référence   | MFC-06D                                               |
| Domaine     | Paiement & Wallet                                     |
| Priorité    | Critique                                              |
| Acteurs     | Locataire, Propriétaire, Support, Administrateur, PSP |
| Dépendances | MFC-05D, MFC-05H, MFC-06A, MFC-06B                    |

## 2. Objectif

Gérer les remboursements, les avoirs et les régularisations financières de manière automatisée, sécurisée et traçable, conformément aux politiques de la plateforme.

## 3. Périmètre fonctionnel

- Remboursements totaux et partiels.

- Avoirs crédités sur le Wallet.

- Choix du mode de remboursement.

- Régularisations financières.

- Gestion des remboursements automatiques et manuels.

- Historique et justificatifs.

## 4. Types de remboursement

- Annulation avant départ.

- Annulation pendant la location.

- Remboursement après litige.

- Avoir promotionnel.

- Remboursement exceptionnel validé par l'administrateur.

## 5. Workflow principal

1.  Déclenchement d'un événement ouvrant droit à remboursement.

2.  Calcul automatique du montant.

3.  Choix du canal de remboursement (Wallet ou moyen de paiement d'origine selon les règles).

4.  Validation si nécessaire.

5.  Exécution du remboursement.

6.  Notification et archivage.

## 6. Règles métier

- Le montant est calculé selon la politique d'annulation ou la décision de litige.

- Les remboursements partiels sont autorisés.

- Les avoirs peuvent avoir une durée de validité configurable.

- Chaque remboursement possède un identifiant unique.

- Toute opération est journalisée et réconciliée avec le prestataire de paiement.

## 7. Statuts

| Statut             | Description                    |
|--------------------|--------------------------------|
| À traiter          | En attente                     |
| En cours           | Traitement financier           |
| Remboursé          | Opération terminée             |
| Crédité sur Wallet | Avoir disponible               |
| Refusé             | Demande rejetée                |
| Échoué             | Erreur technique ou financière |

## 8. Cas d'erreur

- Prestataire indisponible.

- Compte bénéficiaire invalide.

- Montant incohérent.

- Double remboursement détecté.

- Transaction introuvable.

## 9. Permissions

| Action                                | Locataire | Propriétaire | Support | Administrateur |
|---------------------------------------|-----------|--------------|---------|----------------|
| Consulter un remboursement            | Oui       | Oui          | Oui     | Oui            |
| Choisir Wallet si autorisé            | Oui       | Oui          | Oui     | Oui            |
| Valider un remboursement exceptionnel | Non       | Non          | Oui     | Oui            |
| Forcer une régularisation             | Non       | Non          | Non     | Oui            |

## 10. Notifications

- Remboursement initié.

- Remboursement effectué.

- Avoir crédité.

- Échec du remboursement.

- Action complémentaire requise.

## 11. Exigences non fonctionnelles

- Traçabilité complète.

- Réconciliation automatique avec les PSP.

- Protection contre les doubles remboursements.

- Conservation des justificatifs.

## 12. Critères d'acceptation

- Le montant remboursé est conforme aux règles applicables.

- Le Wallet est crédité immédiatement lorsqu'il est choisi.

- Chaque remboursement est historisé.

- Les statuts sont synchronisés avec les modules Réservation et Paiement.

## 13. KPI

- Délai moyen de remboursement.

- Taux de remboursements automatiques.

- Montant total remboursé.

- Montant des avoirs émis.

- Taux d'échec des remboursements.
