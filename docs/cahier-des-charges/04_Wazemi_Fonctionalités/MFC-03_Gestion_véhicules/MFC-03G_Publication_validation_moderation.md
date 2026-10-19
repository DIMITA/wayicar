# MFC-03G – Publication, validation et modération

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                       |
|-------------|---------------------------------------------------|
| Référence   | MFC-03G                                           |
| Domaine     | Gestion des véhicules - Publication               |
| Priorité    | Critique                                          |
| Acteurs     | Propriétaire, Modérateur, Administrateur, Système |
| Dépendances | MFC-03A à MFC-03F, MFC-02 KYC                     |

## 2. Objectif

Définir le processus de contrôle, validation, publication, suspension et modération des annonces de véhicules avant et après leur mise en ligne afin de garantir la qualité, la conformité et la sécurité de la plateforme.

## 3. Périmètre fonctionnel

- Soumission d'une annonce à validation.

- Contrôles automatiques de complétude.

- Validation automatique ou revue manuelle.

- Publication et dépublication.

- Suspension temporaire.

- Refus avec demande de correction.

- Historique des décisions de modération.

## 4. Contrôles réalisés

- KYC valide du propriétaire.

- Documents obligatoires valides.

- Nombre minimal de photos.

- Description conforme aux règles.

- Absence de contenu interdit ou trompeur.

- Cohérence des informations techniques.

## 5. Workflow principal

1.  Le propriétaire soumet le véhicule.

2.  Le système effectue les contrôles automatiques.

3.  Si nécessaire, le dossier est envoyé en revue manuelle.

4.  Le modérateur valide, refuse ou demande des corrections.

5.  Le véhicule est publié.

6.  Une surveillance continue peut entraîner une suspension ou une dépublication.

## 6. Règles métier

- Un véhicule incomplet ne peut pas être publié.

- Les annonces peuvent être suspendues à tout moment pour raisons de conformité.

- Chaque décision de modération doit être historisée.

- Le propriétaire est informé de tout refus ou suspension.

- Une annonce corrigée peut être resoumise à validation.

## 7. Statuts

| Statut               | Description                         |
|----------------------|-------------------------------------|
| Brouillon            | Annonce non soumise                 |
| En validation        | Contrôles en cours                  |
| Corrections requises | Action attendue du propriétaire     |
| Publié               | Annonce visible                     |
| Suspendu             | Annonce temporairement indisponible |
| Refusé               | Annonce rejetée                     |
| Archivé              | Annonce retirée définitivement      |

## 8. Motifs de refus ou suspension

- Documents expirés ou invalides.

- Photos non conformes.

- Informations trompeuses.

- KYC suspendu.

- Signalement confirmé.

- Non-respect des CGU.

## 9. Permissions

| Action                | Propriétaire | Modérateur | Administrateur |
|-----------------------|--------------|------------|----------------|
| Soumettre une annonce | Oui          | Non        | Oui            |
| Publier               | Non          | Oui        | Oui            |
| Refuser               | Non          | Oui        | Oui            |
| Suspendre             | Non          | Oui        | Oui            |
| Dépublier             | Non          | Oui        | Oui            |

## 10. Notifications

- Annonce soumise.

- Annonce publiée.

- Corrections demandées.

- Annonce suspendue.

- Annonce refusée.

- Annonce dépubliée.

## 11. Exigences non fonctionnelles

- Traçabilité complète des décisions.

- Journal d'audit des modérations.

- Temps cible de contrôle automatique inférieur à 30 secondes.

- Gestion des rôles et habilitations.

## 12. Critères d'acceptation

- Une annonce conforme est publiée après validation.

- Une annonce incomplète reste bloquée.

- Chaque décision est historisée.

- Le propriétaire reçoit une notification à chaque changement de statut.

## 13. KPI

- Délai moyen de validation.

- Taux de publication au premier passage.

- Taux de refus.

- Nombre d'annonces suspendues.

- Temps moyen de traitement des corrections.
