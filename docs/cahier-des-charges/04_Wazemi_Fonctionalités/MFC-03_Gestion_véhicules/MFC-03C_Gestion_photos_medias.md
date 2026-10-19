# MFC-03C – Gestion des photos et médias

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                           |
|-------------|---------------------------------------|
| Référence   | MFC-03C                               |
| Domaine     | Gestion des véhicules – Médias        |
| Priorité    | Critique                              |
| Acteurs     | Propriétaire, Administrateur, Support |
| Dépendances | MFC-03A, MFC-03B                      |

## 2. Objectif

Permettre aux propriétaires de téléverser, organiser et gérer les photos et médias de leurs véhicules afin de présenter des annonces attractives, conformes et de qualité.

## 3. Périmètre fonctionnel

- Téléversement de photos.

- Gestion de la photo principale.

- Réorganisation par glisser-déposer.

- Suppression et remplacement des médias.

- Compression et optimisation automatiques.

- Contrôle de conformité et modération.

- Prise en charge de vidéos (Phase 2).

- Gestion des médias à 360° (Phase 3).

## 4. Types de médias

- Photos JPG, JPEG, PNG, WEBP.

- Vidéos MP4 (Phase 2).

- Visites 360° (Phase 3).

## 5. Recommandations de prise de vue

- Vue avant.

- Vue arrière.

- Profils droit et gauche.

- Habitacle avant.

- Habitacle arrière.

- Coffre.

- Tableau de bord.

- Jantes et pneus.

- Toute anomalie visible (rayure, impact…).

## 6. Workflow principal

1.  Téléversement des médias.

2.  Contrôle du format et de la taille.

3.  Optimisation automatique.

4.  Détection des doublons et images inappropriées.

5.  Choix de la photo principale.

6.  Validation ou modération.

7.  Publication sur la fiche véhicule.

## 7. Règles métier

- Au moins 5 photos sont requises pour publier un véhicule.

- La première photo est utilisée comme image principale.

- Les images doivent représenter le véhicule réel.

- Les filigranes publicitaires sont interdits.

- Les photos floues ou inappropriées peuvent être rejetées.

- Les médias sont conservés avec historique des modifications.

## 8. Statuts

| Statut     | Description                 |
|------------|-----------------------------|
| Brouillon  | Médias non publiés          |
| En analyse | Contrôle qualité/modération |
| Validé     | Visible sur l'annonce       |
| Refusé     | Non conforme                |
| Archivé    | Retiré de l'annonce         |

## 9. Permissions

| Action                      | Propriétaire | Support    | Administrateur |
|-----------------------------|--------------|------------|----------------|
| Ajouter des médias          | Oui          | Assistance | Oui            |
| Réorganiser                 | Oui          | Non        | Oui            |
| Supprimer                   | Oui          | Assistance | Oui            |
| Valider/Rejeter             | Non          | Non        | Oui            |
| Définir la photo principale | Oui          | Non        | Oui            |

## 10. Notifications

- Médias téléversés.

- Médias validés.

- Médias refusés.

- Action requise suite à une modération.

## 11. Exigences non fonctionnelles

- Compression sans perte visuelle significative.

- Génération automatique de miniatures.

- CDN et cache pour un chargement rapide.

- Stockage sécurisé et traçabilité des versions.

## 12. Critères d'acceptation

- Une annonce ne peut être publiée sans le nombre minimum de photos configuré.

- Les images non conformes sont rejetées.

- La photo principale est affichée dans les résultats de recherche.

- Les médias sont optimisés automatiquement après téléversement.

## 13. KPI

- Nombre moyen de photos par véhicule.

- Taux de rejet des médias.

- Délai moyen de modération.

- Taille moyenne des médias optimisés.

- Taux d'annonces conformes dès le premier dépôt.
