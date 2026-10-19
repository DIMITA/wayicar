# MFC-03 – Gestion des véhicules

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                            |
|-------------|--------------------------------------------------------|
| Référence   | MFC-03                                                 |
| Domaine     | Gestion des véhicules                                  |
| Priorité    | Critique                                               |
| Phase       | MVP puis enrichissements                               |
| Acteurs     | Propriétaire, Professionnel, Locataire, Administrateur |
| Dépendances | MFC-01, MFC-02, Paiement, Réservations                 |

## 2. Objectif

Permettre aux propriétaires particuliers et professionnels d'ajouter, gérer, publier et retirer des véhicules sur Wayicar, tout en garantissant la conformité des informations et des documents associés.

## 3. Périmètre fonctionnel

- Création d'une fiche véhicule.

- Modification et suppression d'un véhicule.

- Gestion des photos et documents.

- Publication et dépublication.

- Gestion des disponibilités.

- Gestion des tarifs.

- Gestion des équipements et options.

- Gestion des règles de location.

- Archivage des véhicules.

## 4. Sous-modules

| Référence | Description                     |
|-----------|---------------------------------|
| MFC-03A   | Création d'un véhicule          |
| MFC-03B   | Documents du véhicule           |
| MFC-03C   | Photos et médias                |
| MFC-03D   | Disponibilités et calendrier    |
| MFC-03E   | Tarification                    |
| MFC-03F   | Équipements et options          |
| MFC-03G   | Publication                     |
| MFC-03H   | Maintenance et indisponibilités |
| MFC-03I   | Archivage et suppression        |

## 5. Workflow principal

1.  Le propriétaire crée une fiche véhicule.

2.  Les informations techniques sont saisies.

3.  Les documents obligatoires sont téléversés.

4.  Les photos sont ajoutées.

5.  Le système contrôle la conformité.

6.  Le véhicule est publié après validation.

7.  Le véhicule devient disponible à la réservation.

## 6. Données principales

- Marque et modèle.

- Version et année.

- Immatriculation.

- VIN (optionnel selon politique).

- Kilométrage.

- Énergie et transmission.

- Nombre de places et de portes.

- Couleur.

- Équipements.

- Adresse de mise à disposition.

## 7. Règles métier

- Le propriétaire doit disposer d'un KYC valide.

- Les documents obligatoires doivent être valides.

- Un véhicule ne peut être publié que s'il est conforme.

- Les modifications critiques peuvent nécessiter une nouvelle validation.

- Un véhicule réservé ne peut pas être supprimé.

## 8. Statuts

| Statut        | Description                 |
|---------------|-----------------------------|
| Brouillon     | Création en cours           |
| En validation | Contrôles en cours          |
| Publié        | Disponible à la réservation |
| Suspendu      | Temporairement indisponible |
| Archivé       | Retiré du catalogue         |
| Refusé        | Non conforme                |

## 9. Permissions

| Action            | Propriétaire      | Support    | Administrateur |
|-------------------|-------------------|------------|----------------|
| Créer un véhicule | Oui               | Non        | Oui            |
| Modifier          | Oui               | Assistance | Oui            |
| Publier           | Oui               | Non        | Oui            |
| Suspendre         | Non               | Oui        | Oui            |
| Supprimer         | Oui (si autorisé) | Assistance | Oui            |

## 10. Exigences non fonctionnelles

- Synchronisation en temps réel des disponibilités.

- Stockage sécurisé des documents.

- Optimisation des images.

- Traçabilité des modifications.

- Disponibilité cible de 99,9 %.

## 11. Critères d'acceptation

- Un véhicule complet et conforme peut être publié.

- Un véhicule sans documents obligatoires ne peut pas être publié.

- Chaque modification importante est historisée.

- Les statuts sont mis à jour automatiquement.

## 12. KPI

- Nombre de véhicules publiés.

- Taux de validation.

- Délai moyen de publication.

- Taux de rejet.

- Nombre de véhicules actifs.
