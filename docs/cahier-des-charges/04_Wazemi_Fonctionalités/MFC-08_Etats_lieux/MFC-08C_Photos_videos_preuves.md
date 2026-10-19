# MFC-08C – Photos, vidéos et preuves

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-08C                                          |
| Domaine     | États des lieux                                  |
| Priorité    | Critique                                         |
| Acteurs     | Locataire, Propriétaire, Administrateur, Support |
| Dépendances | MFC-08A, MFC-08B, MFC-07G                        |

## 2. Objectif

Assurer la collecte, le stockage, la sécurisation et l'exploitation des photos, vidéos et autres preuves numériques afin de documenter l'état du véhicule et de constituer des éléments probants en cas de litige.

## 3. Périmètre fonctionnel

- Capture de photos et vidéos.

- Téléversement de médias.

- Horodatage et géolocalisation.

- Contrôle qualité des médias.

- Annotations et commentaires.

- Classement par zone du véhicule.

- Archivage sécurisé.

- Consultation et téléchargement selon les droits.

## 4. Types de preuves

- Photos haute résolution.

- Vidéos 360° ou séquentielles.

- Relevé du tableau de bord.

- Documents complémentaires.

- Commentaires textuels.

- Métadonnées (date, heure, GPS, appareil).

## 5. Workflow principal

1.  Ouverture de l'état des lieux.

2.  Capture ou import des médias.

3.  Contrôle automatique de qualité.

4.  Association à une zone du véhicule.

5.  Validation et horodatage.

6.  Archivage et mise à disposition.

## 6. Règles métier

- Les médias obligatoires doivent être fournis avant validation.

- Chaque média est lié à une réservation et à un état des lieux.

- Les fichiers sont horodatés et protégés contre les modifications.

- Les preuves restent consultables pendant la durée de conservation.

- Les suppressions sont interdites après validation, sauf par un administrateur selon une procédure tracée.

## 7. Statuts

| Statut     | Description          |
|------------|----------------------|
| En attente | Import en cours      |
| Validé     | Preuve exploitable   |
| Rejeté     | Qualité insuffisante |
| Archivé    | Conservé             |
| Supprimé   | Suppression tracée   |

## 8. Cas d'erreur

- Photo floue ou trop sombre.

- Format non supporté.

- Échec de téléversement.

- Fichier corrompu.

- Capacité de stockage dépassée.

## 9. Permissions

| Action                     | Locataire | Propriétaire | Administrateur |
|----------------------------|-----------|--------------|----------------|
| Ajouter des médias         | Oui       | Oui          | Oui            |
| Consulter                  | Oui       | Oui          | Oui            |
| Télécharger                | Oui       | Oui          | Oui            |
| Supprimer après validation | Non       | Non          | Oui            |

## 10. Notifications

- Preuves à compléter.

- Média rejeté pour qualité insuffisante.

- Téléversement réussi.

- Archivage terminé.

## 11. Exigences non fonctionnelles

- Compression sans perte probante.

- Chiffrement au repos et en transit.

- Empreinte cryptographique des fichiers.

- Compatibilité mobile iOS/Android.

- Support du mode hors ligne (Phase 2).

## 12. Critères d'acceptation

- Tous les médias obligatoires sont présents.

- Les métadonnées sont correctement enregistrées.

- Les fichiers restent consultables et intègres.

- Les preuves sont liées à la réservation et à l'état des lieux.

## 13. KPI

- Nombre moyen de photos par état des lieux.

- Taux de médias rejetés.

- Temps moyen de téléversement.

- Taux de synchronisation réussie.

- Volume de stockage utilisé.
