**MFC-07B – Signature électronique**

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| **Élément** | **Description**                                                              |
|-------------|------------------------------------------------------------------------------|
| Référence   | MFC-07B                                                                      |
| Domaine     | Contrats & Signature électronique                                            |
| Priorité    | Critique                                                                     |
| Phase       | MVP, avec enrichissements en Phase 2                                         |
| Acteurs     | Locataire, Propriétaire, Administrateur, Prestataire de signature            |
| Dépendances | MFC-07A Génération automatique des contrats, MFC-02 KYC, MFC-05 Réservations |

## 2. Objectif

Permettre aux parties de signer électroniquement les contrats et avenants de location, avec authentification des signataires, horodatage, intégrité documentaire, traçabilité et conservation des preuves associées.

## 3. Périmètre fonctionnel

- Affichage et relecture du contrat avant signature.

- Authentification du signataire avant validation.

- Signature électronique du locataire et du propriétaire.

- Signature séquentielle ou parallèle selon le workflow configuré.

- Horodatage de chaque action de signature.

- Génération d’un dossier de preuve.

- Gestion des refus, abandons et expirations.

- Archivage du contrat signé et de ses preuves.

## 4. Niveaux de signature

| **Niveau**                     | **Description**                                                                   | **Usage recommandé**                                       |
|--------------------------------|-----------------------------------------------------------------------------------|------------------------------------------------------------|
| Signature électronique simple  | Consentement explicite, code OTP, case à cocher et horodatage.                    | MVP pour les contrats de location à risque standard.       |
| Signature électronique avancée | Lien renforcé avec le signataire, preuve d’identité et intégrité du document.     | Phase 2 pour les transactions à valeur ou risque élevés.   |
| Signature qualifiée            | Signature reposant sur un certificat qualifié selon la réglementation applicable. | Cas réglementaires ou expansion internationale spécifique. |

## 5. Données et preuves collectées

- Identité et identifiant du signataire.

- Adresse e-mail et numéro de téléphone vérifiés.

- Date et heure de consultation et de signature.

- Adresse IP et informations techniques de session.

- Méthode d’authentification utilisée.

- Empreinte cryptographique du document signé.

- Version du contrat et identifiant de réservation.

- Journal des consentements et événements.

## 6. Workflow principal

1.  Le contrat est généré et placé au statut « À signer ».

2.  Chaque signataire reçoit une notification sécurisée.

3.  Le signataire consulte le contrat et confirme son consentement.

4.  Le système effectue une authentification, par exemple via OTP.

5.  La signature est enregistrée et horodatée.

6.  Lorsque toutes les signatures requises sont recueillies, le contrat est scellé.

7.  Le contrat signé et le dossier de preuve sont archivés.

8.  Une copie est mise à disposition de chaque partie.

## 7. Workflows alternatifs

- Refus de signature : le contrat passe au statut « Refusé » et la réservation suit les règles applicables.

- Expiration : si le délai de signature est dépassé, le contrat et éventuellement la réservation expirent.

- Interruption : l’utilisateur peut reprendre le parcours tant que le lien reste valide.

- Modification de la réservation : toute modification majeure invalide la version non signée et génère une nouvelle version ou un avenant.

## 8. Règles métier

- Un contrat ne devient pleinement signé que lorsque toutes les signatures obligatoires sont recueillies.

- Chaque signature est associée à une version précise et non modifiable du document.

- Un document signé ne peut pas être altéré sans invalider son intégrité.

- Les codes OTP sont à usage unique et expirent après une durée configurable.

- Les liens de signature sont personnels, sécurisés et limités dans le temps.

- Toute action est journalisée dans le dossier de preuve.

- Une modification contractuelle après signature nécessite un avenant ou un nouveau contrat.

- Les durées de conservation des preuves sont configurées selon la juridiction applicable.

## 9. Statuts

| **Statut**          | **Description**                                          |
|---------------------|----------------------------------------------------------|
| Brouillon           | Document préparé mais non encore proposé à la signature. |
| À signer            | Au moins une signature est attendue.                     |
| Partiellement signé | Une partie seulement a signé.                            |
| Signé               | Toutes les signatures requises sont recueillies.         |
| Refusé              | Un signataire a refusé de signer.                        |
| Expiré              | Le délai de signature est dépassé.                       |
| Annulé              | Le processus a été annulé par une action autorisée.      |
| Archivé             | Le contrat et ses preuves sont conservés.                |

## 10. Cas d’erreur et exceptions

| **Code** | **Situation**            | **Comportement attendu**                                       |
|----------|--------------------------|----------------------------------------------------------------|
| SIG-001  | OTP incorrect            | Refuser la signature et incrémenter le compteur de tentatives. |
| SIG-002  | OTP expiré               | Proposer l’envoi d’un nouveau code.                            |
| SIG-003  | Lien expiré              | Bloquer l’accès et proposer une nouvelle invitation.           |
| SIG-004  | Version obsolète         | Empêcher la signature et charger la version active.            |
| SIG-005  | Prestataire indisponible | Conserver le statut et permettre une nouvelle tentative.       |
| SIG-006  | Identité non vérifiée    | Exiger la finalisation du KYC avant signature.                 |
| SIG-007  | Échec d’archivage        | Ne pas clôturer le workflow et générer une alerte technique.   |

## 11. Permissions

| **Action**                     | **Locataire**           | **Propriétaire**        | **Support** | **Administrateur**     |
|--------------------------------|-------------------------|-------------------------|-------------|------------------------|
| Consulter le contrat           | Oui                     | Oui                     | Limité      | Oui                    |
| Signer son contrat             | Oui                     | Oui                     | Non         | Selon rôle contractuel |
| Refuser de signer              | Oui                     | Oui                     | Non         | Non                    |
| Renvoyer une invitation        | Non                     | Non                     | Oui         | Oui                    |
| Annuler un processus           | Non                     | Non                     | Limité      | Oui                    |
| Consulter le dossier de preuve | Oui, version simplifiée | Oui, version simplifiée | Limité      | Oui                    |

## 12. Notifications

- Contrat disponible pour signature.

- Rappel avant expiration.

- Contrat signé par une partie.

- Contrat entièrement signé.

- Signature refusée.

- Lien ou processus expiré.

- Nouvelle version ou avenant disponible.

## 13. Exigences non fonctionnelles

- Chiffrement des échanges et des documents au repos.

- Horodatage fiable et synchronisé.

- Empreinte cryptographique du document signé.

- Journal d’audit complet et non altérable.

- Compatibilité avec plusieurs fournisseurs de signature électronique.

- Interface responsive et accessible sur mobile et web.

- Temps de réponse cible inférieur à 3 secondes hors délai du prestataire externe.

## 14. Critères d’acceptation

- Un utilisateur authentifié peut consulter et signer la version active du contrat.

- Chaque signature est horodatée et associée au bon signataire.

- Le contrat passe au statut « Signé » uniquement après réception de toutes les signatures requises.

- Le document signé et le dossier de preuve sont archivés et téléchargeables.

- Une version obsolète ne peut jamais être signée.

- Les refus, erreurs et expirations sont correctement journalisés et notifiés.

## 15. KPI

- Taux de contrats signés.

- Délai moyen de signature complète.

- Taux d’expiration des invitations.

- Taux d’échec de validation OTP.

- Nombre de refus de signature.

- Taux de reprise après interruption.

- Disponibilité du service de signature.

## 16. Priorisation

| **Phase** | **Fonctionnalités**                                                                                     |
|-----------|---------------------------------------------------------------------------------------------------------|
| MVP       | Signature simple avec OTP, horodatage, journal d’audit, PDF signé et archivage.                         |
| Phase 2   | Signature avancée, authentification renforcée, plusieurs fournisseurs et dossier de preuve enrichi.     |
| Phase 3   | Signature qualifiée selon juridictions, automatisation multi-pays et intégrations partenaires avancées. |
