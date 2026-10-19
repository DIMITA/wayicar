# MFC-02C – Selfie, Face Match & preuve de vie (Liveness)

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                           |
|-------------|-------------------------------------------------------|
| Référence   | MFC-02C                                               |
| Domaine     | KYC & Vérification biométrique                        |
| Priorité    | Critique                                              |
| Acteurs     | Utilisateur, Fournisseur KYC, Support, Administrateur |
| Dépendances | MFC-02, MFC-02A, MFC-02B                              |

## 2. Objectif

Vérifier que la personne réalisant le parcours KYC est bien le titulaire du document d'identité présenté et qu'il s'agit d'une personne réelle, afin de prévenir l'usurpation d'identité et les attaques par photo ou vidéo.

## 3. Périmètre fonctionnel

- Capture d'un selfie en direct.

- Détection de preuve de vie (Liveness).

- Comparaison biométrique (Face Match) avec la photo du document d'identité.

- Contrôle de qualité de l'image.

- Détection de fraude (photo, écran, masque, deepfake selon les capacités du fournisseur).

- Validation automatique ou revue manuelle.

## 4. Données collectées

- Selfie en temps réel.

- Score de correspondance biométrique.

- Résultat du contrôle de preuve de vie.

- Métadonnées techniques nécessaires au contrôle (sans collecte excessive).

- Date et heure de la vérification.

## 5. Workflow principal

1.  Ouverture du parcours biométrique.

2.  Affichage des consignes à l'utilisateur.

3.  Capture du selfie.

4.  Exécution du contrôle de preuve de vie.

5.  Comparaison avec la photo du document d'identité.

6.  Calcul du score de correspondance.

7.  Validation automatique ou orientation vers une revue manuelle.

8.  Notification du résultat.

## 6. Règles métier

- Le selfie doit être réalisé en direct.

- La photo doit être suffisamment nette et éclairée.

- Le visage doit être entièrement visible.

- Le score de correspondance doit dépasser le seuil défini par Wayicar.

- En cas de doute, une revue manuelle est déclenchée.

- Plusieurs échecs successifs peuvent suspendre temporairement le parcours KYC.

## 7. Statuts

| Statut                   | Description                                    |
|--------------------------|------------------------------------------------|
| Non commencé             | Aucune capture effectuée                       |
| En cours                 | Analyse biométrique                            |
| Revue manuelle           | Analyse complémentaire                         |
| Validé                   | Correspondance confirmée                       |
| Refusé                   | Correspondance insuffisante ou fraude détectée |
| Nouvelle capture requise | Qualité insuffisante                           |

## 8. Cas de rejet

- Absence de preuve de vie.

- Score biométrique insuffisant.

- Visage masqué ou partiellement caché.

- Photo floue ou sous-exposée.

- Suspicion de photo d'écran ou de deepfake.

- Incohérence avec le document d'identité.

## 9. Permissions

| Action                        | Utilisateur | Support | Administrateur |
|-------------------------------|-------------|---------|----------------|
| Réaliser un selfie            | Oui         | Non     | Non            |
| Consulter le statut           | Oui         | Oui     | Oui            |
| Demander une nouvelle capture | Non         | Oui     | Oui            |
| Valider manuellement          | Non         | Non     | Oui            |
| Refuser la vérification       | Non         | Non     | Oui            |

## 10. Notifications

- Capture reçue.

- Analyse en cours.

- Nouvelle capture demandée.

- Vérification biométrique validée.

- Vérification refusée.

## 11. Exigences non fonctionnelles

- Transmission et stockage sécurisés.

- Traitement conforme aux règles de protection des données.

- Journalisation des décisions.

- Temps cible de validation automatique inférieur à 60 secondes.

## 12. Critères d'acceptation

- Une preuve de vie valide et un score biométrique suffisant permettent la validation.

- Une image de mauvaise qualité déclenche une nouvelle capture.

- Une fraude détectée entraîne un refus ou une revue manuelle.

- Chaque changement de statut est notifié à l'utilisateur.

## 13. KPI

- Taux de validation automatique.

- Taux de revue manuelle.

- Taux d'échec de preuve de vie.

- Temps moyen de validation.

- Nombre de tentatives par utilisateur.
