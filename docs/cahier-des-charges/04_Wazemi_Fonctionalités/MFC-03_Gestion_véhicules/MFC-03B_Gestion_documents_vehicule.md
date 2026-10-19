# MFC-03B – Gestion des documents du véhicule

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                           |
|-------------|---------------------------------------|
| Référence   | MFC-03B                               |
| Domaine     | Gestion documentaire des véhicules    |
| Priorité    | Critique                              |
| Acteurs     | Propriétaire, Administrateur, Support |
| Dépendances | MFC-02E, MFC-03A                      |

## 2. Objectif

Garantir que chaque véhicule publié sur Wayicar dispose de documents administratifs valides, complets et conformes aux exigences réglementaires du pays d'exploitation.

## 3. Périmètre fonctionnel

- Ajout, consultation et remplacement des documents du véhicule.

- Contrôle des dates de validité.

- Gestion des versions des documents.

- Contrôle automatique (OCR lorsque disponible).

- Validation automatique ou manuelle.

- Notifications avant expiration.

## 4. Documents pris en charge

- Certificat d'immatriculation (carte grise).

- Attestation d'assurance.

- Contrôle technique lorsque requis.

- Autorisation de mise en location (si applicable).

- Mandat ou procuration du propriétaire.

- Autres documents réglementaires configurables par pays.

## 5. Données collectées

- Type de document.

- Numéro du document.

- Date de délivrance.

- Date d'expiration.

- Autorité émettrice.

- Images ou PDF du document.

- Statut de validation.

## 6. Workflow principal

1.  Sélection du véhicule.

2.  Téléversement du document.

3.  Contrôle qualité et antivirus.

4.  Lecture OCR (si disponible).

5.  Vérification des dates et de la cohérence.

6.  Validation automatique ou revue manuelle.

7.  Mise à jour du statut du véhicule.

8.  Notification du propriétaire.

## 7. Règles métier

- Tous les documents obligatoires doivent être valides avant publication.

- Un document expiré suspend automatiquement la publication si requis.

- Chaque nouveau document remplace l'ancien tout en conservant l'historique.

- Les documents doivent être lisibles et non modifiés.

- Les exigences documentaires sont configurables selon le pays.

## 8. Statuts

| Statut       | Description           |
|--------------|-----------------------|
| Absent       | Aucun document fourni |
| En analyse   | Contrôle en cours     |
| Validé       | Document conforme     |
| À renouveler | Expiration proche     |
| Expiré       | Document non valide   |
| Refusé       | Document non conforme |

## 9. Cas d'erreur

- Document illisible.

- Document expiré.

- Informations incohérentes.

- Format non accepté.

- Fichier corrompu ou infecté.

## 10. Permissions

| Action                   | Propriétaire         | Support    | Administrateur |
|--------------------------|----------------------|------------|----------------|
| Téléverser un document   | Oui                  | Assistance | Oui            |
| Consulter les documents  | Oui                  | Oui        | Oui            |
| Valider un document      | Non                  | Non        | Oui            |
| Demander un remplacement | Non                  | Oui        | Oui            |
| Supprimer un document    | Oui (si remplaçable) | Assistance | Oui            |

## 11. Notifications

- Document reçu.

- Document validé.

- Document refusé.

- Expiration imminente.

- Document expiré, action requise.

## 12. Exigences non fonctionnelles

- Stockage chiffré des documents.

- Traçabilité complète des versions.

- Contrôle antivirus des fichiers.

- Temps moyen de téléversement inférieur à 5 secondes (hors réseau utilisateur).

## 13. Critères d'acceptation

- Un véhicule ne peut être publié sans les documents obligatoires.

- Une alerte est envoyée avant l'expiration d'un document.

- Le remplacement d'un document conserve l'historique.

- Les documents refusés ne permettent pas la publication.

## 14. KPI

- Taux de documents validés.

- Nombre de documents expirés.

- Délai moyen de validation.

- Taux de rejet documentaire.

- Nombre d'alertes d'expiration envoyées.
