# MFC-11E – Historique, audit et reporting

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                          |
|-------------|------------------------------------------------------|
| Référence   | MFC-11E                                              |
| Domaine     | Litiges                                              |
| Priorité    | Élevée                                               |
| Acteurs     | Support, Médiateur, Administrateur, Direction, Audit |
| Dépendances | MFC-11A à MFC-11D                                    |

## 2. Objectif

Conserver l'historique complet des litiges, garantir une piste d'audit exhaustive et fournir des tableaux de bord et rapports permettant le pilotage opérationnel, financier et réglementaire.

## 3. Périmètre fonctionnel

- Historique complet des dossiers.

- Journal d'audit des actions.

- Recherche multicritère.

- Tableaux de bord opérationnels.

- Rapports de performance et conformité.

- Exports CSV, Excel et PDF.

- Archivage et politique de rétention.

## 4. Données historisées

- Création et évolution du dossier.

- Changements de statut.

- Preuves et pièces justificatives.

- Échanges entre les parties.

- Décisions et motivations.

- Opérations financières.

- Utilisateurs intervenants.

- Horodatages et journal d'audit.

## 5. Workflow principal

1.  Clôture du dossier.

2.  Archivage automatique.

3.  Indexation des données.

4.  Consultation ou export autorisé.

5.  Production des rapports.

6.  Application de la politique de conservation.

## 6. Règles métier

- Chaque action est historisée avec son auteur et son horodatage.

- Les journaux d'audit sont immuables.

- Les exports sont soumis aux droits d'accès.

- Les rapports sont générés à partir des données validées.

- Les durées de conservation sont configurables.

## 7. Statuts

| Statut    | Description                         |
|-----------|-------------------------------------|
| Actif     | Dossier consultable                 |
| Archivé   | Conservé selon la politique         |
| Restauré  | Réouvert à la consultation          |
| Expiré    | Fin de conservation                 |
| Anonymisé | Données traitées selon la politique |

## 8. Cas d'erreur

- Historique introuvable.

- Export impossible.

- Accès non autorisé.

- Erreur d'indexation.

- Journal d'audit indisponible.

## 9. Permissions

| Action                       | Support | Médiateur | Administrateur | Audit/Direction |
|------------------------------|---------|-----------|----------------|-----------------|
| Consulter les dossiers       | Oui     | Oui       | Oui            | Oui             |
| Exporter les rapports        | Oui     | Oui       | Oui            | Oui             |
| Configurer la rétention      | Non     | Non       | Oui            | Non             |
| Consulter le journal d'audit | Oui     | Oui       | Oui            | Oui             |

## 10. Exigences non fonctionnelles

- Journal d'audit infalsifiable.

- Recherche performante.

- Archivage chiffré.

- Haute disponibilité.

- Scalabilité pour de grands volumes.

## 11. Critères d'acceptation

- Chaque événement est historisé.

- Les rapports reflètent les données validées.

- Les exports respectent les autorisations.

- Les archives sont consultables pendant la durée de conservation.

## 12. KPI

- Nombre de litiges archivés.

- Temps moyen de résolution.

- Respect des SLA.

- Taux de résolution amiable.

- Montants indemnisés.

- Nombre de recours.

- Temps de génération des rapports.
