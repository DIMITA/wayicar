# MFC-03A – Création et modification d'un véhicule

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                 |
|-------------|---------------------------------------------|
| Référence   | MFC-03A                                     |
| Domaine     | Gestion des véhicules                       |
| Priorité    | Critique                                    |
| Acteurs     | Propriétaire, Professionnel, Administrateur |
| Dépendances | MFC-02 KYC, MFC-03                          |

## 2. Objectif

Permettre aux propriétaires de créer, modifier et maintenir une fiche véhicule complète, fiable et conforme avant sa publication sur Wayicar.

## 3. Périmètre fonctionnel

- Création d'une nouvelle fiche véhicule.

- Modification des informations existantes.

- Enregistrement en brouillon.

- Validation des données obligatoires.

- Historisation des modifications.

- Soumission pour validation et publication.

## 4. Informations du véhicule

- Marque, modèle, version et année.

- Immatriculation.

- VIN (selon politique).

- Kilométrage.

- Énergie et transmission.

- Nombre de places et de portes.

- Couleur.

- Adresse de mise à disposition.

- Description du véhicule.

## 5. Workflow principal

1.  Le propriétaire sélectionne « Ajouter un véhicule ».

2.  Il saisit les informations générales.

3.  Le système contrôle les champs obligatoires.

4.  Le propriétaire enregistre en brouillon ou poursuit.

5.  Les documents et photos sont ajoutés.

6.  Le véhicule est soumis à validation.

7.  Après validation, le véhicule peut être publié.

## 6. Règles métier

- Seul un propriétaire avec un KYC valide peut créer un véhicule.

- Les champs obligatoires doivent être renseignés avant soumission.

- Les modifications importantes (immatriculation, propriétaire, VIN) peuvent nécessiter une nouvelle validation.

- Un véhicule ayant une réservation active ne peut pas être supprimé.

- Chaque modification est historisée.

## 7. Statuts

| Statut        | Description                 |
|---------------|-----------------------------|
| Brouillon     | Fiche incomplète            |
| En validation | Contrôles en cours          |
| Publié        | Visible et réservable       |
| Suspendu      | Indisponible temporairement |
| Refusé        | Non conforme                |
| Archivé       | Retiré du catalogue         |

## 8. Cas d'erreur

- Champ obligatoire manquant.

- Immatriculation déjà utilisée.

- VIN invalide ou déjà enregistré.

- Données incohérentes.

- Utilisateur non autorisé.

## 9. Permissions

| Action            | Propriétaire                | Support    | Administrateur |
|-------------------|-----------------------------|------------|----------------|
| Créer une fiche   | Oui                         | Non        | Oui            |
| Modifier sa fiche | Oui                         | Assistance | Oui            |
| Valider           | Non                         | Non        | Oui            |
| Archiver          | Oui                         | Assistance | Oui            |
| Supprimer         | Oui (si aucune réservation) | Assistance | Oui            |

## 10. Exigences non fonctionnelles

- Validation des données côté client et serveur.

- Historique complet des modifications.

- Temps d'enregistrement cible inférieur à 2 secondes.

- Synchronisation sur tous les appareils du propriétaire.

## 11. Critères d'acceptation

- Une fiche complète peut être soumise à validation.

- Une fiche incomplète reste en brouillon.

- Les modifications critiques déclenchent une nouvelle validation.

- Chaque modification est enregistrée dans l'historique.

## 12. KPI

- Nombre de véhicules créés.

- Taux de fiches complètes.

- Délai moyen de création.

- Taux de rejet avant publication.

- Nombre moyen de modifications par véhicule.
