# MFC-06A – Paiement d'une réservation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                      |
|-------------|------------------------------------------------------------------|
| Référence   | MFC-06A                                                          |
| Domaine     | Paiement & Wallet                                                |
| Priorité    | Critique                                                         |
| Acteurs     | Locataire, Propriétaire, Administrateur, Prestataire de paiement |
| Dépendances | MFC-05 Réservation, MFC-06, MFC-02 KYC                           |

## 2. Objectif

Permettre au locataire de régler une réservation de manière sécurisée, avec autorisation, capture du paiement, gestion des échecs et synchronisation immédiate avec la réservation.

## 3. Périmètre fonctionnel

- Paiement unique ou fractionné (Phase 2).

- Pré-autorisation puis capture.

- Paiement par carte bancaire.

- Paiement Mobile Money.

- Paiement via Wallet Wayicar.

- Paiement multi-devise.

- Gestion des échecs et des nouvelles tentatives.

- Reçus et confirmations automatiques.

## 4. Données de paiement

- Identifiant de réservation.

- Montant détaillé (location, options, frais, taxes, caution).

- Devise.

- Moyen de paiement.

- Référence de transaction.

- Statut du paiement.

- Date et heure.

## 5. Workflow principal

1.  Le locataire confirme sa réservation.

2.  Le système calcule le montant total.

3.  Le locataire choisit un moyen de paiement.

4.  Le prestataire autorise puis traite le paiement.

5.  Le système confirme la transaction et met à jour la réservation.

6.  Le reçu est généré et envoyé.

## 6. Règles métier

- Le paiement doit être validé avant la confirmation définitive de la réservation (hors exceptions configurées).

- Chaque transaction possède un identifiant unique.

- Les données sensibles des cartes ne sont jamais stockées par Wayicar.

- Les tentatives échouées sont historisées.

- Les paiements sont protégés contre les doublons.

## 7. Statuts

| Statut     | Description                 |
|------------|-----------------------------|
| En attente | Paiement initié             |
| Autorisé   | Pré-autorisation obtenue    |
| Payé       | Paiement capturé            |
| Échoué     | Paiement refusé             |
| Expiré     | Session de paiement expirée |
| Annulé     | Paiement annulé             |

## 8. Cas d'erreur

- Fonds insuffisants.

- Carte expirée ou invalide.

- Échec Mobile Money.

- Timeout du prestataire.

- Montant incohérent.

- Double tentative de paiement.

## 9. Permissions

| Action                  | Locataire | Propriétaire | Administrateur |
|-------------------------|-----------|--------------|----------------|
| Effectuer un paiement   | Oui       | Non          | Oui            |
| Consulter le statut     | Oui       | Oui          | Oui            |
| Relancer un paiement    | Oui       | Non          | Oui            |
| Annuler une transaction | Non       | Non          | Oui            |

## 10. Notifications

- Paiement en attente.

- Paiement réussi.

- Paiement échoué.

- Nouvelle tentative requise.

- Reçu disponible.

## 11. Exigences non fonctionnelles

- Conformité PCI-DSS.

- Chiffrement TLS des échanges.

- Haute disponibilité.

- Journal d'audit complet.

- Architecture compatible avec plusieurs PSP (FedaPay, Stripe, Paystack, etc.).

## 12. Critères d'acceptation

- Le paiement confirmé active la réservation.

- Le reçu est généré automatiquement.

- Les échecs sont correctement gérés et journalisés.

- Le statut financier est synchronisé avec la réservation.

## 13. KPI

- Taux de réussite des paiements.

- Temps moyen de traitement.

- Taux d'abandon sur la page de paiement.

- Répartition par moyen de paiement.

- Nombre de paiements échoués.
