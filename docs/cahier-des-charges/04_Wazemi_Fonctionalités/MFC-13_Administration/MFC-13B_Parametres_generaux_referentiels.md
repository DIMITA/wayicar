# MFC-13B – Paramètres généraux et référentiels

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                               |
|-------------|-------------------------------------------|
| Référence   | MFC-13B                                   |
| Domaine     | Administration                            |
| Priorité    | Critique                                  |
| Acteurs     | Administrateur, Super Administrateur      |
| Dépendances | MFC-13A et l'ensemble des modules métiers |

## 2. Objectif

Permettre la configuration centralisée des paramètres de la plateforme et des référentiels métiers sans nécessiter de redéploiement de l'application.

## 3. Périmètre fonctionnel

- Paramètres généraux de la plateforme.

- Référentiels (pays, villes, devises, langues).

- Catégories et caractéristiques des véhicules.

- Commissions, frais et taxes.

- Paramètres KYC, AML et conformité.

- Configuration des notifications.

- Paramètres des paiements, cautions et remboursements.

- Gestion des SLA et règles métier.

- Versionnement des paramètres.

## 4. Référentiels administrés

| Référentiel   | Exemples                     |
|---------------|------------------------------|
| Géographie    | Pays, villes, zones          |
| Véhicules     | Marques, modèles, catégories |
| Finance       | Devises, taxes, commissions  |
| Conformité    | Types de documents KYC       |
| Notifications | Modèles et canaux            |
| Métier        | Délais, SLA, plafonds        |

## 5. Workflow principal

1.  Consultation d'un paramètre.

2.  Modification.

3.  Validation (si nécessaire).

4.  Publication.

5.  Propagation aux services.

6.  Journalisation.

## 6. Règles métier

- Les paramètres critiques peuvent nécessiter une double validation.

- Toutes les modifications sont historisées.

- Les versions précédentes peuvent être restaurées.

- Les changements sont propagés de manière contrôlée.

- Les référentiels sont cohérents entre tous les modules.

## 7. Statuts

| Statut        | Description           |
|---------------|-----------------------|
| Brouillon     | Modification en cours |
| En validation | Approbation requise   |
| Publié        | Actif                 |
| Archivé       | Version obsolète      |
| Restauré      | Version réactivée     |

## 8. Cas d'erreur

- Valeur invalide.

- Conflit de version.

- Paramètre introuvable.

- Violation d'une règle métier.

- Accès insuffisant.

## 9. Permissions

| Action                | Support | Administrateur | Super Admin |
|-----------------------|---------|----------------|-------------|
| Consulter             | Oui     | Oui            | Oui         |
| Modifier              | Non     | Oui            | Oui         |
| Publier               | Non     | Oui            | Oui         |
| Restaurer une version | Non     | Non            | Oui         |

## 10. Exigences non fonctionnelles

- Propagation des paramètres en moins d'une minute.

- Historique complet des versions.

- Haute disponibilité.

- Contrôles de cohérence automatiques.

## 11. Critères d'acceptation

- Les paramètres publiés sont pris en compte par les modules concernés.

- Les anciennes versions peuvent être restaurées.

- Les modifications sont tracées.

- Les droits d'accès sont respectés.

## 12. KPI

- Nombre de paramètres configurables.

- Délai moyen de publication.

- Nombre de changements.

- Taux d'erreurs de configuration.

- Nombre de restaurations de versions.
