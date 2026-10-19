Projet : Wayicar  
Catalogue Fonctionnel Maître

# 1. Identification

| **Élément** | **Description**                                                                 |
|-------------|---------------------------------------------------------------------------------|
| Référence   | MFC-09E                                                                         |
| Domaine     | Notifications et communications administratives                                 |
| Priorité    | Élevée                                                                          |
| Phase       | MVP pour les messages administratifs essentiels ; campagnes avancées en Phase 2 |
| Acteurs     | Administrateur, Marketing, Support, Conformité, Utilisateur                     |
| Dépendances | MFC-09A à MFC-09D, MFC-01 Comptes, MFC-04 Catalogue                             |

# 2. Objectif

Permettre aux équipes autorisées de créer, planifier, segmenter, diffuser et mesurer des campagnes ou messages administratifs adressés à un ensemble ciblé d'utilisateurs, tout en respectant les préférences, la réglementation et les règles anti-spam.

# 3. Périmètre fonctionnel

- Création de campagnes transactionnelles, informatives ou marketing.

- Segmentation des destinataires.

- Sélection des canaux de diffusion.

- Planification immédiate ou différée.

- Prévisualisation et envoi de test.

- Validation avant diffusion.

- Suivi de la délivrabilité, des ouvertures et des clics.

- Suspension ou annulation d’une campagne.

- Archivage et historique des campagnes.

# 4. Types de campagnes

| **Type**       | **Exemples**                                                   | **Caractère**                             |
|----------------|----------------------------------------------------------------|-------------------------------------------|
| Administratif  | Maintenance, changement de conditions, interruption de service | Obligatoire ou réglementaire              |
| Transactionnel | Rappel de réservation, document à signer, paiement attendu     | Lié à une action utilisateur              |
| Marketing      | Promotions, lancement de service, programme de fidélité        | Soumis au consentement                    |
| Sécurité       | Alerte fraude, activité suspecte, incident majeur              | Prioritaire et potentiellement multicanal |

# 5. Critères de segmentation

- Rôle utilisateur : locataire, propriétaire, professionnel.

- Pays, ville ou zone géographique.

- Statut du compte ou du KYC.

- Historique de réservation.

- Type de véhicule ou flotte.

- Préférences et consentements marketing.

- Langue.

- Niveau d’activité ou date de dernière connexion.

# 6. Workflow principal

1.  Création de la campagne.

2.  Sélection du type, du modèle et du canal.

3.  Définition du segment de destinataires.

4.  Prévisualisation et envoi de test.

5.  Validation par un rôle habilité.

6.  Planification ou lancement immédiat.

7.  Suivi des résultats et traitement des erreurs.

8.  Clôture et archivage.

# 7. Règles métier

| **Référence** | **Règle**                                                                                       |
|---------------|-------------------------------------------------------------------------------------------------|
| RM-01         | Les campagnes marketing ne sont envoyées qu’aux utilisateurs ayant consenti à les recevoir.     |
| RM-02         | Les messages administratifs ou de sécurité peuvent être obligatoires selon leur nature.         |
| RM-03         | Une campagne doit être validée avant son envoi à plus d’un seuil configurable de destinataires. |
| RM-04         | Chaque campagne possède un identifiant unique, un auteur et un historique complet.              |
| RM-05         | Les doublons de destinataires sont supprimés avant diffusion.                                   |
| RM-06         | Les heures de silence et fuseaux horaires sont respectés, sauf urgence critique.                |
| RM-07         | Une campagne planifiée peut être annulée tant que son envoi n’a pas commencé.                   |
| RM-08         | Les désabonnements et oppositions sont appliqués immédiatement aux campagnes futures.           |

# 8. Statuts

| **Statut**    | **Description**                 |
|---------------|---------------------------------|
| Brouillon     | Campagne en préparation         |
| En validation | Approbation requise             |
| Planifiée     | Envoi programmé                 |
| En cours      | Diffusion active                |
| Suspendue     | Envoi interrompu                |
| Terminée      | Diffusion achevée               |
| Annulée       | Campagne non envoyée ou arrêtée |

# 9. Cas d’erreur

| **Code** | **Situation**             | **Comportement attendu**                                    |
|----------|---------------------------|-------------------------------------------------------------|
| CMP-001  | Segment vide              | Bloquer l’envoi et avertir l’auteur.                        |
| CMP-002  | Modèle incomplet          | Refuser la validation.                                      |
| CMP-003  | Canal indisponible        | Mettre en attente ou basculer selon les règles de fallback. |
| CMP-004  | Consentement absent       | Exclure le destinataire des campagnes marketing.            |
| CMP-005  | Quota fournisseur dépassé | Suspendre et reprendre selon la capacité disponible.        |
| CMP-006  | Campagne dupliquée        | Alerter et empêcher un double envoi involontaire.           |

# 10. Permissions

| **Action**                          | **Support** | **Marketing**      | **Conformité**       | **Administrateur** |
|-------------------------------------|-------------|--------------------|----------------------|--------------------|
| Créer un message administratif      | Oui         | Oui                | Oui                  | Oui                |
| Créer une campagne marketing        | Non         | Oui                | Non                  | Oui                |
| Valider une campagne                | Non         | Selon habilitation | Oui si réglementaire | Oui                |
| Suspendre une campagne              | Oui         | Oui                | Oui                  | Oui                |
| Modifier les règles de segmentation | Non         | Non                | Non                  | Oui                |

# 11. Notifications et confirmations

- Campagne enregistrée.

- Validation requise.

- Campagne planifiée.

- Diffusion démarrée.

- Campagne suspendue ou annulée.

- Diffusion terminée avec rapport disponible.

- Erreur ou taux d’échec anormal détecté.

# 12. Exigences non fonctionnelles

- Traitement asynchrone et scalable.

- Prévisualisation fidèle sur chaque canal.

- Journal d’audit complet.

- Protection anti-spam et limitation des cadences.

- Gestion des fuseaux horaires et langues.

- Segmentation performante sur de grands volumes.

- Résilience avec reprise sur incident et idempotence des envois.

# 13. Critères d’acceptation

| **Référence** | **Critère**                                                                          |
|---------------|--------------------------------------------------------------------------------------|
| CA-01         | Une campagne peut être créée, prévisualisée, validée et planifiée.                   |
| CA-02         | La segmentation sélectionne uniquement les destinataires correspondant aux critères. |
| CA-03         | Les préférences et consentements sont respectés.                                     |
| CA-04         | Les statuts d’envoi et erreurs sont visibles en temps réel ou quasi réel.            |
| CA-05         | Une campagne planifiée peut être suspendue ou annulée avant envoi.                   |
| CA-06         | Un rapport final est disponible après la diffusion.                                  |

# 14. KPI

- Nombre de campagnes envoyées.

- Nombre de destinataires ciblés et atteints.

- Taux de délivrabilité.

- Taux d’ouverture et de clic.

- Taux de désabonnement.

- Taux d’échec par canal.

- Taux de conversion attribuable aux campagnes.

- Coût moyen par campagne et par canal.

# 15. Priorisation

| **Phase** | **Fonctionnalités**                                                                                |
|-----------|----------------------------------------------------------------------------------------------------|
| MVP       | Messages administratifs, segmentation simple, e-mail/SMS/Push, planification, historique.          |
| Phase 2   | Segmentation avancée, WhatsApp, A/B testing, campagnes marketing, analytics enrichies.             |
| Phase 3   | Personnalisation IA, optimisation automatique du canal et du moment d’envoi, scoring d’engagement. |
