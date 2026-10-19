# MFC-11D – Décisions, indemnisations et clôture

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                        |
|-------------|--------------------------------------------------------------------|
| Référence   | MFC-11D                                                            |
| Domaine     | Litiges                                                            |
| Priorité    | Critique                                                           |
| Acteurs     | Support, Médiateur, Administrateur, Locataire, Propriétaire        |
| Dépendances | MFC-06 Paiements, MFC-06C Caution, MFC-06D Remboursements, MFC-11C |

## 2. Objectif

Formaliser les décisions finales prises à l'issue d'un litige, appliquer les conséquences financières ou contractuelles, notifier les parties et clôturer le dossier de manière traçable.

## 3. Périmètre fonctionnel

- Validation de la décision finale.

- Retenue, libération ou ajustement de la caution.

- Remboursements et indemnisations.

- Versements compensatoires.

- Application de sanctions contractuelles si applicable.

- Notification des parties.

- Clôture administrative et financière du dossier.

## 4. Types de décisions

- Litige rejeté.

- Accord amiable validé.

- Retenue partielle de caution.

- Retenue totale de caution.

- Remboursement total ou partiel.

- Indemnisation d'une partie.

- Transmission à l'assureur (Phase 2).

## 5. Workflow principal

1.  Réception de la recommandation.

2.  Validation par l'autorité compétente.

3.  Calcul des impacts financiers.

4.  Exécution des opérations de paiement.

5.  Notification des parties.

6.  Clôture et archivage du dossier.

## 6. Règles métier

- Chaque décision doit être motivée.

- Les impacts financiers sont exécutés uniquement après validation.

- Les opérations de paiement sont traçables et réconciliées.

- Les décisions définitives sont immuables, hors procédure de recours.

- Les modules Paiements, Wallet et Comptabilité sont synchronisés.

## 7. Statuts

| Statut              | Description               |
|---------------------|---------------------------|
| Décision en attente | Validation finale requise |
| Décision validée    | Prête à exécution         |
| Paiement en cours   | Traitement financier      |
| Clôturé             | Dossier terminé           |
| Recours             | Décision contestée        |

## 8. Cas d'erreur

- Échec de paiement.

- Montant incohérent.

- Caution indisponible.

- Double exécution.

- Notification impossible.

## 9. Permissions

| Action                              | Locataire | Propriétaire | Support | Administrateur |
|-------------------------------------|-----------|--------------|---------|----------------|
| Consulter la décision               | Oui       | Oui          | Oui     | Oui            |
| Valider une décision                | Non       | Non          | Oui     | Oui            |
| Exécuter les opérations financières | Non       | Non          | Oui     | Oui            |
| Annuler une décision                | Non       | Non          | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Traçabilité complète des décisions.

- Journal d'audit infalsifiable.

- Transactions financières sécurisées.

- Synchronisation temps réel avec les modules financiers.

## 11. Critères d'acceptation

- Les décisions sont correctement motivées et enregistrées.

- Les opérations financières correspondent à la décision.

- Les parties sont notifiées.

- Le dossier est clôturé et archivé.

## 12. KPI

- Temps moyen entre décision et clôture.

- Taux d'exécution financière sans erreur.

- Montant total des indemnisations.

- Taux de recours.

- Taux de clôture dans les SLA.
