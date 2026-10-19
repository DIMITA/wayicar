# MFC-06C – Caution et pré-autorisation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                            |
|-------------|--------------------------------------------------------|
| Référence   | MFC-06C                                                |
| Domaine     | Paiement & Wallet                                      |
| Priorité    | Critique                                               |
| Acteurs     | Locataire, Propriétaire, Administrateur, PSP           |
| Dépendances | MFC-05 Réservations, MFC-06A Paiement, MFC-05H Litiges |

## 2. Objectif

Gérer les cautions et les pré-autorisations afin de protéger les parties, sécuriser les transactions et automatiser les libérations ou retenues selon l'issue de la location.

## 3. Périmètre fonctionnel

- Calcul du montant de la caution.

- Pré-autorisation bancaire ou blocage Wallet.

- Libération automatique après restitution.

- Retenue partielle ou totale en cas de dommage.

- Gestion des expirations de pré-autorisation.

- Historique complet des opérations.

## 4. Sources de caution

- Carte bancaire (pré-autorisation).

- Wallet utilisateur.

- Mobile Money (si supporté par le PSP).

- Caution personnalisée par véhicule, catégorie ou propriétaire.

## 5. Workflow principal

1.  Calcul du montant de la caution.

2.  Blocage des fonds avant ou lors du check-in.

3.  Conservation pendant la location.

4.  Analyse des éventuels dommages au check-out.

5.  Libération ou retenue selon la décision.

6.  Notification et historisation.

## 6. Règles métier

- La caution est distincte du paiement de la réservation.

- Le montant est configurable par véhicule ou catégorie.

- Aucune retenue ne peut être effectuée sans justification ou décision conforme au processus de litige.

- Les libérations automatiques interviennent après expiration du délai de contestation lorsque aucun incident n'est déclaré.

- Chaque mouvement est tracé et réconcilié avec le prestataire de paiement.

## 7. Statuts

| Statut            | Description                         |
|-------------------|-------------------------------------|
| À autoriser       | En attente de blocage               |
| Pré-autorisée     | Fonds bloqués                       |
| Libérée           | Fonds restitués                     |
| Retenue partielle | Une partie conservée                |
| Retenue totale    | Caution entièrement prélevée        |
| Expirée           | Pré-autorisation arrivée à échéance |

## 8. Cas d'erreur

- Pré-autorisation refusée.

- Fonds insuffisants.

- Expiration avant clôture de la réservation.

- Échec de libération.

- Montant incohérent.

## 9. Permissions

| Action                | Locataire | Propriétaire | Support | Administrateur |
|-----------------------|-----------|--------------|---------|----------------|
| Consulter la caution  | Oui       | Oui          | Oui     | Oui            |
| Demander une retenue  | Non       | Oui          | Oui     | Oui            |
| Valider une retenue   | Non       | Non          | Oui     | Oui            |
| Forcer une libération | Non       | Non          | Non     | Oui            |

## 10. Notifications

- Caution pré-autorisée.

- Caution libérée.

- Retenue de caution initiée.

- Retenue validée.

- Échec de pré-autorisation.

## 11. Exigences non fonctionnelles

- Conformité PCI-DSS.

- Journal d'audit complet.

- Synchronisation avec les PSP en temps réel.

- Idempotence des opérations financières.

## 12. Critères d'acceptation

- La caution est bloquée avant le début de la location selon les règles.

- La libération intervient automatiquement lorsqu'aucun litige n'est ouvert.

- Les retenues sont justifiées et historisées.

- Les statuts sont synchronisés avec la réservation et le module Litiges.

## 13. KPI

- Taux de réussite des pré-autorisations.

- Délai moyen de libération.

- Montant total des cautions bloquées.

- Taux de retenues de caution.

- Nombre de litiges impliquant une caution.
