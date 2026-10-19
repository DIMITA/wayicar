# MFC-07F – Gestion des modèles de contrats

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                        |
|-------------|------------------------------------|
| Référence   | MFC-07F                            |
| Domaine     | Contrats                           |
| Priorité    | Élevée                             |
| Acteurs     | Administrateur, Juridique, Support |
| Dépendances | MFC-07A à MFC-07E                  |

## 2. Objectif

Permettre la création, la maintenance et le versionnement des modèles de contrats utilisés par la plateforme afin de garantir leur conformité juridique et leur adaptation aux différents pays, langues et cas d'usage.

## 3. Périmètre fonctionnel

- Création de modèles.

- Modification et publication.

- Gestion des clauses dynamiques.

- Versionnement des modèles.

- Gestion multilingue.

- Prévisualisation avant publication.

- Archivage des anciennes versions.

## 4. Types de modèles

- Contrat standard de location.

- Contrat professionnel.

- Avenants.

- Conditions particulières.

- Annexes et documents complémentaires.

## 5. Workflow principal

1.  Création ou modification d'un modèle.

2.  Validation par le service juridique.

3.  Publication de la nouvelle version.

4.  Génération des contrats à partir du modèle actif.

5.  Archivage automatique des anciennes versions.

## 6. Règles métier

- Un seul modèle actif par combinaison pays/langue/type de contrat.

- Les modèles publiés sont immuables.

- Toute modification crée une nouvelle version.

- Les anciennes versions restent disponibles pour les contrats historiques.

- Les variables obligatoires sont vérifiées avant publication.

## 7. Statuts

| Statut        | Description           |
|---------------|-----------------------|
| Brouillon     | En préparation        |
| En validation | Revue juridique       |
| Publié        | Utilisé en production |
| Archivé       | Ancienne version      |
| Retiré        | Non utilisable        |

## 8. Cas d'erreur

- Variables obligatoires manquantes.

- Conflit de version.

- Publication refusée.

- Erreur de génération de prévisualisation.

- Modèle introuvable.

## 9. Permissions

| Action                   | Support | Juridique | Administrateur |
|--------------------------|---------|-----------|----------------|
| Consulter                | Oui     | Oui       | Oui            |
| Créer/Modifier           | Non     | Oui       | Oui            |
| Publier                  | Non     | Oui       | Oui            |
| Supprimer définitivement | Non     | Non       | Oui            |

## 10. Notifications

- Modèle en attente de validation.

- Nouvelle version publiée.

- Publication refusée.

- Version archivée.

## 11. Exigences non fonctionnelles

- Versionnement complet.

- Journal d'audit.

- Recherche rapide.

- Compatibilité multilingue.

- Traçabilité des publications.

## 12. Critères d'acceptation

- Les modèles sont versionnés automatiquement.

- Les contrats utilisent uniquement un modèle publié.

- Les anciennes versions restent consultables.

- Les clauses dynamiques sont correctement remplacées.

## 13. KPI

- Nombre de modèles actifs.

- Nombre de versions publiées.

- Délai moyen de validation.

- Taux d'erreurs de génération.

- Nombre de publications par période.
