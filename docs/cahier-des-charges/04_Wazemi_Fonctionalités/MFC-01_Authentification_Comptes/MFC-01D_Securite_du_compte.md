**Wayicar**

MFC-01D - Sécurité du compte

*Catalogue Fonctionnel Maître \| Module MFC-01 - Authentification & Comptes*

# 1. Identification

| **Élément**            | **Description**                                                                     |
|------------------------|-------------------------------------------------------------------------------------|
| Référence              | MFC-01D                                                                             |
| Domaine                | Authentification & Comptes                                                          |
| Intitulé               | Sécurité du compte                                                                  |
| Priorité               | Critique                                                                            |
| Phase                  | MVP, avec fonctions avancées en Phase 2                                             |
| Utilisateurs concernés | Tous les utilisateurs disposant d’un compte Wayicar                                  |
| Acteurs secondaires    | Administrateur, support client, système de notification, service d’authentification |
| Dépendances            | MFC-01A Création de compte, MFC-01B Authentification, MFC-01C Gestion du profil     |

# 2. Objectif

Protéger les comptes Wayicar contre les accès non autorisés, les tentatives de fraude, le vol d’identifiants et les modifications sensibles non consenties.

Le module doit permettre :

- la gestion sécurisée du mot de passe ;

- la vérification des opérations sensibles ;

- la détection des connexions inhabituelles ;

- la gestion des sessions et appareils connectés ;

- le verrouillage temporaire ou administratif d’un compte ;

- la récupération sécurisée de l’accès ;

- la conservation d’un historique des événements de sécurité.

# 3. Périmètre fonctionnel

## 3.1 Inclus dans le MVP

- Modification du mot de passe ;

- Réinitialisation du mot de passe oublié ;

- Vérification de l’ancien mot de passe avant modification ;

- Validation par code OTP des opérations sensibles ;

- Authentification à deux facteurs activable par l’utilisateur ;

- Limitation des tentatives de connexion ;

- Verrouillage temporaire après plusieurs échecs ;

- Notification en cas de changement de mot de passe ;

- Journalisation des événements de sécurité ;

- Suspension administrative d’un compte.

## 3.2 Prévu en Phase 2

- Gestion détaillée des appareils connectés ;

- Déconnexion de toutes les sessions ;

- Notification en cas de connexion depuis un nouvel appareil ;

- Géolocalisation approximative des connexions ;

- Détection automatisée des comportements inhabituels ;

- Codes de récupération ;

- Authentification biométrique sur application mobile ;

- Niveau de confiance associé à chaque appareil.

## 3.3 Prévu en Phase 3

- Analyse avancée des risques de connexion ;

- Détection de fraude assistée par intelligence artificielle ;

- Authentification adaptative selon le niveau de risque ;

- Blocage automatique des adresses IP suspectes ;

- Intégration avec des solutions spécialisées de cybersécurité et d’antifraude.

# 4. Acteurs

## 4.1 Utilisateur

L’utilisateur peut :

- modifier son mot de passe ;

- réinitialiser son mot de passe ;

- consulter ses sessions actives ;

- déconnecter un appareil ;

- déconnecter toutes les sessions ;

- activer ou désactiver les options de sécurité disponibles ;

- consulter les événements récents de sécurité ;

- signaler une activité suspecte.

## 4.2 Administrateur

L’administrateur autorisé peut :

- suspendre temporairement un compte ;

- verrouiller un compte suspect ;

- révoquer les sessions actives ;

- imposer une réinitialisation du mot de passe ;

- consulter les événements de sécurité ;

- documenter le motif d’une action ;

- réactiver un compte après vérification.

## 4.3 Support client

Le support peut :

- consulter un statut limité du compte ;

- assister l’utilisateur dans la procédure de récupération ;

- transmettre une demande de déverrouillage ;

- initier une procédure de vérification d’identité.

## 4.4 Système

Le système assure :

- la génération et la validation des OTP ;

- la gestion des sessions ;

- le verrouillage automatique ;

- la détection des nouveaux appareils ;

- la notification des événements sensibles ;

- la journalisation des accès et actions de sécurité.

## Restrictions du support client

Le support ne doit jamais pouvoir :

- consulter le mot de passe ;

- recevoir ou demander le mot de passe de l’utilisateur ;

- modifier directement les identifiants sans vérification ;

- accéder aux codes OTP de l’utilisateur.

# 5. Fonctionnalités

## MFC-01D-F01 - Modifier le mot de passe

L’utilisateur connecté peut modifier son mot de passe depuis les paramètres de sécurité. Le système demande le mot de passe actuel, le nouveau mot de passe et sa confirmation. Après validation, le mot de passe est remplacé, les autres sessions peuvent être révoquées, une notification est envoyée et l’événement est enregistré.

## MFC-01D-F02 - Réinitialiser un mot de passe oublié

Depuis l’écran de connexion, l’utilisateur sélectionne « Mot de passe oublié ». Le système demande l’adresse e-mail ou le numéro de téléphone, génère un code OTP ou un lien sécurisé, vérifie la preuve, autorise un nouveau mot de passe, révoque les anciennes sessions et notifie l’utilisateur. Le message affiché reste neutre afin de ne pas révéler l’existence d’un compte.

## MFC-01D-F03 - Vérification par OTP

Le système peut exiger un code à usage unique pour la réinitialisation du mot de passe, la modification du téléphone ou de l’e-mail, la suppression du compte, l’activation ou la désactivation de la double authentification, une connexion inhabituelle ou une opération financière sensible.

## MFC-01D-F04 - Limiter les tentatives de connexion

Le système comptabilise les tentatives échouées. Après plusieurs échecs successifs, un délai progressif, une vérification supplémentaire, un verrouillage temporaire ou une alerte peuvent être appliqués. Les seuils sont configurables.

## MFC-01D-F05 - Verrouiller temporairement un compte

Le compte peut être verrouillé en cas de tentatives répétées, d’activité suspecte, d’échecs OTP, de fraude, de demande de l’utilisateur ou de décision administrative. Les sessions actives peuvent être révoquées, tout en laissant accessibles les voies de récupération et de support.

## MFC-01D-F06 - Gérer les sessions actives

L’utilisateur consulte ses sessions avec le type d’appareil, le navigateur ou l’application, les dates de connexion et d’activité, la localisation approximative, l’adresse IP partiellement masquée et le statut. Il peut déconnecter une session, toutes les autres sessions ou signaler une session inconnue.

## MFC-01D-F07 - Déconnexion globale

L’action « Déconnecter tous les appareils » révoque tous les jetons de session, invalide les sessions web et mobiles, enregistre l’action et envoie une notification. Elle est automatique après certaines opérations critiques, notamment la récupération du compte.

## MFC-01D-F08 - Détection d’un nouvel appareil

Lorsqu’une connexion provient d’un appareil non reconnu, le système peut enregistrer son empreinte technique, demander un OTP, envoyer une notification et proposer de reconnaître l’appareil. La reconnaissance ne repose pas uniquement sur l’adresse IP.

## MFC-01D-F09 - Notifications de sécurité

Une notification est envoyée pour les changements de mot de passe, d’e-mail ou de téléphone, les nouvelles connexions, la double authentification, les verrouillages, les déconnexions globales, les suppressions de compte et les activités suspectes. Elle indique la nature, la date, l’heure, une localisation approximative et un moyen de signalement.

## MFC-01D-F10 - Historique de sécurité

L’utilisateur consulte un historique simplifié des connexions, tentatives significatives, changements d’identifiants, options de sécurité, révocations, verrouillages et déverrouillages. Les données techniques détaillées restent réservées aux administrateurs habilités.

## MFC-01D-F11 - Signaler une activité suspecte

Depuis une notification ou l’historique, l’utilisateur peut signaler une activité inconnue. Le système propose alors de changer le mot de passe, déconnecter tous les appareils, vérifier les coordonnées, contacter le support ou verrouiller temporairement le compte. Un ticket de sécurité peut être créé.

## MFC-01D-F12 - Suspension administrative

Un administrateur habilité peut suspendre un compte en cas de fraude, usurpation, compromission, violation grave des CGU, demande réglementaire ou litige à risque. Toute suspension doit comporter un motif, l’identité de l’administrateur, la date, la durée éventuelle, les justificatifs et le traitement des réservations ou transactions en cours.

# 6. Workflows

## 6.1 Modification du mot de passe

1.  L’utilisateur ouvre « Paramètres » puis « Sécurité du compte ».

2.  Il choisit « Modifier le mot de passe ».

3.  Le système demande le mot de passe actuel.

4.  L’utilisateur saisit et confirme le nouveau mot de passe.

5.  Le système contrôle la conformité et vérifie qu’il diffère des 5 précédents.

6.  Une vérification OTP peut être demandée.

7.  Le système enregistre le nouveau mot de passe.

8.  Le système propose de déconnecter les autres appareils (phase 2).

9.  Une notification est envoyée et l’événement est journalisé (mail).

## 6.2 Mot de passe oublié

10. L’utilisateur sélectionne « Mot de passe oublié ».

11. Il saisit son e-mail ou son numéro de téléphone.

12. Le système affiche un message neutre (info sur les next steps).

13. Si le compte existe, un OTP ou un lien sécurisé est généré.

14. L’utilisateur valide le code ou le lien.

15. Le système vérifie la demande.

16. L’utilisateur crée un nouveau mot de passe.

17. Le système révoque les sessions actives et envoie une notification.

## 6.3 Connexion depuis un nouvel appareil (phase 2)

18. L’utilisateur saisit ses identifiants.

19. Le système détecte un appareil non reconnu et calcule un niveau de risque.

20. Une vérification OTP peut être exigée.

21. L’utilisateur saisit le code reçu.

22. La connexion est validée et l’appareil enregistré.

23. Une notification est envoyée avec possibilité de signalement.

## 6.4 Signalement d’une connexion inconnue (phase 2)

24. L’utilisateur ouvre la notification et sélectionne « Ce n’était pas moi ».

25. Le système révoque ou propose de révoquer les sessions.

26. Le compte est temporairement verrouillé si nécessaire.

27. L’utilisateur réinitialise son mot de passe et vérifie ses coordonnées.

28. Un ticket de sécurité est créé.

29. Le support analyse l’incident et réactive le compte après validation, si nécessaire.

# 7. Règles métier

| **Réf.** | **Règle**                         | **Description**                                                                                                                                                                                  |
|----------|-----------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| RM-01    | Confidentialité des mots de passe | Les mots de passe ne sont jamais stockés en clair. Ils sont protégés au moyen d’un mécanisme de hachage robuste et adapté.                                                                       |
| RM-02    | Complexité du mot de passe        | Minimum 10 caractères ; rejet des mots de passe courants ou compromis ; différence avec l’e-mail, le téléphone et le nom ; confirmation obligatoire. Une phrase de passe est recommandée.        |
| RM-03    | Historique des mots de passe      | Le nouveau mot de passe doit différer du mot de passe actuel. En Phase 2, la réutilisation des derniers mots de passe peut être interdite.                                                       |
| RM-04    | Durée de validité d’un OTP        | L’OTP est à usage unique, expire après une durée configurable, est invalidé après utilisation ou génération d’un nouveau code. Durée recommandée : 5 à 10 minutes.                               |
| RM-05    | Tentatives OTP                    | Le nombre de tentatives est limité. Après plusieurs erreurs, le code est invalidé, une nouvelle demande est temporairement bloquée et l’événement est journalisé.                                |
| RM-06    | Protection contre les abus        | Des limitations sont appliquées par compte, IP, appareil, téléphone, e-mail et période de temps.                                                                                                 |
| RM-07    | Révocation des sessions           | Révocation automatique après réinitialisation du mot de passe, compromission présumée, suspension, changement critique d’identité, déconnexion globale ou décision administrative.               |
| RM-08    | Neutralité des messages           | Les messages de récupération ne permettent pas de déterminer si un e-mail ou un numéro est enregistré.                                                                                           |
| RM-09    | Traçabilité                       | Chaque action enregistre le compte, le type d’événement, la date, l’heure, l’IP, l’appareil, le canal, le résultat et, le cas échéant, l’auteur administrateur.                                  |
| RM-10    | Accès administrateur              | Aucun administrateur ne peut consulter les mots de passe ou OTP, générer un mot de passe permanent, désactiver une sécurité sans justification ou réactiver un compte sensible sans traçabilité. |
| RM-11    | Données masquées                  | Les données affichées sont partiellement masquées, par exemple téléphone +229 01 \*\* \*\* 45 67, e-mail c\*\*\*@exemple.com et IP partielle.                                                    |
| RM-12    | Notifications critiques           | Les changements d’e-mail, de téléphone ou de mot de passe sont notifiés sur l’ancien canal et, lorsque pertinent, sur le nouveau canal.                                                          |

# 8. Permissions

| **Action**                          | **Utilisateur** | **Support**           | **Admin**             |
|-------------------------------------|-----------------|-----------------------|-----------------------|
| Modifier son mot de passe           | Oui             | Non                   | Non                   |
| Réinitialiser son mot de passe      | Oui             | Assistance uniquement | Déclenchement encadré |
| Consulter ses sessions              | Oui             | Non                   | Oui                   |
| Révoquer ses sessions               | Oui             | Non                   | Oui                   |
| Consulter les événements simplifiés | Oui             | Limité                | Oui                   |
| Consulter les journaux techniques   | Non             | Non                   | Oui                   |
| Suspendre un compte                 | Non             | Demande uniquement    | Oui                   |
| Réactiver un compte                 | Non             | Non                   | Oui                   |
| Modifier les paramètres globaux     | Non             | Non                   | Oui                   |
| Consulter un mot de passe           | Non             | Non                   | Non                   |
| Consulter un OTP                    | Non             | Non                   | Non                   |

# 9. Données fonctionnelles

## 9.1 Compte

- Identifiant utilisateur

- Statut du compte

- Date du dernier changement de mot de passe

- Nombre de tentatives échouées

- Date et motif de verrouillage

- Niveau de sécurité

- Double authentification activée ou non

## 9.2 Session

- Identifiant de session

- Identifiant utilisateur

- Type d’appareil

- Navigateur ou application

- Adresse IP

- Dates de création, dernière activité et expiration

- Statut

- Appareil reconnu ou non

## 9.3 Événement de sécurité

- Identifiant de l’événement

- Identifiant utilisateur

- Catégorie

- Date et heure

- Adresse IP

- Appareil

- Résultat

- Niveau de risque

- Action corrective

- Auteur de l’action

## 9.4 OTP

- Identifiant technique

- Utilisateur concerné

- Finalité du code

- Canal d’envoi

- Dates de génération et d’expiration

- Nombre de tentatives

- Statut : utilisé, expiré ou invalidé

**Le code OTP lui-même ne doit jamais apparaître dans les journaux fonctionnels.**

# 10. Statuts du compte liés à la sécurité

| **Statut**                | **Description**                                             |
|---------------------------|-------------------------------------------------------------|
| Actif                     | Le compte fonctionne normalement                            |
| Vérification requise      | Une vérification complémentaire est nécessaire              |
| Verrouillé temporairement | Connexion suspendue pour une durée déterminée               |
| Suspendu                  | Compte bloqué par une décision administrative               |
| Compromis présumé         | Activité suspecte détectée ou signalée                      |
| En récupération           | Procédure de récupération en cours                          |
| Désactivé                 | Compte désactivé à la demande de l’utilisateur ou de Wayicar |
| Supprimé                  | Compte supprimé selon la procédure applicable               |

# 11. Messages fonctionnels

| **Contexte**              | **Message**                                                                                                                                                   |
|---------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Mot de passe modifié      | Votre mot de passe a été modifié avec succès.                                                                                                                 |
| Mot de passe non conforme | Le mot de passe ne respecte pas les critères de sécurité requis.                                                                                              |
| Réinitialisation demandée | Si un compte correspondant existe, des instructions de réinitialisation ont été envoyées.                                                                     |
| Code expiré               | Ce code a expiré. Veuillez demander un nouveau code.                                                                                                          |
| Compte verrouillé         | Votre compte a été temporairement verrouillé après plusieurs tentatives infructueuses. Veuillez réessayer plus tard ou utiliser la procédure de récupération. |
| Nouvel appareil           | Une connexion à votre compte Wayicar a été détectée depuis un nouvel appareil.                                                                                 |
| Activité inconnue         | Votre compte a été sécurisé. Veuillez modifier votre mot de passe et vérifier vos coordonnées.                                                                |

# 12. Cas d’erreur et exceptions

| **Code** | **Situation**                       | **Comportement attendu**                                          |
|----------|-------------------------------------|-------------------------------------------------------------------|
| SEC-001  | Ancien mot de passe incorrect       | Refuser la modification sans révéler d’information supplémentaire |
| SEC-002  | Nouveau mot de passe non conforme   | Afficher les critères non respectés                               |
| SEC-003  | OTP incorrect                       | Incrémenter le compteur de tentatives                             |
| SEC-004  | OTP expiré                          | Demander la génération d’un nouveau code                          |
| SEC-005  | Trop de demandes OTP                | Appliquer un délai temporaire                                     |
| SEC-006  | Compte verrouillé                   | Bloquer la connexion et proposer la récupération                  |
| SEC-007  | Session expirée                     | Demander une nouvelle authentification                            |
| SEC-008  | Lien déjà utilisé                   | Refuser et proposer une nouvelle procédure                        |
| SEC-009  | Appareil suspect                    | Exiger une vérification renforcée                                 |
| SEC-010  | Compte suspendu                     | Orienter l’utilisateur vers le support                            |
| SEC-011  | Service SMS indisponible            | Proposer un canal alternatif lorsque disponible                   |
| SEC-012  | Action administrateur non autorisée | Refuser l’action et journaliser la tentative                      |

# 13. Notifications

| **Événement**                      | **E-mail** | **SMS**      | **Push** | **Obligatoire** |
|------------------------------------|------------|--------------|----------|-----------------|
| Mot de passe modifié               | Oui        | Optionnel    | Oui      | Oui             |
| Mot de passe réinitialisé          | Oui        | Optionnel    | Oui      | Oui             |
| Nouvel appareil                    | Oui        | Optionnel    | Oui      | Oui             |
| Connexion inhabituelle             | Oui        | Selon risque | Oui      | Oui             |
| Compte verrouillé                  | Oui        | Oui          | Oui      | Oui             |
| Coordonnées modifiées              | Oui        | Oui          | Oui      | Oui             |
| Sessions révoquées                 | Oui        | Non          | Oui      | Recommandé      |
| Double authentification désactivée | Oui        | Oui          | Oui      | Oui             |
| Compte suspendu                    | Oui        | Oui          | Oui      | Oui             |

# 14. Exigences non fonctionnelles

## 14.1 Sécurité

- Communications chiffrées ;

- Mots de passe et OTP absents des journaux ;

- Jetons de session protégés et révocables ;

- Expiration des sessions après inactivité ;

- Réauthentification récente pour les actions sensibles ;

- Authentification renforcée pour l’administration.

## 14.2 Performance

- Validation d’un mot de passe en moins de 3 secondes, hors service externe ;

- Génération immédiate d’un OTP ;

- Révocation des sessions sans délai notable ;

- Journalisation en temps quasi réel.

## 14.3 Disponibilité

- La récupération de compte reste disponible même lorsqu’une partie des services métier Wayicar est indisponible.

## 14.4 Protection des données

- Conservation des seules données nécessaires ;

- Durées de conservation définies ;

- Accès aux journaux limité ;

- Localisation affichée de manière approximative.

# 15. Critères d’acceptation

| **Réf.** | **Critère**                   | **Résultat attendu**                                                                                                                                                                                 |
|----------|-------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| CA-01    | Modification réussie          | Étant donné qu’un utilisateur est connecté, lorsqu’il saisit son ancien mot de passe correct et un nouveau mot de passe conforme, alors le mot de passe est modifié et une notification est envoyée. |
| CA-02    | Ancien mot de passe incorrect | La modification est refusée et la tentative est journalisée.                                                                                                                                         |
| CA-03    | Réinitialisation              | Avec un OTP correct et non expiré, l’utilisateur peut créer un nouveau mot de passe.                                                                                                                 |
| CA-04    | OTP expiré                    | Le code est refusé et un nouveau code peut être demandé.                                                                                                                                             |
| CA-05    | Verrouillage automatique      | Lorsque le seuil d’échecs est atteint, le compte ou la tentative est temporairement bloqué.                                                                                                          |
| CA-06    | Nouvel appareil               | Une notification de sécurité est envoyée après validation de la connexion.                                                                                                                           |
| CA-07    | Déconnexion globale           | Toutes les sessions concernées sont immédiatement révoquées après confirmation.                                                                                                                      |
| CA-08    | Suspension administrative     | Le compte devient inaccessible après saisie d’un motif valide et l’action est journalisée.                                                                                                           |
| CA-09    | Message neutre                | Une adresse inconnue reçoit le même message fonctionnel qu’une adresse connue.                                                                                                                       |
| CA-10    | Traçabilité                   | Toute action sensible génère un événement de sécurité complet.                                                                                                                                       |

# 16. Indicateurs de suivi

- Nombre de tentatives de connexion échouées ;

- Nombre de comptes verrouillés ;

- Nombre de réinitialisations de mot de passe ;

- Taux de réussite et d’expiration des OTP ;

- Nombre de connexions depuis de nouveaux appareils ;

- Nombre d’activités suspectes signalées ;

- Délai moyen de récupération d’un compte ;

- Nombre de suspensions administratives ;

- Nombre de sessions révoquées ;

- Nombre d’incidents de compromission confirmés.

# 17. Priorisation

| **Phase** | **Fonctionnalités prioritaires**                                                                                                                                                             |
|-----------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| MVP       | Modification et récupération du mot de passe ; OTP ; limitation des tentatives ; verrouillage temporaire ; notifications ; déconnexion globale ; journalisation ; suspension administrative. |
| Phase 2   | Double authentification ; gestion détaillée des appareils ; historique utilisateur ; appareils de confiance ; codes de récupération ; signalement automatisé.                                |
| Phase 3   | Authentification adaptative ; scoring de risque ; détection avancée de fraude ; règles dynamiques ; intégrations cybersécurité.                                                              |
