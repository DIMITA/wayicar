# MFC-04F – Favoris

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                           |
|-------------|---------------------------------------|
| Référence   | MFC-04F                               |
| Domaine     | Recherche & Catalogue                 |
| Priorité    | Élevée                                |
| Acteurs     | Visiteur, Utilisateur, Administrateur |
| Dépendances | MFC-03, MFC-04A à MFC-04E             |

## 2. Objectif

Permettre aux utilisateurs d'enregistrer leurs véhicules préférés afin de les retrouver rapidement, suivre leur disponibilité et faciliter une future réservation.

## 3. Périmètre fonctionnel

- Ajouter ou retirer un véhicule des favoris.

- Consulter la liste des favoris.

- Synchroniser les favoris entre appareils.

- Créer plusieurs listes de favoris (Phase 2).

- Recevoir des alertes de disponibilité et de baisse de prix (Phase 2).

- Accéder directement à la fiche véhicule.

## 4. Informations affichées

- Photo principale.

- Marque, modèle et année.

- Prix actuel.

- Disponibilité.

- Localisation.

- Note moyenne.

- Statut (Disponible, Réservé, Suspendu).

## 5. Workflow principal

1.  Depuis le catalogue ou la fiche, l'utilisateur ajoute un véhicule aux favoris.

2.  Le véhicule apparaît dans sa liste personnelle.

3.  L'utilisateur consulte, trie ou supprime un favori.

4.  Il accède à la fiche détaillée ou démarre une réservation.

## 6. Règles métier

- Les favoris sont associés au compte utilisateur.

- Les visiteurs peuvent utiliser des favoris temporaires stockés localement (optionnel).

- Un véhicule supprimé ou archivé disparaît automatiquement des favoris.

- Les informations des favoris sont mises à jour en temps réel.

## 7. États

| État                  | Description                     |
|-----------------------|---------------------------------|
| Aucun favori          | Liste vide                      |
| Favoris disponibles   | Au moins un véhicule enregistré |
| Véhicule indisponible | Conservé mais non réservable    |
| Véhicule supprimé     | Retiré automatiquement          |

## 8. Permissions

| Action                 | Visiteur         | Utilisateur | Administrateur |
|------------------------|------------------|-------------|----------------|
| Ajouter aux favoris    | Oui (temporaire) | Oui         | Oui            |
| Supprimer un favori    | Oui              | Oui         | Oui            |
| Consulter les favoris  | Oui (temporaire) | Oui         | Oui            |
| Configurer les alertes | Non              | Oui         | Oui            |

## 9. Notifications

- Véhicule ajouté aux favoris.

- Véhicule retiré des favoris.

- Baisse de prix (Phase 2).

- Véhicule de nouveau disponible (Phase 2).

## 10. Exigences non fonctionnelles

- Synchronisation des favoris en moins de 2 secondes.

- Fonctionnement sur mobile et web.

- Historique minimal des actions utilisateur.

- Protection des données personnelles.

## 11. Critères d'acceptation

- Un utilisateur peut ajouter et retirer un favori à tout moment.

- La liste est synchronisée entre les appareils connectés.

- Les favoris reflètent l'état réel des véhicules.

- Les liens ouvrent correctement la fiche véhicule.

## 12. KPI

- Taux d'utilisation des favoris.

- Nombre moyen de favoris par utilisateur.

- Taux de conversion Favoris → Réservation.

- Nombre d'alertes envoyées.

- Taux de retour sur un véhicule favori.
