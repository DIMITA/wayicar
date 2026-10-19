# MFC-05D – Annulation et remboursement

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                               |
|-------------|-----------------------------------------------------------|
| Référence   | MFC-05D                                                   |
| Domaine     | Réservations                                              |
| Priorité    | Critique                                                  |
| Acteurs     | Locataire, Propriétaire, Administrateur, Service Paiement |
| Dépendances | MFC-05A à MFC-05C, MFC-07 Paiements                       |

## 2. Objectif

Permettre l'annulation d'une réservation dans le respect des politiques de la plateforme, avec un traitement automatique des remboursements, pénalités et remises en disponibilité du véhicule.

## 3. Périmètre fonctionnel

- Annulation par le locataire.

- Annulation par le propriétaire.

- Annulation administrative.

- Gestion des cas de force majeure.

- Calcul automatique des remboursements et pénalités.

- Libération du calendrier.

- Historique et justificatifs d'annulation.

## 4. Politiques d'annulation

- Politique flexible.

- Politique modérée.

- Politique stricte.

- Politique personnalisée par catégorie de véhicule ou propriétaire.

- Traitement spécifique des cas de force majeure.

## 5. Workflow principal

1.  Une demande d'annulation est initiée.

2.  Le système identifie la politique applicable.

3.  Le montant remboursable et les éventuelles pénalités sont calculés.

4.  Le remboursement ou la régularisation est déclenché.

5.  Le calendrier est mis à jour.

6.  Les parties reçoivent une notification et la réservation est historisée.

## 6. Règles métier

- Le remboursement dépend de la politique d'annulation en vigueur au moment de la réservation.

- Les frais de service peuvent être remboursés ou conservés selon les règles de la plateforme.

- Une annulation du propriétaire peut entraîner des pénalités ou impacter son classement.

- Les cas de force majeure peuvent déroger aux règles standard après validation.

- Chaque annulation est tracée et justifiée.

## 7. Statuts

| Statut                 | Description              |
|------------------------|--------------------------|
| Demande d'annulation   | Traitement en cours      |
| Annulée                | Réservation annulée      |
| Remboursement en cours | Traitement financier     |
| Remboursée             | Remboursement terminé    |
| Refusée                | Annulation non autorisée |

## 8. Cas d'erreur

- Demande hors délai.

- Remboursement impossible.

- Conflit avec un litige en cours.

- Erreur du prestataire de paiement.

- Montant incohérent.

## 9. Permissions

| Action                               | Locataire | Propriétaire | Administrateur |
|--------------------------------------|-----------|--------------|----------------|
| Demander une annulation              | Oui       | Oui          | Oui            |
| Valider une dérogation               | Non       | Non          | Oui            |
| Consulter le calcul du remboursement | Oui       | Oui          | Oui            |
| Forcer une annulation                | Non       | Non          | Oui            |

## 10. Notifications

- Demande d'annulation reçue.

- Annulation confirmée.

- Remboursement initié.

- Remboursement effectué.

- Pénalité appliquée le cas échéant.

## 11. Exigences non fonctionnelles

- Calcul automatique et traçable des remboursements.

- Synchronisation immédiate avec le calendrier.

- Journal d'audit des décisions.

- Intégration sécurisée avec le prestataire de paiement.

## 12. Critères d'acceptation

- Le montant remboursé respecte la politique applicable.

- Le véhicule redevient disponible selon les règles définies.

- Les notifications sont envoyées aux parties concernées.

- Chaque annulation est historisée.

## 13. KPI

- Taux d'annulation.

- Délai moyen de remboursement.

- Montant total remboursé.

- Taux d'annulations par le propriétaire.

- Nombre de dérogations pour force majeure.
