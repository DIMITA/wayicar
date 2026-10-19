# MFC-02F – Vérification des entreprises (professionnels)

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                             |
|-------------|---------------------------------------------------------|
| Référence   | MFC-02F                                                 |
| Domaine     | KYC Entreprises                                         |
| Priorité    | Critique                                                |
| Acteurs     | Entreprise, Représentant légal, Support, Administrateur |
| Dépendances | MFC-02A à MFC-02E, MFC-03 Gestion des véhicules         |

## 2. Objectif

Vérifier l'existence légale des entreprises utilisant Wayicar, l'identité de leur représentant habilité et leur capacité à publier et gérer une flotte de véhicules en conformité avec la réglementation.

## 3. Périmètre fonctionnel

- Vérification de l'existence juridique de l'entreprise.

- Vérification du représentant légal ou mandataire.

- Contrôle des documents d'immatriculation.

- Validation des pouvoirs de signature.

- Association des véhicules à l'entreprise.

- Revue manuelle des dossiers complexes.

## 4. Documents acceptés

- Registre du commerce ou équivalent.

- Statuts de la société (si requis).

- Identifiant fiscal ou numéro d'entreprise.

- Pièce d'identité du représentant légal.

- Mandat ou délégation de signature.

- Attestation d'assurance professionnelle si applicable.

## 5. Données collectées

- Dénomination sociale.

- Numéro d'immatriculation.

- Numéro fiscal.

- Adresse du siège.

- Nom du représentant légal.

- Coordonnées de contact.

- Documents justificatifs.

## 6. Workflow principal

1.  Saisie des informations de l'entreprise.

2.  Téléversement des documents.

3.  Contrôle qualité et OCR.

4.  Vérification de cohérence.

5.  Validation du représentant légal.

6.  Décision automatique ou revue manuelle.

7.  Notification du résultat.

## 7. Règles métier

- L'entreprise doit être légalement enregistrée.

- Le représentant doit être vérifié via le parcours KYC.

- Un mandataire doit fournir une délégation valide.

- Les documents expirés, falsifiés ou incomplets sont refusés.

- Une entreprise validée peut gérer plusieurs véhicules et plusieurs utilisateurs autorisés.

## 8. Statuts

| Statut         | Description                         |
|----------------|-------------------------------------|
| Non soumis     | Aucun dossier                       |
| En analyse     | Contrôles en cours                  |
| Revue manuelle | Décision humaine requise            |
| Validé         | Entreprise approuvée                |
| Refusé         | Dossier rejeté                      |
| À compléter    | Informations ou documents manquants |

## 9. Cas de rejet

- Entreprise introuvable dans les registres applicables.

- Documents illisibles ou falsifiés.

- Représentant non habilité.

- Mandat invalide.

- Incohérence entre les informations déclarées et les justificatifs.

## 10. Permissions

| Action                   | Entreprise | Support | Administrateur |
|--------------------------|------------|---------|----------------|
| Déposer un dossier       | Oui        | Non     | Non            |
| Consulter le statut      | Oui        | Oui     | Oui            |
| Demander des compléments | Non        | Oui     | Oui            |
| Valider manuellement     | Non        | Non     | Oui            |
| Refuser un dossier       | Non        | Non     | Oui            |

## 11. Notifications

- Dossier reçu.

- Analyse en cours.

- Informations complémentaires requises.

- Entreprise validée.

- Dossier refusé.

## 12. Exigences non fonctionnelles

- Chiffrement des données et documents.

- Journalisation des décisions.

- Respect des exigences de protection des données.

- Architecture permettant la gestion de flottes multi-utilisateurs.

## 13. Critères d'acceptation

- Une entreprise conforme obtient le statut 'Validé'.

- Le représentant légal doit disposer d'un KYC valide.

- Un dossier incomplet est placé au statut 'À compléter'.

- Chaque changement de statut est historisé et notifié.

## 14. KPI

- Taux de validation des entreprises.

- Taux de revue manuelle.

- Délai moyen de validation.

- Taux de dossiers incomplets.

- Nombre de flottes professionnelles actives.
