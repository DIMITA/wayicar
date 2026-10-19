# MFC-05H – Gestion des litiges et résolution des conflits (Phase 2)

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-05H                                          |
| Domaine     | Réservations / Litiges                           |
| Priorité    | Phase 2                                          |
| Acteurs     | Locataire, Propriétaire, Support, Administrateur |
| Dépendances | MFC-05A à MFC-05G, MFC-06, MFC-07, MFC-08 Avis   |

## 2. Objectif

Permettre l'ouverture, l'instruction, la médiation et la résolution des litiges liés aux réservations tout en assurant une traçabilité complète, un traitement équitable et la protection des intérêts des différentes parties.

## 3. Périmètre fonctionnel

- Ouverture d'un dossier de litige.

- Dépôt de preuves (photos, vidéos, documents, messages).

- Classification automatique du litige.

- Messagerie dédiée entre les parties et le support.

- Médiation et arbitrage par Wayicar.

- Décisions financières (remboursement, indemnisation, retenue de caution).

- Clôture et archivage du dossier.

## 4. Types de litiges

- Dommages sur le véhicule.

- Retard de restitution.

- Véhicule non conforme à l'annonce.

- Absence du propriétaire ou du locataire.

- Paiement ou remboursement contesté.

- Nettoyage insuffisant.

- Objets oubliés.

- Fraude ou utilisation abusive.

## 5. Workflow principal

1.  Ouverture du dossier depuis une réservation.

2.  Qualification automatique et attribution d'un niveau de priorité.

3.  Collecte des preuves auprès des parties.

4.  Analyse par le support ou un médiateur.

5.  Décision et traitement financier si nécessaire.

6.  Notification des parties et clôture du dossier.

## 6. Règles métier

- Un litige doit être rattaché à une réservation existante.

- Les preuves sont horodatées et conservées dans le dossier.

- Chaque décision est motivée et historisée.

- Les remboursements ou retenues de caution suivent la décision finale.

- Les délais d'ouverture et de contestation sont configurables.

- Les dossiers peuvent être rouverts uniquement selon une politique définie.

## 7. Statuts

| Statut                | Description                        |
|-----------------------|------------------------------------|
| Ouvert                | Litige enregistré                  |
| En attente de preuves | Documents complémentaires demandés |
| En analyse            | Instruction par le support         |
| En médiation          | Échanges entre les parties         |
| Résolu                | Décision rendue                    |
| Clos                  | Dossier archivé                    |

## 8. Cas d'erreur

- Réservation inexistante.

- Preuves non exploitables.

- Délai de contestation dépassé.

- Documents corrompus.

- Conflit avec un dossier déjà ouvert.

## 9. Permissions

| Action               | Locataire | Propriétaire | Support | Administrateur |
|----------------------|-----------|--------------|---------|----------------|
| Ouvrir un litige     | Oui       | Oui          | Oui     | Oui            |
| Ajouter des preuves  | Oui       | Oui          | Oui     | Oui            |
| Rendre une décision  | Non       | Non          | Oui     | Oui            |
| Modifier la décision | Non       | Non          | Non     | Oui            |

## 10. Notifications

- Litige ouvert.

- Preuves complémentaires demandées.

- Nouvelle réponse dans le dossier.

- Décision rendue.

- Remboursement ou retenue exécuté.

## 11. Exigences non fonctionnelles

- Journal d'audit complet et infalsifiable.

- Stockage sécurisé des preuves.

- Gestion des droits d'accès aux dossiers.

- Suivi des délais de traitement (SLA).

## 12. Critères d'acceptation

- Chaque litige est lié à une réservation.

- Les preuves sont accessibles aux personnes autorisées.

- Les décisions sont historisées et notifiées.

- Les opérations financières sont synchronisées avec le module Paiements.

## 13. KPI

- Nombre de litiges ouverts.

- Délai moyen de résolution.

- Taux de résolution amiable.

- Montant total des remboursements et indemnisations.

- Taux de réouverture des dossiers.
