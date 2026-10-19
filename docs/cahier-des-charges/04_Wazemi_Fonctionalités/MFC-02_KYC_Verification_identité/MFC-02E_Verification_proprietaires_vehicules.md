# MFC-02E – Vérification des propriétaires de véhicules

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                             |
|-------------|---------------------------------------------------------|
| Référence   | MFC-02E                                                 |
| Domaine     | KYC & Vérification des propriétaires                    |
| Priorité    | Critique                                                |
| Acteurs     | Propriétaire, Support, Administrateur, Fournisseur KYC  |
| Dépendances | MFC-02A, MFC-02B, MFC-02D, MFC-03 Gestion des véhicules |

## 2. Objectif

S'assurer que chaque véhicule proposé sur Wayicar est publié par son propriétaire légitime ou par une personne dûment autorisée, afin de réduire les risques de fraude, de litiges et d'usurpation.

## 3. Périmètre fonctionnel

- Vérification de la propriété du véhicule.

- Contrôle de la carte grise (certificat d'immatriculation).

- Vérification de l'assurance lorsque requise.

- Contrôle d'un mandat ou d'une procuration si le déposant n'est pas le propriétaire.

- Validation automatique lorsque possible puis revue manuelle si nécessaire.

## 4. Documents acceptés

- Certificat d'immatriculation (carte grise).

- Attestation d'assurance valide.

- Pièce d'identité du propriétaire si différente du déposant.

- Mandat ou procuration autorisant la mise en location.

- Document d'entreprise pour les flottes professionnelles.

## 5. Données collectées

- Nom du propriétaire.

- Numéro d'immatriculation.

- VIN (numéro de châssis) lorsque disponible.

- Marque, modèle et année.

- Dates de validité des documents.

- Assureur et numéro de police (si applicable).

## 6. Workflow principal

1.  Ajout d'un véhicule.

2.  Téléversement des documents.

3.  Contrôle de qualité des fichiers.

4.  Extraction OCR.

5.  Comparaison avec le profil KYC.

6.  Vérification de la cohérence des informations.

7.  Validation automatique ou revue manuelle.

8.  Notification du résultat.

## 7. Règles métier

- Un véhicule ne peut être publié qu'après validation du propriétaire ou du mandataire.

- La carte grise doit être lisible et en cours de validité lorsque la réglementation l'exige.

- Les informations du véhicule doivent être cohérentes avec les documents transmis.

- Une procuration valide est obligatoire lorsque le déposant n'est pas le propriétaire.

- Les documents expirés ou falsifiés sont refusés.

## 8. Statuts

| Statut         | Description               |
|----------------|---------------------------|
| Non soumis     | Documents absents         |
| En analyse     | Contrôles automatiques    |
| Revue manuelle | Contrôle par un opérateur |
| Validé         | Propriété confirmée       |
| Refusé         | Documents non conformes   |
| À renouveler   | Documents expirés         |

## 9. Cas de rejet

- Carte grise illisible.

- Nom du propriétaire incohérent.

- Mandat absent ou invalide.

- Assurance invalide lorsque requise.

- Document falsifié.

- Informations du véhicule incohérentes.

## 10. Permissions

| Action                   | Propriétaire | Support | Administrateur |
|--------------------------|--------------|---------|----------------|
| Déposer les documents    | Oui          | Non     | Non            |
| Consulter le statut      | Oui          | Oui     | Oui            |
| Demander des compléments | Non          | Oui     | Oui            |
| Valider manuellement     | Non          | Non     | Oui            |
| Refuser un dossier       | Non          | Non     | Oui            |

## 11. Notifications

- Documents reçus.

- Analyse en cours.

- Documents complémentaires requis.

- Propriétaire validé.

- Validation refusée.

## 12. Exigences non fonctionnelles

- Chiffrement des documents.

- Journalisation des décisions.

- Respect de la réglementation sur la protection des données.

- Validation automatique cible en moins de 60 secondes lorsque possible.

## 13. Critères d'acceptation

- Un propriétaire disposant de documents conformes obtient le statut 'Validé'.

- Une procuration valide permet la publication par un mandataire.

- Un document falsifié entraîne un refus.

- Chaque changement de statut est historisé et notifié.

## 14. KPI

- Taux de validation des propriétaires.

- Taux de revue manuelle.

- Taux de rejet.

- Délai moyen de validation.

- Nombre de véhicules refusés pour documents non conformes.
