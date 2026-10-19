# MFC-07D – Archivage et conservation des contrats

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-07D                                          |
| Domaine     | Contrats                                         |
| Priorité    | Élevée                                           |
| Acteurs     | Locataire, Propriétaire, Administrateur, Support |
| Dépendances | MFC-07A, MFC-07B, MFC-07C                        |

## 2. Objectif

Assurer l'archivage sécurisé, l'intégrité, la disponibilité et la conservation des contrats et avenants pendant toute leur durée légale de rétention.

## 3. Périmètre fonctionnel

- Archivage automatique après signature.

- Conservation des contrats et avenants.

- Recherche documentaire.

- Téléchargement des versions autorisées.

- Gestion des durées de rétention.

- Suppression ou anonymisation en fin de conservation.

- Journal d'audit des consultations.

## 4. Documents archivés

- Contrats de location.

- Avenants.

- Dossier de preuve de signature.

- États des lieux associés.

- Justificatifs contractuels.

- Historique des versions.

## 5. Workflow principal

1.  Signature complète du contrat.

2.  Archivage automatique.

3.  Indexation des métadonnées.

4.  Consultation selon les droits.

5.  Expiration de la durée de conservation.

6.  Archivage définitif ou suppression selon la politique.

## 6. Règles métier

- Les contrats signés sont immuables.

- Toutes les versions restent accessibles selon les droits.

- Les accès sont journalisés.

- Les durées de conservation sont configurables selon la réglementation.

- Les suppressions suivent une politique d'archivage validée.

## 7. Statuts

| Statut             | Description               |
|--------------------|---------------------------|
| Archivé            | Disponible en archive     |
| Consulté           | Accès enregistré          |
| Restauré           | Remis à disposition       |
| Expiré             | Fin de rétention          |
| Supprimé/Anonymisé | Traitement final appliqué |

## 8. Cas d'erreur

- Document introuvable.

- Archive corrompue.

- Accès non autorisé.

- Échec de restauration.

- Erreur d'indexation.

## 9. Permissions

| Action                            | Utilisateur | Support | Administrateur |
|-----------------------------------|-------------|---------|----------------|
| Consulter ses contrats            | Oui         | Oui     | Oui            |
| Télécharger                       | Oui         | Oui     | Oui            |
| Restaurer une archive             | Non         | Oui     | Oui            |
| Modifier la politique d'archivage | Non         | Non     | Oui            |

## 10. Notifications

- Contrat archivé.

- Archive restaurée.

- Fin prochaine de conservation.

- Erreur d'archivage.

## 11. Exigences non fonctionnelles

- Archivage chiffré.

- Format PDF/A.

- Empreinte cryptographique pour l'intégrité.

- Sauvegardes redondantes.

- Recherche performante.

## 12. Critères d'acceptation

- Les contrats sont archivés automatiquement après signature.

- Chaque consultation est tracée.

- Les documents restent accessibles durant leur période de conservation.

- L'intégrité des fichiers est vérifiable.

## 13. KPI

- Nombre de contrats archivés.

- Temps moyen de restauration.

- Taux d'échec d'archivage.

- Nombre de consultations.

- Taux de conformité des archives.
