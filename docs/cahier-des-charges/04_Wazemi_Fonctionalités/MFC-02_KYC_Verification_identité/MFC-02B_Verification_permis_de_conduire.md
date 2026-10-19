# MFC-02B – Vérification du permis de conduire

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                          |
|-------------|------------------------------------------------------|
| Référence   | MFC-02B                                              |
| Domaine     | KYC & Vérification d'identité                        |
| Priorité    | Critique                                             |
| Acteurs     | Conducteur, Fournisseur KYC, Support, Administrateur |
| Dépendances | MFC-02, MFC-02A                                      |

## 2. Objectif

Vérifier que chaque conducteur dispose d'un permis de conduire authentique, valide et compatible avec le véhicule réservé avant d'autoriser une location.

## 3. Périmètre

- Capture recto/verso du permis.

- Contrôle OCR des informations.

- Détection de falsification.

- Contrôle des dates de validité.

- Vérification des catégories de conduite.

- Contrôle de cohérence avec l'identité vérifiée (MFC-02A).

- Revue manuelle en cas d'anomalie.

## 4. Données collectées

- Nom et prénom

- Numéro du permis

- Pays de délivrance

- Date de délivrance

- Date d'expiration

- Catégories autorisées (A, B, C, D, etc.)

- Restrictions éventuelles

- Images recto/verso

## 5. Workflow principal

1.  Ouverture du parcours de vérification.

2.  Téléversement des faces du permis.

3.  Contrôle qualité des images.

4.  Lecture OCR.

5.  Comparaison avec l'identité validée.

6.  Contrôle des dates et catégories.

7.  Analyse anti-fraude.

8.  Validation automatique ou revue manuelle.

9.  Notification du résultat.

## 6. Règles métier

- Le permis doit être en cours de validité.

- Le nom doit correspondre à l'identité vérifiée.

- La catégorie B est obligatoire pour louer une voiture particulière.

- Les documents illisibles ou incomplets sont refusés.

- Le renouvellement est exigé avant expiration.

- Une réservation ne peut être confirmée sans permis valide.

## 7. Statuts

| Statut         | Description                     |
|----------------|---------------------------------|
| Non soumis     | Aucun permis fourni             |
| En analyse     | Contrôles automatiques en cours |
| Revue manuelle | Analyse humaine nécessaire      |
| Validé         | Permis accepté                  |
| Refusé         | Permis non conforme             |
| Expiré         | Renouvellement requis           |

## 8. Cas de rejet

- Permis expiré.

- Nom différent de l'identité.

- Catégorie insuffisante.

- Document falsifié ou suspect.

- Image illisible.

- Document incomplet.

## 9. Permissions

| Action                       | Utilisateur | Support | Admin |
|------------------------------|-------------|---------|-------|
| Déposer un permis            | Oui         | Non     | Non   |
| Consulter le statut          | Oui         | Oui     | Oui   |
| Valider manuellement         | Non         | Non     | Oui   |
| Demander un nouveau document | Non         | Oui     | Oui   |
| Refuser un dossier           | Non         | Non     | Oui   |

## 10. Notifications

- Permis reçu.

- Analyse en cours.

- Permis validé.

- Permis refusé.

- Renouvellement nécessaire.

## 11. Exigences non fonctionnelles

- Transmission et stockage chiffrés.

- Journalisation des décisions.

- Temps cible de validation automatique inférieur à 60 secondes.

- Protection des données personnelles.

## 12. Critères d'acceptation

- Un permis valide et cohérent avec l'identité obtient le statut 'Validé'.

- Un permis expiré est rejeté.

- Une catégorie incompatible empêche la réservation du véhicule.

- Chaque changement de statut est notifié.

## 13. KPI

- Taux de validation automatique.

- Taux de revue manuelle.

- Taux de refus.

- Délai moyen de validation.

- Nombre de permis expirés détectés.
