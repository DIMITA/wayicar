# MFC-06 – Paiement & Wallet

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                      |
|-------------|------------------------------------------------------------------|
| Référence   | MFC-06                                                           |
| Domaine     | Paiements & Portefeuille                                         |
| Priorité    | Critique                                                         |
| Phase       | MVP puis enrichissements                                         |
| Acteurs     | Locataire, Propriétaire, Administrateur, Prestataire de paiement |
| Dépendances | MFC-02 KYC, MFC-05 Réservation, MFC-09 Notifications             |

## 2. Objectif

Permettre des paiements sécurisés, la gestion d'un portefeuille électronique, des cautions, des remboursements et des versements aux propriétaires, avec une traçabilité financière complète.

## 3. Périmètre fonctionnel

- Paiement des réservations.

- Pré-autorisation et gestion de la caution.

- Portefeuille électronique (Wallet).

- Remboursements et avoirs.

- Versements aux propriétaires (payouts).

- Historique des transactions.

- Gestion multi-devise.

- Détection de fraude et contrôles financiers.

## 4. Sous-modules

| Référence | Description                            |
|-----------|----------------------------------------|
| MFC-06A   | Paiement d'une réservation             |
| MFC-06B   | Wallet utilisateur                     |
| MFC-06C   | Caution et pré-autorisation            |
| MFC-06D   | Remboursements et avoirs               |
| MFC-06E   | Versements aux propriétaires (Payouts) |
| MFC-06F   | Historique des transactions            |
| MFC-06G   | Factures et reçus                      |
| MFC-06H   | Fraude, conformité et contrôles AML    |

## 5. Workflow principal

1.  Création d'une réservation.

2.  Calcul du montant total.

3.  Autorisation ou capture du paiement.

4.  Blocage éventuel de la caution.

5.  Confirmation de la réservation.

6.  Versement au propriétaire selon les règles de la plateforme.

7.  Clôture financière après la location.

## 6. Moyens de paiement

- Cartes bancaires.

- Mobile Money (MTN, Moov, etc.).

- Portefeuille Wayicar.

- Virement bancaire (professionnels).

- Prestataires tels que FedaPay, Stripe, Paystack ou équivalent selon le pays.

## 7. Règles métier

- Chaque transaction possède un identifiant unique.

- Les paiements sont chiffrés et ne stockent pas les données sensibles des cartes.

- Les versements sont conditionnés au statut de la réservation.

- Les remboursements suivent les politiques d'annulation.

- Les opérations sont entièrement journalisées.

## 8. Permissions

| Action                      | Locataire | Propriétaire | Administrateur |
|-----------------------------|-----------|--------------|----------------|
| Effectuer un paiement       | Oui       | Non          | Oui            |
| Consulter son wallet        | Oui       | Oui          | Oui            |
| Consulter ses transactions  | Oui       | Oui          | Oui            |
| Déclencher un remboursement | Non       | Non          | Oui            |

## 9. Exigences non fonctionnelles

- Conformité PCI-DSS pour les paiements par carte.

- Disponibilité élevée des services financiers.

- Traçabilité complète des opérations.

- Architecture compatible avec plusieurs prestataires de paiement.

## 10. Critères d'acceptation

- Les paiements sont confirmés avant validation définitive de la réservation.

- Le wallet reflète immédiatement les mouvements validés.

- Les remboursements et versements sont historisés.

- Toutes les opérations financières sont auditables.

## 11. KPI

- Taux de réussite des paiements.

- Temps moyen de traitement d'un paiement.

- Montant total traité.

- Taux de remboursements.

- Taux de fraude détectée.
