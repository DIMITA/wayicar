# MFC-02D – Vérification du justificatif de domicile

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                           |
|-------------|-------------------------------------------------------|
| Référence   | MFC-02D                                               |
| Domaine     | KYC & Vérification d'adresse                          |
| Priorité    | Élevée                                                |
| Acteurs     | Utilisateur, Support, Administrateur, Fournisseur KYC |
| Dépendances | MFC-02, MFC-02A, MFC-02C                              |

## 2. Objectif

Confirmer l'adresse de résidence déclarée par l'utilisateur à l'aide d'un justificatif officiel afin de renforcer la confiance, limiter la fraude et satisfaire les exigences réglementaires applicables.

## 3. Périmètre fonctionnel

- Téléversement d'un justificatif de domicile.

- Contrôle de lisibilité et d'intégrité.

- Extraction OCR des informations.

- Comparaison avec les informations du profil.

- Validation automatique lorsque possible.

- Revue manuelle en cas d'anomalie.

## 4. Documents acceptés

- Facture d'électricité, d'eau ou de gaz.

- Facture Internet ou téléphonie fixe.

- Avis d'imposition ou document fiscal.

- Attestation de résidence délivrée par une autorité compétente.

- Relevé bancaire mentionnant l'adresse (si autorisé par la politique KYC).

## 5. Données collectées

- Nom et prénom.

- Adresse complète.

- Date d'émission du document.

- Émetteur du document.

- Pays.

- Image du justificatif.

## 6. Workflow principal

1.  Sélection du type de justificatif.

2.  Téléversement du document.

3.  Contrôle qualité de l'image.

4.  Extraction OCR.

5.  Comparaison avec le profil utilisateur.

6.  Validation automatique ou revue manuelle.

7.  Notification du résultat.

## 7. Règles métier

- Le justificatif doit être lisible.

- Le document doit être récent (recommandation : moins de 3 mois, valeur configurable).

- Le nom doit correspondre à l'identité validée.

- L'adresse doit être cohérente avec les informations déclarées.

- Les documents falsifiés ou modifiés sont rejetés.

## 8. Statuts

| Statut         | Description                    |
|----------------|--------------------------------|
| Non soumis     | Aucun justificatif fourni      |
| En analyse     | Contrôles automatiques         |
| Revue manuelle | Analyse complémentaire         |
| Validé         | Adresse confirmée              |
| Refusé         | Document non conforme          |
| À renouveler   | Document trop ancien ou expiré |

## 9. Cas de rejet

- Document illisible.

- Document trop ancien.

- Nom différent de l'identité validée.

- Adresse incohérente.

- Document falsifié ou incomplet.

## 10. Permissions

| Action                       | Utilisateur | Support | Administrateur |
|------------------------------|-------------|---------|----------------|
| Déposer un justificatif      | Oui         | Non     | Non            |
| Consulter le statut          | Oui         | Oui     | Oui            |
| Demander un nouveau document | Non         | Oui     | Oui            |
| Valider manuellement         | Non         | Non     | Oui            |
| Refuser un dossier           | Non         | Non     | Oui            |

## 11. Notifications

- Justificatif reçu.

- Analyse en cours.

- Informations complémentaires requises.

- Adresse validée.

- Adresse refusée.

## 12. Exigences non fonctionnelles

- Chiffrement des documents en transit et au repos.

- Traçabilité des décisions.

- Respect des exigences de protection des données.

- Temps cible de validation automatique inférieur à 60 secondes.

## 13. Critères d'acceptation

- Un justificatif conforme valide l'adresse.

- Un document ancien ou illisible est rejeté.

- Chaque changement de statut est notifié.

- Toutes les décisions sont historisées.

## 14. KPI

- Taux de validation.

- Taux de revue manuelle.

- Taux de rejet.

- Délai moyen de validation.

- Nombre de justificatifs expirés.
