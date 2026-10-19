# MFC-02 – KYC & Vérification d'identité

Catalogue Fonctionnel Maître - Wayicar

## 1. Identification

| Élément   | Description                                                       |
|-----------|-------------------------------------------------------------------|
| Référence | MFC-02                                                            |
| Domaine   | Conformité, KYC & Sécurité                                        |
| Intitulé  | KYC & Vérification d'identité                                     |
| Priorité  | Critique                                                          |
| Phase     | MVP puis enrichissements                                          |
| Acteurs   | Locataire, Propriétaire, Administrateur, Support, Fournisseur KYC |

## 2. Objectif

Garantir que chaque utilisateur de Wayicar est correctement identifié avant d'accéder aux fonctionnalités sensibles, afin de réduire la fraude, protéger les utilisateurs et respecter les exigences réglementaires applicables.

## 3. Objectifs fonctionnels

- Vérifier l'identité des utilisateurs.

- Vérifier les permis de conduire.

- Vérifier les selfies (liveness / face match).

- Vérifier les propriétaires de véhicules.

- Permettre la validation manuelle si nécessaire.

- Conserver une piste d'audit complète.

## 4. Sous-modules

| Référence | Description                        |
|-----------|------------------------------------|
| MFC-02A   | Vérification d'identité            |
| MFC-02B   | Vérification du permis de conduire |
| MFC-02C   | Selfie et preuve de vie            |
| MFC-02D   | Justificatif de domicile           |
| MFC-02E   | Vérification propriétaire          |
| MFC-02F   | Entreprises                        |
| MFC-02G   | Gestion des statuts KYC            |
| MFC-02H   | Refus et recours                   |
| MFC-02I   | Contrôles AML (Phase 2)            |

## 5. Workflow global

1.  Création du compte.

2.  Téléchargement de la pièce d'identité.

3.  Capture du selfie.

4.  Contrôle automatique par le fournisseur KYC.

5.  Contrôle du permis de conduire.

6.  Validation automatique ou revue manuelle.

7.  Attribution du statut KYC.

8.  Activation des fonctionnalités autorisées.

## 6. Statuts KYC

| Statut                                | Description                       |
|---------------------------------------|-----------------------------------|
| Non commencé                          | Aucun document fourni             |
| En cours                              | Documents en analyse              |
| Informations complémentaires requises | Documents insuffisants            |
| Validé                                | KYC approuvé                      |
| Refusé                                | KYC rejeté                        |
| Suspendu                              | Validation retirée temporairement |
| Expiré                                | Documents à renouveler            |

## 7. Règles métier

- Un utilisateur non vérifié ne peut pas réserver ou publier un véhicule.

- Les documents doivent être lisibles et non expirés.

- Une vérification renforcée peut être exigée en cas de suspicion de fraude.

- Chaque décision KYC est historisée.

- Les données KYC sont conservées conformément aux exigences légales et à la politique de confidentialité.

## 8. Permissions

| Action                      | Utilisateur | Support | Admin |
|-----------------------------|-------------|---------|-------|
| Déposer documents           | Oui         | Non     | Non   |
| Consulter statut            | Oui         | Oui     | Oui   |
| Valider manuellement        | Non         | Non     | Oui   |
| Demander nouveaux documents | Non         | Oui     | Oui   |
| Refuser un KYC              | Non         | Non     | Oui   |

## 9. Intégrations

- Smile Identity (recommandé pour l'Afrique).

- Veriff.

- Sumsub.

- Onfido ou fournisseur équivalent.

## 10. Exigences non fonctionnelles

- Transmission chiffrée des documents.

- Traçabilité complète des décisions.

- Temps de réponse cible inférieur à 60 secondes pour une validation automatique.

- Respect des réglementations applicables sur la protection des données.

## 11. Critères d'acceptation

- Un utilisateur avec un KYC validé peut accéder aux fonctionnalités autorisées.

- Un document expiré est refusé.

- Un selfie non conforme entraîne une nouvelle demande.

- Chaque changement de statut est notifié à l'utilisateur.

## 12. KPI

- Taux de validation KYC.

- Délai moyen de validation.

- Taux de refus.

- Nombre de dossiers en revue manuelle.

- Taux de fraude détectée.
