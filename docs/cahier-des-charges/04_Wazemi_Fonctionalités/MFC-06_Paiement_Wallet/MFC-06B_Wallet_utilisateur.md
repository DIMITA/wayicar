# MFC-06B – Wallet utilisateur

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                             |
|-------------|-----------------------------------------|
| Référence   | MFC-06B                                 |
| Domaine     | Paiement & Wallet                       |
| Priorité    | Élevée                                  |
| Acteurs     | Locataire, Propriétaire, Administrateur |
| Dépendances | MFC-06A, MFC-05, MFC-07                 |

## 2. Objectif

Mettre à disposition un portefeuille électronique permettant de stocker des crédits, recevoir des remboursements, payer des réservations, recevoir des revenus et consulter l'ensemble des mouvements financiers.

## 3. Périmètre fonctionnel

- Consultation du solde.

- Rechargement du portefeuille.

- Paiement d'une réservation avec le Wallet.

- Réception de remboursements et d'avoirs.

- Réception des revenus propriétaires.

- Retrait des fonds (selon les règles).

- Historique détaillé des opérations.

## 4. Types d'opérations

- Crédit.

- Débit.

- Rechargement.

- Remboursement.

- Versement propriétaire.

- Retrait.

- Ajustement administratif.

## 5. Workflow principal

1.  L'utilisateur ouvre son Wallet.

2.  Le système affiche le solde disponible.

3.  L'utilisateur effectue une opération (paiement, rechargement, retrait...).

4.  La transaction est validée.

5.  Le solde est mis à jour.

6.  L'opération est historisée et un reçu est généré si applicable.

## 6. Règles métier

- Chaque utilisateur possède un Wallet unique.

- Le solde ne peut pas devenir négatif sauf autorisation spécifique.

- Les mouvements sont horodatés et auditables.

- Les retraits peuvent être soumis à un KYC renforcé et à des plafonds.

- Les remboursements sont crédités automatiquement lorsque le Wallet est choisi comme destination.

## 7. Statuts

| Statut          | Description                        |
|-----------------|------------------------------------|
| Actif           | Wallet opérationnel                |
| Suspendu        | Utilisation temporairement bloquée |
| En vérification | Contrôles KYC ou conformité        |
| Fermé           | Wallet définitivement désactivé    |

## 8. Cas d'erreur

- Solde insuffisant.

- Plafond de transaction dépassé.

- Échec du rechargement.

- Retrait refusé.

- Wallet suspendu.

## 9. Permissions

| Action              | Utilisateur | Propriétaire | Administrateur |
|---------------------|-------------|--------------|----------------|
| Consulter le Wallet | Oui         | Oui          | Oui            |
| Recharger           | Oui         | Oui          | Oui            |
| Demander un retrait | Oui         | Oui          | Oui            |
| Ajuster un solde    | Non         | Non          | Oui            |

## 10. Notifications

- Wallet crédité.

- Wallet débité.

- Retrait exécuté.

- Retrait refusé.

- Wallet suspendu.

## 11. Exigences non fonctionnelles

- Cohérence transactionnelle.

- Journal d'audit infalsifiable.

- Temps de mise à jour du solde inférieur à 2 secondes.

- Architecture compatible multi-devises.

## 12. Critères d'acceptation

- Le solde est mis à jour après chaque opération validée.

- Toutes les opérations sont historisées.

- Les plafonds et règles KYC sont appliqués.

- Les utilisateurs peuvent consulter leur historique à tout moment.

## 13. KPI

- Nombre de Wallets actifs.

- Montant total des soldes.

- Volume des rechargements.

- Volume des retraits.

- Nombre moyen de transactions par utilisateur.
