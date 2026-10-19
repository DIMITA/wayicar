**Wayicar**

**MFC-13E  
Journal d’audit, sécurité et conformité**

*Catalogue Fonctionnel Maître – Module Administration*

Version 1.0 – Août 2026

# 1. Identification

| **Élément**                 | **Description**                                                                                                                  |
|-----------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| **Code fonctionnel**        | MFC-13E                                                                                                                          |
| **Module parent**           | MFC-13 – Administration                                                                                                          |
| **Intitulé**                | Journal d’audit, sécurité et conformité                                                                                          |
| **Priorité**                | Critique                                                                                                                         |
| **Phase recommandée**       | MVP pour les journaux essentiels, enrichissement en phase 2                                                                      |
| **Utilisateurs principaux** | Super administrateur, administrateur sécurité, responsable conformité, auditeur autorisé, support de niveau supérieur            |
| **Systèmes concernés**      | Back-office, application web, application mobile, API, base de données, paiements, KYC, notifications et outils d’administration |

# 2. Objectif

Le sous-module Journal d’audit, sécurité et conformité permet d’enregistrer, de centraliser, de consulter et d’exploiter les événements significatifs survenus sur la plateforme Wayicar.

- Garantir la traçabilité des actions réalisées par les utilisateurs, les administrateurs et les systèmes automatisés.

- Détecter les activités anormales, abusives ou potentiellement frauduleuses.

- Faciliter les investigations de sécurité et le traitement des incidents.

- Démontrer le respect des obligations réglementaires, contractuelles et internes.

- Conserver les preuves nécessaires en cas de litige, de fraude, de contrôle ou d’audit.

- Surveiller les accès aux données sensibles et les modifications administratives.

- Assurer l’intégrité et la non-altération des traces enregistrées.

# 3. Périmètre fonctionnel

- Journalisation des connexions et tentatives de connexion.

- Traçabilité des actions administratives et des modifications de données sensibles.

- Événements liés aux réservations, paiements, remboursements et cautions.

- Contrôles KYC, décisions de conformité et accès aux données personnelles.

- Incidents, alertes de sécurité, exports et téléchargements sensibles.

- Conservation, archivage, gel probatoire et suppression contrôlée des journaux.

- Recherche, filtrage, analyse et génération de rapports d’audit.

- Détection d’événements suspects et gestion des preuves numériques.

# 4. Fonctionnalités principales

### MFC-13E-F01 – Journalisation des authentifications

Le système enregistre les événements d’authentification.

- Connexion réussie ou échouée

- Déconnexion et expiration de session

- Réinitialisation ou modification du mot de passe

- Activation ou désactivation du MFA

- Utilisation d’un code OTP

- Verrouillage ou déverrouillage de compte

- Connexion depuis un nouvel appareil, une nouvelle IP ou une localisation inhabituelle

- Révocation d’une session active

> Informations à enregistrer :

- Identifiant utilisateur

- Date et heure

- Adresse IP

- Appareil, navigateur et système d’exploitation

- Résultat et méthode d’authentification

- Motif d’échec sans divulgation sensible

### MFC-13E-F02 – Journalisation des actions administratives

Toute action sensible réalisée depuis le back-office doit être enregistrée.

- Création, modification, suspension ou suppression de compte

- Validation ou rejet KYC

- Modification ou annulation administrative de réservation

- Remboursement manuel ou changement de caution

- Modification d’un tarif, d’une commission ou d’une pénalité

- Changement de statut véhicule, rôle ou permission

- Consultation ou téléchargement de documents sensibles

- Traitement d’un litige

- Suppression ou anonymisation de données

- Modification d’un paramètre général ou d’une règle de sécurité

> Informations à enregistrer :

- Administrateur et rôle utilisé

- Date et heure

- Objet concerné

- Valeur précédente et nouvelle valeur

- Justification

- Adresse IP

- Résultat

- Identifiant de corrélation

### MFC-13E-F03 – Journalisation des modifications de données

Le système conserve l’historique des modifications portant sur les données critiques.

- Identité et coordonnées utilisateur

- Informations de paiement masquées

- Données KYC et permis de conduire

- Véhicule, prix et disponibilités

- Réservation, état des lieux, sinistre et litige

- Avis, réputation, remboursement et indemnisation

- Rôles, permissions et configuration de sécurité

> Informations à enregistrer :

- Valeur avant et après modification

- Auteur et canal

- Horodatage

- Motif

- Source de la demande

- Référence métier

> Les mots de passe, OTP, clés API, secrets techniques et données bancaires complètes ne doivent jamais apparaître en clair dans les journaux.

### MFC-13E-F04 – Journalisation des événements métier critiques

Les événements majeurs du parcours de location sont enregistrés.

- Création et validation d’annonce

- Demande, acceptation ou refus de réservation

- Paiement autorisé ou refusé

- Mise en attente, prélèvement ou libération de caution

- Début, prolongation et restitution de location

- État des lieux, déclaration de dommage et ouverture de litige

- Indemnisation, remboursement, publication ou modération d’avis

### MFC-13E-F05 – Journalisation des accès aux données personnelles

Le système trace les accès aux données personnelles sensibles.

- Consultation d’identité, permis ou justificatif de domicile

- Consultation de coordonnées bancaires masquées

- Téléchargement de pièces justificatives

- Export de données personnelles

- Accès à un dossier de litige, échanges privés, géolocalisation ou historique de paiement

> Informations à enregistrer :

- Identité de la personne

- Finalité

- Catégorie de données

- Objet métier

- Date et heure

- Action : visualisation, téléchargement, export ou modification

### MFC-13E-F06 – Détection des activités suspectes

Le système identifie automatiquement des comportements pouvant indiquer une attaque, une fraude ou un abus.

- Nombre élevé de tentatives échouées

- Connexions successives depuis plusieurs pays

- Changement soudain d’IP ou d’appareil

- Réinitialisations répétées du mot de passe

- Modification inhabituelle de coordonnées bancaires

- Création massive de comptes depuis une même IP

- Téléchargements ou consultations excessifs

- Actions administratives inhabituelles

- Changements successifs de rôles

- Volumes anormaux de remboursements

- Désactivation d’une règle de sécurité

- Tentatives d’accès non autorisées ou appels API anormaux

> Informations à enregistrer :

- Niveau de risque

- Catégorie

- Statut

- Règle de détection

- Score de suspicion

- Recommandation de traitement

### MFC-13E-F07 – Gestion des alertes de sécurité

Une alerte peut être créée automatiquement ou manuellement. Niveaux : information, faible, modéré, élevé et critique.

> Informations à enregistrer :

- Identifiant unique

- Date de détection

- Source et règle déclenchée

- Comptes ou ressources concernés

- Criticité

- Événements associés

- Responsable assigné

- Commentaires et mesures prises

- Statut et date de clôture

### MFC-13E-F08 – Consultation du journal d’audit

Une interface dédiée permet aux utilisateurs habilités de consulter les événements.

- Date et heure

- Type d’événement

- Acteur et rôle

- Objet concerné

- Action et résultat

- Niveau de risque

- Adresse IP et canal

- Référence métier

- Statut d’investigation

### MFC-13E-F09 – Recherche et filtres avancés

La recherche multicritère couvre notamment la période, l’utilisateur, l’administrateur, le rôle, le module, l’IP, l’appareil, la localisation, le risque, le statut et les identifiants métier. Les recherches complexes peuvent être enregistrées comme vues personnalisées.

### MFC-13E-F10 – Timeline d’un objet métier

Le système reconstitue la chronologie complète d’un utilisateur, véhicule, réservation, paiement, litige, dossier KYC ou incident.

### MFC-13E-F11 – Export des journaux

Les utilisateurs habilités peuvent exporter les résultats en CSV, XLSX, PDF ou JSON. Chaque export est journalisé et protégé.

> Informations à enregistrer :

- Auteur

- Date et heure

- Filtres appliqués

- Volume

- Format

- Justification

- Destinataire déclaré si nécessaire

### MFC-13E-F12 – Rapports d’audit et de conformité

Le système génère des rapports périodiques ou à la demande : connexions administratives, accès refusés, changements de rôles, accès aux données sensibles, remboursements manuels, événements KYC, incidents, exports et suppressions.

### MFC-13E-F13 – Conservation et archivage

Des durées de conservation différenciées sont configurables selon la catégorie. À échéance, les données sont supprimées, anonymisées ou archivées de manière sécurisée, sauf obligation de conservation prolongée.

### MFC-13E-F14 – Gel probatoire des journaux

Les journaux liés à un litige, une fraude, un incident ou une procédure peuvent être placés sous gel probatoire pour empêcher suppression, anonymisation, altération ou purge.

### MFC-13E-F15 – Intégrité et non-altération des traces

Les journaux sont protégés par une écriture append-only lorsque possible, un horodatage fiable, des contrôles d’intégrité, des sauvegardes et une séparation stricte des fonctions.

### MFC-13E-F16 – Corrélation des événements

Un identifiant de corrélation permet de relier les événements produits par plusieurs services au sein d’une même chaîne d’audit.

### MFC-13E-F17 – Gestion des incidents de sécurité

Un dossier d’incident peut être créé à partir d’un ou plusieurs événements et contenir la description, la gravité, les actifs et utilisateurs concernés, les preuves, les mesures de confinement, les actions correctives et la décision de notification.

### MFC-13E-F18 – Tableau de bord sécurité et conformité

Le tableau de bord présente les volumes d’événements, alertes ouvertes et critiques, échecs de connexion, comptes verrouillés, incidents, délais de traitement, exports, tendances et conformité aux délais.

### MFC-13E-F19 – Notifications de sécurité

Les personnes habilitées sont notifiées en cas de connexion administrateur inhabituelle, changement de rôle critique, désactivation du MFA, export massif, accès interdit, modification de paiement, incident critique ou perte d’intégrité.

### MFC-13E-F20 – API et intégration avec des outils de sécurité

Les événements peuvent être transmis à un SIEM, un outil de fraude, de supervision, de gestion des incidents, de sauvegarde ou de conformité. Les échanges sont authentifiés, chiffrés, minimisés et journalisés.

# 5. Workflow principal de consultation d’un événement

1.  L’utilisateur se connecte au back-office.

2.  Le système vérifie son rôle et ses permissions.

3.  L’utilisateur ouvre le menu « Journal d’audit ».

4.  Il sélectionne une période ou applique des filtres.

5.  Le système retourne la liste des événements.

6.  L’utilisateur ouvre un événement et consulte les détails.

7.  Il accède aux objets liés.

8.  Il peut ajouter un commentaire d’investigation.

9.  Il peut créer une alerte ou un incident.

10. Toute consultation et toute action sont à leur tour journalisées.

# 6. Workflow de traitement d’une alerte de sécurité

11. Une règle détecte une activité inhabituelle.

12. Le système crée une alerte et attribue une criticité.

13. Les responsables concernés sont notifiés.

14. L’alerte est assignée à un analyste.

15. L’analyste examine les événements, comptes, appareils, IP et objets liés.

16. Il classe l’alerte : incident confirmé, comportement légitime, faux positif ou analyse complémentaire.

17. En cas d’incident, un dossier est créé.

18. Des mesures de confinement peuvent être appliquées : verrouillage, révocation de session, suspension de paiement ou blocage IP.

19. Les actions correctives sont documentées.

20. L’alerte est clôturée après validation et la piste d’audit est conservée.

# 7. Workflow d’export d’un rapport d’audit

21. L’utilisateur définit la période et les filtres.

22. Il sélectionne « Exporter ».

23. Le système vérifie l’autorisation.

24. Une authentification renforcée est demandée pour un export sensible.

25. L’utilisateur saisit une justification.

26. Le système génère le fichier et le rend disponible de manière sécurisée.

27. L’export est enregistré dans le journal.

28. Une notification peut être envoyée au responsable conformité.

# 8. Workflow de gel probatoire

29. Un incident, un litige ou une investigation est ouvert.

30. Le responsable identifie les événements concernés.

31. Il sélectionne « Placer sous gel probatoire ».

32. Il renseigne le motif, la référence du dossier, la durée estimée et le responsable.

33. Le système empêche toute suppression ou anonymisation.

34. À la clôture du dossier, une demande de levée est créée.

35. La levée est validée par une personne habilitée.

36. L’ensemble du processus est journalisé.

# 9. Règles métier

**MFC-13E-RM01 –** Toute action administrative sensible doit générer un événement d’audit.

**MFC-13E-RM02 –** Un événement enregistré ne peut pas être modifié ou supprimé par un administrateur métier.

**MFC-13E-RM03 –** Tous les événements sont horodatés à partir d’une référence temporelle fiable et normalisée.

**MFC-13E-RM04 –** Chaque événement est rattaché à un acteur identifié ou à un service technique nommé.

**MFC-13E-RM05 –** Seules les personnes disposant d’une permission explicite peuvent consulter les journaux.

**MFC-13E-RM06 –** Une personne ne peut pas réaliser seule une action critique, modifier les preuves et valider sa propre investigation.

**MFC-13E-RM07 –** Les actions à fort impact nécessitent une justification.

**MFC-13E-RM08 –** Les mots de passe, OTP, clés API, jetons et secrets ne sont jamais enregistrés en clair.

**MFC-13E-RM09 –** Les données sensibles sont masquées ou pseudonymisées lorsque leur affichage complet n’est pas nécessaire.

**MFC-13E-RM10 –** Toute consultation d’un journal sensible est elle-même journalisée.

**MFC-13E-RM11 –** Tout export est autorisé, limité au besoin et enregistré.

**MFC-13E-RM12 –** Le MFA est exigé pour les journaux critiques et les exports sensibles.

**MFC-13E-RM13 –** La durée de conservation dépend de la catégorie, des obligations et du besoin de preuve.

**MFC-13E-RM14 –** Un journal sous gel probatoire ne peut pas être purgé.

**MFC-13E-RM15 –** Une alerte critique est transmise immédiatement aux responsables.

**MFC-13E-RM16 –** Les tentatives d’accès refusées sont enregistrées.

**MFC-13E-RM17 –** Le journal ne contient que les données nécessaires.

**MFC-13E-RM18 –** Les journaux critiques restent accessibles en cas d’indisponibilité partielle.

**MFC-13E-RM19 –** Les services utilisent une source de temps cohérente.

**MFC-13E-RM20 –** Les règles de détection, droits d’accès et politiques de conservation sont révisés périodiquement.

# 10. Permissions

| **Action**                                       | **Super admin**     | **Admin sécurité** | **Conformité**  | **Auditeur**      | **Support** | **Admin métier** |
|--------------------------------------------------|---------------------|--------------------|-----------------|-------------------|-------------|------------------|
| **Consulter les journaux généraux**              | Oui                 | Oui                | Oui             | Lecture           | Limité      | Limité           |
| **Consulter les journaux de sécurité**           | Oui                 | Oui                | Oui             | Lecture autorisée | Non         | Non              |
| **Consulter les accès aux données personnelles** | Oui                 | Oui                | Oui             | Selon mandat      | Non         | Non              |
| **Créer une alerte**                             | Oui                 | Oui                | Oui             | Non               | Limité      | Non              |
| **Clôturer une alerte**                          | Oui                 | Oui                | Selon procédure | Non               | Non         | Non              |
| **Créer un incident**                            | Oui                 | Oui                | Oui             | Non               | Non         | Non              |
| **Exporter les journaux**                        | Oui                 | Oui                | Oui             | Selon mandat      | Non         | Non              |
| **Placer sous gel probatoire**                   | Oui                 | Oui                | Oui             | Non               | Non         | Non              |
| **Lever un gel probatoire**                      | Oui                 | Avec validation    | Avec validation | Non               | Non         | Non              |
| **Configurer les règles de détection**           | Oui                 | Oui                | Consultation    | Non               | Non         | Non              |
| **Supprimer un journal**                         | Exception contrôlée | Non                | Non             | Non               | Non         | Non              |

# 11. Données principales

## Événement d’audit

- Identifiant

- Type et catégorie

- Date et heure

- Acteur et rôle

- Objet et action

- Résultat

- Ancienne et nouvelle valeur

- Motif

- IP, appareil et localisation approximative

- Canal

- Niveau de risque

- Identifiant de corrélation

- Source technique

- Métadonnées

- Empreinte d’intégrité

## Alerte de sécurité

- Identifiant

- Règle déclenchée

- Criticité et score

- Date de création

- Événements associés

- Utilisateur concerné

- Responsable

- Statut

- Conclusion

- Actions prises

- Date de clôture

## Incident de sécurité

- Identifiant

- Description et catégorie

- Gravité

- Date de détection

- Période d’exposition

- Personnes et données concernées

- Actifs concernés

- Mesures de confinement et correctives

- Statut

- Preuves

- Communications

- Décision de notification

- Rapport de clôture

## Politique de conservation

- Catégorie de journal

- Durée active

- Durée d’archivage

- Règle de suppression ou anonymisation

- Justification

- Date d’entrée en vigueur

- Approbateur

# 12. Cas d’erreur et exceptions

## Erreur d’écriture du journal

L’action sensible doit être refusée ou mise en attente lorsque possible. Une alerte technique est créée, l’événement est placé dans une file de secours et une reprise automatique est tentée.

## Indisponibilité du moteur de recherche

La collecte des journaux continue même si l’interface de recherche est indisponible.

## Export trop volumineux

Le système impose des filtres, limite la période ou génère l’export par lots via un lien sécurisé.

## Accès non autorisé

L’accès est refusé, la tentative est enregistrée et une alerte est déclenchée si les seuils sont dépassés.

# 13. Exigences de sécurité

- Chiffrement en transit et au repos

- MFA pour les fonctions sensibles

- Gestion stricte des rôles

- Protection contre l’altération

- Séparation des environnements

- Sauvegardes chiffrées

- Supervision de l’intégrité

- Masquage des données sensibles

- Protection et expiration des exports

- Révocation des sessions

- Contrôle des accès privilégiés

- Journalisation des maintenances

- Tests réguliers de restauration

- Restriction des accès techniques directs

# 14. Exigences de conformité

- Traçabilité des traitements

- Maîtrise des accès aux données personnelles

- Gestion des incidents

- Application des politiques de conservation

- Preuve des contrôles KYC

- Justification des actions administratives

- Suivi des paiements et remboursements

- Protection des preuves numériques

- Respect des droits des utilisateurs

- Capacité à répondre à un audit ou à une autorité compétente

> Les durées de conservation et obligations de notification devront être validées par le responsable juridique ou le conseil de Wayicar selon les pays d’exploitation.

# 15. Notifications associées

| **Événement**                             | **Destinataire**       | **Canal**            | **Priorité** |
|-------------------------------------------|------------------------|----------------------|--------------|
| **Connexion administrateur inhabituelle** | Admin sécurité         | E-mail + back-office | Élevée       |
| **Multiples tentatives échouées**         | Admin sécurité         | Back-office          | Modérée      |
| **Export massif de données**              | Conformité + sécurité  | E-mail + back-office | Élevée       |
| **Modification de rôle critique**         | Super admin + sécurité | E-mail               | Critique     |
| **Désactivation du MFA**                  | Sécurité               | E-mail + SMS         | Critique     |
| **Incident de données personnelles**      | Conformité + direction | Canal d’urgence      | Critique     |
| **Échec d’intégrité**                     | Sécurité + technique   | Canal d’urgence      | Critique     |
| **Gel probatoire appliqué**               | Responsable du dossier | Back-office          | Élevée       |

# 16. Indicateurs de performance

- Taux d’événements correctement journalisés

- Délai moyen de détection et de prise en charge

- Délai moyen de clôture

- Nombre d’alertes par niveau

- Taux de faux positifs

- Nombre d’accès non autorisés

- Nombre d’exports sensibles

- Nombre d’actions critiques sans justification

- Conformité aux politiques de conservation

- Taux de réussite des contrôles d’intégrité

- Disponibilité du journal

- Volume de journaux par module

- Nombre d’incidents récurrents

# 17. Critères d’acceptation

- Toute connexion réussie ou échouée est journalisée.

- Toute action administrative critique est enregistrée.

- Les anciennes et nouvelles valeurs sont conservées pour les modifications sensibles.

- Les secrets ne sont jamais stockés dans les journaux.

- Les utilisateurs non autorisés ne peuvent pas accéder au journal.

- Les tentatives refusées sont enregistrées.

- Les événements sont recherchables par utilisateur, période, module et objet métier.

- Les utilisateurs habilités peuvent exporter les résultats.

- Chaque export génère une trace d’audit.

- Les journaux ne peuvent pas être modifiés depuis le back-office.

- Une alerte peut être créée à partir d’un événement.

- Une timeline complète est disponible pour une réservation ou un utilisateur.

- Une alerte critique déclenche une notification immédiate.

- Les journaux peuvent être placés sous gel probatoire.

- Les journaux gelés ne sont pas purgés.

- Les politiques de conservation sont configurables.

- Les accès aux documents KYC sont tracés.

- L’intégrité des journaux peut être contrôlée.

- Une panne de l’interface ne bloque pas la collecte.

- Les actions du super administrateur sont également journalisées.

# 18. Dépendances fonctionnelles

- MFC-01 – Authentification et comptes

- MFC-02 – Identité, KYC et vérifications

- MFC-03 – Véhicules et annonces

- MFC-05 – Réservations

- MFC-06 – Paiements et transactions

- MFC-09 – Notifications

- MFC-10 – Avis et réputation

- MFC-11 – Litiges

- MFC-13A – Utilisateurs, rôles et permissions

- MFC-13B – Paramètres généraux et référentiels

- MFC-13C – Supervision opérationnelle

- MFC-13D – Gestion des contenus et configurations

# 19. Découpage MVP et évolutions

## MVP

- Journalisation des connexions et actions administratives

- Historique des modifications critiques

- Recherche et filtres essentiels

- Consultation détaillée

- Export CSV

- Contrôle d’accès par rôle

- Protection contre la modification

- Alertes critiques

- Traçabilité des accès KYC

- Politique de conservation de base

## Phase 2

- Détection avancée d’anomalies

- Score de risque

- Gestion complète des incidents

- Gel probatoire

- Rapports automatisés

- Exports PDF et XLSX

- Corrélation multi-services

- Tableau de bord avancé

- Intégration SIEM

- Règles de conservation par pays

- Approbation des exports sensibles

## Phase 3

- Analyse comportementale

- Détection assistée par IA

- Corrélation prédictive des fraudes

- Détection de comptes liés

- Analyse géographique des attaques

- Recommandations automatiques de confinement

- Tableaux de bord réglementaires multi-pays

- Archivage probatoire renforcé

- Contrôle automatisé de l’intégrité
