# MFC-12K – Messagerie

## 1. Identification

| Élément          | Description                                                                                                                |
|------------------|----------------------------------------------------------------------------------------------------------------------------|
| Code fonctionnel | MFC-12K                                                                                                                    |
| Module parent    | MFC-12 – Tableau de bord Propriétaire                                                                                      |
| Objectif         | Permettre au propriétaire de communiquer avec les locataires et les administrateurs depuis un centre de messagerie unifié. |
| Priorité         | Élevée                                                                                                                     |
| Phase            | MVP                                                                                                                        |

## 2. Objectif

Centraliser les échanges liés aux réservations afin de faciliter la communication, améliorer la réactivité et conserver un historique complet des conversations.

## 3. Fonctionnalités principales

### Conversations

- Liste des conversations

- Recherche

- Archivage

- Épinglage

- Historique complet

### Messagerie

- Envoi et réception de messages

- Réponses rapides

- Accusés de lecture

- Pièces jointes

- Messages système

### Réservations

- Conversation liée à une réservation

- Lien direct vers le dossier de réservation

- Historique des événements

### Notifications

- Nouveaux messages

- Messages non lus

- Alertes prioritaires

- Notifications push et e-mail

### Gestion

- Signalement d'un message

- Blocage d'un utilisateur selon les règles

- Export des conversations

- Filtres par statut et période

## 4. Workflow principal

- Le propriétaire ouvre le centre de messagerie.

- Sélectionne une conversation ou démarre un échange lié à une réservation.

- Rédige et envoie un message ou une pièce jointe.

- Le destinataire reçoit une notification.

- Les échanges sont historisés et accessibles jusqu'à la clôture de la réservation.

## 5. Règles métier

- Chaque conversation est rattachée à une réservation lorsque cela est applicable.

- Les messages sont horodatés et historisés.

- Les pièces jointes sont soumises aux contrôles de sécurité.

- Les messages signalés suivent le processus de modération.

- Les utilisateurs ne peuvent pas supprimer définitivement les messages servant de preuve dans un litige.

## 6. Permissions

| Action                                | Propriétaire | Administrateur |
|---------------------------------------|--------------|----------------|
| Consulter les conversations           | Oui          | Oui            |
| Envoyer un message                    | Oui          | Oui            |
| Joindre un fichier                    | Oui          | Oui            |
| Signaler un message                   | Oui          | Oui            |
| Accéder aux conversations d'un litige | Ses dossiers | Oui            |

## 7. Critères d'acceptation

- Les conversations sont consultables en temps réel.

- Les messages sont liés aux réservations concernées.

- Les notifications sont envoyées lors de nouveaux messages.

- Les pièces jointes sont accessibles et sécurisées.

- Les échanges sont conservés dans l'historique.

## 8. MVP / Évolutions

### MVP

- Messagerie instantanée

- Pièces jointes

- Notifications

- Historique

### Phase 2

- Réponses automatiques

- Traduction des messages

- Recherche avancée

### Phase 3

- Assistant IA

- Résumé automatique des conversations

- Analyse de sentiment et priorisation
