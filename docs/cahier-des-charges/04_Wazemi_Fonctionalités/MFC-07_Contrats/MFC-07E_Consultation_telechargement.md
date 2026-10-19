# MFC-07E – Consultation et téléchargement

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-07E                                          |
| Domaine     | Contrats                                         |
| Priorité    | Élevée                                           |
| Acteurs     | Locataire, Propriétaire, Support, Administrateur |
| Dépendances | MFC-07A à MFC-07D, MFC-05 Réservations           |

## 2. Objectif

Permettre aux utilisateurs autorisés de consulter, rechercher, télécharger et partager les contrats et documents associés de manière sécurisée et entièrement traçable.

## 3. Périmètre fonctionnel

- Consultation des contrats et avenants.

- Recherche multicritère.

- Prévisualisation des documents.

- Téléchargement au format PDF.

- Partage sécurisé via lien temporaire (Phase 2).

- Consultation des versions précédentes.

- Historique des consultations.

## 4. Documents accessibles

- Contrats de location.

- Avenants.

- Dossiers de preuve de signature.

- États des lieux.

- Justificatifs contractuels.

- Historique des versions.

## 5. Workflow principal

1.  Connexion de l'utilisateur.

2.  Recherche ou sélection d'une réservation.

3.  Affichage des documents disponibles.

4.  Prévisualisation ou téléchargement.

5.  Journalisation de l'accès.

## 6. Règles métier

- Un utilisateur ne peut consulter que les documents auxquels il est autorisé.

- Chaque téléchargement est enregistré dans le journal d'audit.

- Les documents archivés restent accessibles selon la politique de conservation.

- Les documents signés sont disponibles uniquement en lecture.

- Les liens de partage temporaires disposent d'une durée de validité configurable.

## 7. Statuts

| Statut       | Description                     |
|--------------|---------------------------------|
| Disponible   | Consultable et téléchargeable   |
| Archivé      | Accessible depuis les archives  |
| Restauré     | Remis à disposition             |
| Indisponible | Accès temporairement impossible |
| Supprimé     | Non consultable                 |

## 8. Cas d'erreur

- Document introuvable.

- Accès refusé.

- Lien expiré.

- Téléchargement interrompu.

- Version indisponible.

## 9. Permissions

| Action                      | Utilisateur | Support | Administrateur |
|-----------------------------|-------------|---------|----------------|
| Consulter ses documents     | Oui         | Oui     | Oui            |
| Télécharger                 | Oui         | Oui     | Oui            |
| Partager (Phase 2)          | Oui         | Oui     | Oui            |
| Accéder à tous les contrats | Non         | Oui     | Oui            |

## 10. Notifications

- Document disponible.

- Téléchargement terminé.

- Lien de partage créé.

- Accès refusé.

## 11. Exigences non fonctionnelles

- Temps d'ouverture inférieur à 2 secondes pour les documents courants.

- Téléchargement sécurisé via HTTPS.

- Journal d'audit infalsifiable.

- Compatibilité web et mobile.

## 12. Critères d'acceptation

- Les utilisateurs autorisés accèdent à leurs documents.

- Les téléchargements produisent exactement la version archivée.

- Chaque consultation est historisée.

- Les filtres de recherche retournent des résultats cohérents.

## 13. KPI

- Nombre de consultations.

- Nombre de téléchargements.

- Temps moyen d'accès.

- Taux d'erreur de téléchargement.

- Nombre de partages sécurisés.
