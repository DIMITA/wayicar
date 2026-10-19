# MFC-11 – Litiges

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                                                                 |
|-------------|---------------------------------------------------------------------------------------------|
| Référence   | MFC-11                                                                                      |
| Domaine     | Litiges & Résolution des conflits                                                           |
| Priorité    | Critique                                                                                    |
| Phase       | MVP puis enrichissements                                                                    |
| Acteurs     | Locataire, Propriétaire, Support, Médiateur, Administrateur                                 |
| Dépendances | MFC-05 Réservations, MFC-06 Paiements, MFC-07 Contrats, MFC-08 États des lieux, MFC-10 Avis |

## 2. Objectif

Fournir un processus structuré de déclaration, d'instruction, de médiation et de résolution des litiges afin de protéger les utilisateurs et la plateforme tout en garantissant une traçabilité complète.

## 3. Périmètre fonctionnel

- Création et suivi des dossiers de litige.

- Collecte des preuves et pièces justificatives.

- Médiation entre les parties.

- Gestion des décisions.

- Retenue ou libération de caution.

- Transmission aux assurances (Phase 2).

- Journal d'audit complet.

- Tableaux de bord et statistiques.

## 4. Sous-modules

| Référence | Description                                  |
|-----------|----------------------------------------------|
| MFC-11A   | Création et qualification des litiges        |
| MFC-11B   | Gestion des preuves et pièces justificatives |
| MFC-11C   | Instruction et médiation                     |
| MFC-11D   | Décisions, indemnisations et clôture         |
| MFC-11E   | Historique, audit et reporting               |

## 5. Workflow principal

1.  Déclaration d'un litige.

2.  Qualification automatique ou manuelle.

3.  Collecte des preuves.

4.  Instruction par le support ou un médiateur.

5.  Décision et application des mesures.

6.  Notification des parties.

7.  Clôture et archivage.

## 6. Règles métier

- Chaque litige est rattaché à une réservation.

- Les preuves sont horodatées et conservées.

- Les décisions sont motivées et historisées.

- Les délais de réponse et de traitement sont configurables (SLA).

- Les actions impactant les paiements ou cautions sont journalisées.

## 7. Permissions

| Action                  | Locataire | Propriétaire | Support | Administrateur |
|-------------------------|-----------|--------------|---------|----------------|
| Déclarer un litige      | Oui       | Oui          | Oui     | Oui            |
| Ajouter des preuves     | Oui       | Oui          | Oui     | Oui            |
| Consulter son dossier   | Oui       | Oui          | Oui     | Oui            |
| Prendre une décision    | Non       | Non          | Oui     | Oui            |
| Clôturer définitivement | Non       | Non          | Non     | Oui            |

## 8. Exigences non fonctionnelles

- Traçabilité complète.

- Sécurité des preuves.

- Gestion des SLA.

- Architecture évolutive.

- Conformité avec les exigences réglementaires applicables.

## 9. Critères d'acceptation

- Chaque litige suit un workflow défini.

- Les preuves sont consultables.

- Les décisions sont historisées.

- Les notifications sont envoyées à chaque étape importante.

## 10. KPI

- Taux de litiges par réservation.

- Délai moyen de résolution.

- Taux de résolution amiable.

- Montant moyen des indemnisations.

- Taux de contestation des décisions.
