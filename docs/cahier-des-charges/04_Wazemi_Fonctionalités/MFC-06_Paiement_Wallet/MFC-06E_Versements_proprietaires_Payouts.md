# MFC-06E – Versements aux propriétaires (Payouts)

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                             |
|-------------|---------------------------------------------------------|
| Référence   | MFC-06E                                                 |
| Domaine     | Paiement & Wallet                                       |
| Priorité    | Critique                                                |
| Acteurs     | Propriétaire, Administrateur, PSP                       |
| Dépendances | MFC-05 Réservations, MFC-06A, MFC-06B, MFC-06C, MFC-06D |

## 2. Objectif

Automatiser le calcul, la validation et l'exécution des versements aux propriétaires tout en appliquant les commissions, retenues et règles de conformité de la plateforme.

## 3. Périmètre fonctionnel

- Calcul des revenus nets.

- Application des commissions et taxes.

- Déclenchement des versements.

- Versement vers compte bancaire, Mobile Money ou Wallet.

- Gestion des retenues temporaires.

- Historique des paiements.

- Réconciliation avec les prestataires de paiement.

## 4. Modes de versement

- Virement bancaire.

- Mobile Money.

- Wallet utilisateur.

- Paiement international (Phase 2).

## 5. Workflow principal

1.  La réservation est terminée.

2.  Le système vérifie qu'aucun litige ou retenue n'est en cours.

3.  Le revenu net est calculé.

4.  Le versement est déclenché selon le calendrier configuré.

5.  Le prestataire confirme l'opération.

6.  Le propriétaire reçoit une notification et un justificatif.

## 6. Règles métier

- Aucun versement n'est effectué tant qu'une réservation est inachevée ou bloquée par un litige.

- Les commissions et frais sont calculés automatiquement.

- Les retenues de caution ou ajustements sont déduits avant versement.

- Les versements peuvent être regroupés selon une fréquence configurable.

- Chaque payout possède un identifiant unique et est entièrement journalisé.

## 7. Statuts

| Statut            | Description           |
|-------------------|-----------------------|
| À calculer        | Montant en attente    |
| Prêt au versement | Contrôles terminés    |
| En cours          | Traitement par le PSP |
| Versé             | Paiement exécuté      |
| Retenu            | Blocage temporaire    |
| Échoué            | Versement non abouti  |

## 8. Cas d'erreur

- Coordonnées bancaires invalides.

- Compte Mobile Money indisponible.

- Échec du PSP.

- Litige bloquant le versement.

- Montant incohérent.

## 9. Permissions

| Action                               | Propriétaire | Support    | Administrateur |
|--------------------------------------|--------------|------------|----------------|
| Consulter les versements             | Oui          | Oui        | Oui            |
| Modifier les coordonnées de paiement | Oui          | Assistance | Oui            |
| Déclencher un versement manuel       | Non          | Oui        | Oui            |
| Forcer une retenue                   | Non          | Non        | Oui            |

## 10. Notifications

- Versement programmé.

- Versement exécuté.

- Versement échoué.

- Informations bancaires à mettre à jour.

- Retenue appliquée.

## 11. Exigences non fonctionnelles

- Réconciliation automatique avec les PSP.

- Journal d'audit complet.

- Support multi-devises.

- Haute disponibilité du service.

## 12. Critères d'acceptation

- Le montant net est correctement calculé.

- Les commissions et retenues sont détaillées.

- Le versement est historisé avec sa référence.

- Le propriétaire reçoit une notification et un justificatif.

## 13. KPI

- Délai moyen de versement.

- Montant total versé aux propriétaires.

- Taux d'échec des versements.

- Nombre de versements en attente.

- Temps moyen de résolution des échecs.
