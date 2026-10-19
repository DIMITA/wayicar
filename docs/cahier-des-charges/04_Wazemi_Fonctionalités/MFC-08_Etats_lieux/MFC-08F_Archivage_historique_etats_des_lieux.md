# MFC-08F – Archivage et historique des états des lieux

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                           |
|-------------|-------------------------------------------------------|
| Référence   | MFC-08F                                               |
| Domaine     | États des lieux                                       |
| Priorité    | Élevée                                                |
| Acteurs     | Locataire, Propriétaire, Support, Administrateur      |
| Dépendances | MFC-08A à MFC-08E, MFC-07D Archivage, MFC-07G Preuves |

## 2. Objectif

Assurer la conservation sécurisée, la consultation, la traçabilité et la restauration des états des lieux et de toutes les preuves associées pendant leur durée légale de conservation.

## 3. Périmètre fonctionnel

- Archivage automatique des états des lieux.

- Conservation des photos, vidéos et documents associés.

- Recherche multicritère.

- Consultation et téléchargement selon les droits.

- Versionnement et historique.

- Restauration d'archives.

- Journal d'audit.

- Suppression ou anonymisation selon la politique de rétention.

## 4. Documents archivés

- États des lieux d'entrée.

- États des lieux de sortie.

- Photos et vidéos.

- Commentaires et réserves.

- Signatures électroniques.

- Rapports de comparaison.

- Dossiers de dommages.

- Historique des versions.

## 5. Workflow principal

1.  Validation de l'état des lieux.

2.  Archivage automatique des données et médias.

3.  Indexation des métadonnées.

4.  Consultation ou téléchargement par un utilisateur autorisé.

5.  Restauration si nécessaire.

6.  Expiration de la durée de conservation puis archivage définitif ou anonymisation.

## 6. Règles métier

- Chaque état des lieux est associé à une réservation unique.

- Les archives sont immuables après validation.

- Toutes les consultations sont journalisées.

- Les durées de conservation sont configurables selon les exigences réglementaires.

- Les médias restent liés à leur état des lieux d'origine.

## 7. Statuts

| Statut             | Description                  |
|--------------------|------------------------------|
| Archivé            | Disponible dans les archives |
| Consulté           | Accès enregistré             |
| Restauré           | Remis à disposition          |
| Expiré             | Fin de conservation          |
| Anonymisé/Supprimé | Traitement final appliqué    |

## 8. Cas d'erreur

- Archive introuvable.

- Accès non autorisé.

- Échec de restauration.

- Corruption d'un média.

- Erreur d'indexation.

## 9. Permissions

| Action                            | Utilisateur | Support | Administrateur |
|-----------------------------------|-------------|---------|----------------|
| Consulter ses archives            | Oui         | Oui     | Oui            |
| Télécharger                       | Oui         | Oui     | Oui            |
| Restaurer une archive             | Non         | Oui     | Oui            |
| Modifier la politique d'archivage | Non         | Non     | Oui            |

## 10. Notifications

- Archivage terminé.

- Archive restaurée.

- Fin prochaine de la période de conservation.

- Erreur d'archivage.

## 11. Exigences non fonctionnelles

- Stockage chiffré des documents et médias.

- Empreinte cryptographique pour garantir l'intégrité.

- Recherche rapide sur les archives.

- Sauvegardes redondantes et reprise après sinistre.

## 12. Critères d'acceptation

- Les états des lieux sont archivés automatiquement après validation.

- Les preuves restent consultables pendant la durée de conservation.

- Chaque consultation est tracée.

- Les archives peuvent être restaurées sans perte d'intégrité.

## 13. KPI

- Nombre d'états des lieux archivés.

- Temps moyen de restauration.

- Taux d'échec d'archivage.

- Nombre de consultations des archives.

- Taux de conformité de conservation.
