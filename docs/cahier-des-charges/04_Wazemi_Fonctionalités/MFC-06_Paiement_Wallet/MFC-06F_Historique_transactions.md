# MFC-06F – Historique des transactions

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-06F                                          |
| Domaine     | Paiement & Wallet                                |
| Priorité    | Élevée                                           |
| Acteurs     | Locataire, Propriétaire, Support, Administrateur |
| Dépendances | MFC-06A à MFC-06E                                |

## 2. Objectif

Centraliser l'ensemble des opérations financières afin d'assurer leur consultation, leur traçabilité, leur export et leur audit.

## 3. Périmètre fonctionnel

- Consultation de toutes les transactions.

- Recherche multicritère.

- Filtres avancés.

- Détail complet de chaque transaction.

- Exports PDF, CSV et Excel.

- Journal d'audit financier.

- Rapprochement avec les réservations et le Wallet.

## 4. Transactions couvertes

- Paiements de réservations.

- Pré-autorisations et cautions.

- Remboursements.

- Versements propriétaires.

- Mouvements du Wallet.

- Frais et commissions.

- Ajustements administratifs.

## 5. Workflow principal

1.  Ouverture de l'historique.

2.  Application des filtres.

3.  Consultation du détail d'une transaction.

4.  Téléchargement d'un justificatif ou export.

5.  Suivi des références PSP et des écritures liées.

## 6. Règles métier

- Chaque transaction possède un identifiant unique.

- Aucune transaction validée ne peut être supprimée.

- Toutes les modifications administratives sont journalisées.

- Les données sont conservées selon la politique de rétention.

- Les utilisateurs n'accèdent qu'à leurs propres transactions.

## 7. Statuts

| Statut     | Description            |
|------------|------------------------|
| En attente | Traitement en cours    |
| Réussie    | Transaction finalisée  |
| Échouée    | Transaction rejetée    |
| Annulée    | Transaction annulée    |
| Remboursée | Transaction remboursée |

## 8. Cas d'erreur

- Transaction introuvable.

- Accès non autorisé.

- Export impossible.

- Référence PSP absente.

- Historique indisponible.

## 9. Permissions

| Action                            | Utilisateur | Support | Administrateur |
|-----------------------------------|-------------|---------|----------------|
| Consulter ses transactions        | Oui         | Oui     | Oui            |
| Exporter l'historique             | Oui         | Oui     | Oui            |
| Consulter toutes les transactions | Non         | Oui     | Oui            |
| Corriger une référence            | Non         | Non     | Oui            |

## 10. Notifications

- Nouvelle transaction enregistrée.

- Export terminé.

- Anomalie détectée.

- Correction administrative effectuée.

## 11. Exigences non fonctionnelles

- Recherche en moins de 2 secondes sur les cas courants.

- Journal d'audit infalsifiable.

- Exports sécurisés.

- Compatibilité avec les outils comptables.

## 12. Critères d'acceptation

- Chaque transaction est consultable avec son détail.

- Les filtres retournent des résultats cohérents.

- Les exports reprennent les données affichées.

- Les références de réservation et de paiement sont traçables.

## 13. KPI

- Nombre total de transactions.

- Temps moyen de recherche.

- Nombre d'exports réalisés.

- Taux d'anomalies détectées.

- Temps moyen de résolution d'une anomalie.
