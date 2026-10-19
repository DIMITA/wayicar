Projet : Wayicar  
Catalogue Fonctionnel Maître

# 1. Identification

| **Élément** | **Description**                                                                                  |
|-------------|--------------------------------------------------------------------------------------------------|
| Référence   | MFC-07G                                                                                          |
| Domaine     | Contrats, conformité juridique et preuve électronique                                            |
| Priorité    | Critique                                                                                         |
| Phase       | MVP pour les preuves essentielles ; enrichissements en Phase 2                                   |
| Acteurs     | Locataire, Propriétaire, Support, Juridique/Conformité, Administrateur, Prestataire de signature |
| Dépendances | MFC-02 KYC, MFC-05 Réservations, MFC-07A à MFC-07F, MFC-06 Paiements                             |

# 2. Objectif

Garantir que les contrats, signatures électroniques, avenants et documents associés disposent d'une valeur probante suffisante en cas de contrôle, contestation ou litige. Le module doit assurer l'identification des signataires, l'intégrité des documents, l'horodatage, la conservation des preuves et la traçabilité complète du cycle contractuel.

# 3. Périmètre fonctionnel

- Constitution automatique d'un dossier de preuve pour chaque contrat et avenant.

- Identification et authentification des signataires.

- Horodatage des actions contractuelles et des signatures.

- Calcul et conservation d'empreintes cryptographiques des documents.

- Journal d'audit détaillé et infalsifiable.

- Vérification de l'intégrité et de l'authenticité des documents.

- Gestion des certificats, preuves OTP et références du prestataire de signature.

- Export d'un dossier de preuve en cas de litige, audit ou demande d'une autorité habilitée.

- Gestion des durées de conservation et des restrictions d'accès.

# 4. Éléments du dossier de preuve

| **Élément**               | **Contenu minimal**                                                                     |
|---------------------------|-----------------------------------------------------------------------------------------|
| Identification du contrat | Numéro de contrat, réservation, version, date de génération et type de document.        |
| Identité des parties      | Identifiants utilisateurs, données KYC pertinentes, rôle dans le contrat.               |
| Authentification          | Méthode utilisée, OTP, session, appareil, adresse IP et résultat de l'authentification. |
| Signature                 | Date, heure, identité du signataire, référence du prestataire, niveau de signature.     |
| Intégrité                 | Empreinte cryptographique du document avant et après signature.                         |
| Horodatage                | Horodatages de génération, consultation, acceptation et signature.                      |
| Consentement              | Acceptation explicite des conditions et preuve de présentation du document.             |
| Journal d'audit           | Chronologie des consultations, téléchargements, refus, relances et signatures.          |
| Documents associés        | Contrat, avenants, état des lieux, pièces jointes et annexes applicables.               |

# 5. Workflow principal

1.  Le contrat ou l'avenant est généré à partir d'un modèle publié.

2.  Le système vérifie la complétude des données contractuelles.

3.  Une empreinte cryptographique initiale est calculée.

4.  Le document est présenté aux signataires pour consultation et consentement.

5.  Chaque signataire est authentifié selon le niveau de signature requis.

6.  La signature est enregistrée avec son horodatage et ses données de preuve.

7.  Une empreinte finale est calculée sur le document signé.

8.  Le dossier de preuve complet est constitué et archivé.

9.  Le document et le dossier de preuve sont rendus consultables selon les droits.

# 6. Règles métier

| **Référence** | **Règle**                                                                                                      |
|---------------|----------------------------------------------------------------------------------------------------------------|
| RM-01         | Chaque contrat signé doit être associé à un dossier de preuve unique.                                          |
| RM-02         | Le document signé ne doit plus pouvoir être modifié sans création d'une nouvelle version ou d'un avenant.      |
| RM-03         | Chaque action contractuelle importante doit être horodatée et attribuée à un acteur identifiable.              |
| RM-04         | Toute vérification d'intégrité doit comparer l'empreinte calculée à l'empreinte archivée.                      |
| RM-05         | Les preuves OTP, certificats et journaux techniques ne doivent être accessibles qu'aux rôles autorisés.        |
| RM-06         | Le niveau de signature requis est configurable selon le pays, le type de contrat et le niveau de risque.       |
| RM-07         | Les échecs d'authentification et de signature doivent être journalisés.                                        |
| RM-08         | La suppression d'un dossier de preuve est interdite avant l'expiration de la durée de conservation applicable. |
| RM-09         | Tout export du dossier de preuve doit être tracé avec son auteur, sa date et son motif.                        |
| RM-10         | Les décisions administratives affectant la valeur probante doivent être justifiées et auditées.                |

# 7. Niveaux de signature

| **Niveau**                     | **Usage recommandé**                                | **Exigences**                                                                 |
|--------------------------------|-----------------------------------------------------|-------------------------------------------------------------------------------|
| Signature électronique simple  | Contrats standards à faible risque                  | Consentement explicite, OTP ou authentification de session, horodatage.       |
| Signature électronique avancée | Contrats à enjeu financier ou probatoire élevé      | Identification renforcée, lien univoque au signataire, intégrité du document. |
| Signature qualifiée            | Cas imposés par une réglementation ou un partenaire | Certificat qualifié et prestataire conforme aux exigences applicables.        |

# 8. Statuts

| **Statut**      | **Description**                                        |
|-----------------|--------------------------------------------------------|
| À constituer    | Le dossier de preuve n'est pas encore complet.         |
| En constitution | Les signatures ou preuves sont en cours de collecte.   |
| Complet         | Tous les éléments requis sont disponibles.             |
| Vérifié         | L'intégrité et la cohérence ont été contrôlées.        |
| En anomalie     | Une preuve manque ou une incohérence a été détectée.   |
| Archivé         | Le dossier est conservé selon la politique applicable. |

# 9. Cas d'erreur et anomalies

| **Code** | **Situation**                          | **Comportement attendu**                                                  |
|----------|----------------------------------------|---------------------------------------------------------------------------|
| PRV-001  | Empreinte du document incohérente      | Bloquer la validation, créer une alerte et interdire l'usage du document. |
| PRV-002  | Horodatage indisponible                | Placer le dossier en anomalie et relancer le service.                     |
| PRV-003  | Authentification du signataire échouée | Refuser la signature et journaliser l'échec.                              |
| PRV-004  | Preuve OTP manquante                   | Empêcher la clôture du dossier si cette preuve est obligatoire.           |
| PRV-005  | Certificat expiré ou invalide          | Rejeter la signature ou lancer une nouvelle procédure.                    |
| PRV-006  | Dossier incomplet                      | Afficher les éléments manquants et demander une régularisation.           |
| PRV-007  | Accès non autorisé                     | Refuser l'accès et journaliser la tentative.                              |
| PRV-008  | Échec d'archivage                      | Conserver le document en attente et déclencher une alerte technique.      |

# 10. Permissions

| **Action**                              | **Utilisateur**         | **Support**      | **Juridique/Conformité** | **Administrateur** |
|-----------------------------------------|-------------------------|------------------|--------------------------|--------------------|
| Consulter son contrat signé             | Oui                     | Oui si habilité  | Oui                      | Oui                |
| Consulter le dossier de preuve détaillé | Limité                  | Limité           | Oui                      | Oui                |
| Vérifier l'intégrité                    | Oui, résultat simplifié | Oui              | Oui                      | Oui                |
| Exporter un dossier de preuve           | Non                     | Sur autorisation | Oui                      | Oui                |
| Modifier les règles probatoires         | Non                     | Non              | Non                      | Oui                |
| Clôturer une anomalie                   | Non                     | Non              | Oui                      | Oui                |

# 11. Notifications

- Signature validée et dossier de preuve constitué.

- Dossier de preuve incomplet.

- Anomalie d'intégrité détectée.

- Authentification ou signature échouée.

- Dossier exporté dans le cadre d'un litige ou d'un audit.

- Fin prochaine de la durée de conservation, lorsque cette notification est requise.

# 12. Exigences non fonctionnelles

- Chiffrement des documents et preuves en transit et au repos.

- Journal d'audit non modifiable par les utilisateurs standards.

- Empreinte cryptographique robuste, par exemple SHA-256 ou mécanisme équivalent.

- Horodatage synchronisé sur une source de temps fiable.

- Disponibilité cible de 99,9 % pour la consultation des preuves.

- Sauvegardes redondantes et mécanisme de reprise après sinistre.

- Séparation stricte des rôles entre support, conformité et administration.

- Compatibilité avec plusieurs prestataires de signature et d'horodatage.

# 13. Critères d'acceptation

| **Référence** | **Critère**                                                                                              |
|---------------|----------------------------------------------------------------------------------------------------------|
| CA-01         | Après signature complète, un dossier de preuve unique est automatiquement créé.                          |
| CA-02         | L'empreinte du document signé peut être recalculée et vérifiée.                                          |
| CA-03         | Chaque signature est reliée à un signataire authentifié et à un horodatage.                              |
| CA-04         | Toute consultation ou export du dossier de preuve est journalisé.                                        |
| CA-05         | Une anomalie d'intégrité bloque l'usage probatoire du document.                                          |
| CA-06         | Les éléments de preuve restent accessibles pendant la durée de conservation.                             |
| CA-07         | Un utilisateur non habilité ne peut pas consulter les données techniques détaillées.                     |
| CA-08         | Un dossier de preuve exporté contient le contrat, les signatures, les horodatages et le journal d'audit. |

# 14. Données fonctionnelles

- Identifiant du dossier de preuve.

- Identifiant et version du contrat.

- Identité et rôle des signataires.

- Méthode d'authentification.

- Référence OTP ou certificat.

- Adresse IP et appareil.

- Horodatages.

- Empreinte cryptographique.

- Référence du prestataire de signature.

- Statut d'intégrité.

- Historique des événements.

- Durée et échéance de conservation.

# 15. KPI

- Taux de dossiers de preuve complets.

- Taux d'anomalies d'intégrité.

- Délai moyen de constitution d'un dossier.

- Nombre d'échecs d'authentification ou de signature.

- Nombre d'exports de dossiers de preuve.

- Temps moyen de résolution des anomalies.

- Taux de vérification réussie des empreintes.

# 16. Priorisation

| **Phase** | **Fonctionnalités**                                                                                         |
|-----------|-------------------------------------------------------------------------------------------------------------|
| MVP       | Dossier de preuve, authentification OTP, horodatage, empreinte cryptographique, audit, archivage.           |
| Phase 2   | Signature avancée, certificats, prestataire d'horodatage externe, export probatoire enrichi.                |
| Phase 3   | Signature qualifiée, vérification multi-pays, automatisation de contrôles juridiques et conformité avancée. |
