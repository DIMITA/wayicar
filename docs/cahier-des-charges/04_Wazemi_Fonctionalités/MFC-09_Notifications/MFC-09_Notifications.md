# MFC-09 – Notifications

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-09                                           |
| Domaine     | Notifications & Communications                   |
| Priorité    | Critique                                         |
| Phase       | MVP puis enrichissements                         |
| Acteurs     | Locataire, Propriétaire, Administrateur, Support |
| Dépendances | MFC-01 à MFC-08                                  |

## 2. Objectif

Informer les utilisateurs en temps réel des événements importants de la plateforme via différents canaux, avec des préférences personnalisables et une traçabilité complète.

## 3. Périmètre fonctionnel

- Notifications push.

- Notifications par e-mail.

- Notifications SMS.

- Notifications WhatsApp (Phase 2).

- Centre de notifications dans l'application.

- Préférences utilisateur.

- Historique des notifications.

- Gestion des modèles et campagnes.

## 4. Sous-modules

| Référence | Description                           |
|-----------|---------------------------------------|
| MFC-09A   | Notifications système                 |
| MFC-09B   | Préférences utilisateur               |
| MFC-09C   | Canaux de diffusion                   |
| MFC-09D   | Centre de notifications               |
| MFC-09E   | Campagnes et messages administratifs  |
| MFC-09F   | Historique et suivi des notifications |

## 5. Workflow principal

1.  Un événement métier est déclenché.

2.  Le moteur de notification identifie les destinataires.

3.  Le canal approprié est sélectionné selon les préférences.

4.  Le message est généré à partir d'un modèle.

5.  La notification est envoyée.

6.  Le statut est enregistré dans l'historique.

## 6. Règles métier

- Les préférences de l'utilisateur sont respectées sauf notification obligatoire.

- Les notifications critiques peuvent utiliser plusieurs canaux.

- Chaque envoi possède un identifiant unique.

- Les échecs d'envoi sont historisés et peuvent être relancés.

- Les modèles sont versionnés.

## 7. Permissions

| Action                      | Utilisateur | Support | Administrateur |
|-----------------------------|-------------|---------|----------------|
| Consulter les notifications | Oui         | Oui     | Oui            |
| Modifier ses préférences    | Oui         | Oui     | Oui            |
| Renvoyer une notification   | Non         | Oui     | Oui            |
| Créer des campagnes         | Non         | Non     | Oui            |

## 8. Exigences non fonctionnelles

- Envoi asynchrone et haute disponibilité.

- Temps d'envoi faible pour les notifications critiques.

- Journal d'audit des envois.

- Architecture compatible avec plusieurs fournisseurs (email, SMS, push, WhatsApp).

## 9. Critères d'acceptation

- Les notifications sont envoyées au bon destinataire.

- Le canal respecte les préférences configurées.

- Les statuts d'envoi sont consultables.

- Les notifications sont historisées.

## 10. KPI

- Taux de délivrabilité.

- Taux d'ouverture.

- Temps moyen d'envoi.

- Taux d'échec.

- Nombre de notifications par canal.
