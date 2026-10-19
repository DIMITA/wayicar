# MFC-09C – Canaux de diffusion (Push, E-mail, SMS, WhatsApp)

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                          |
|-------------|--------------------------------------|
| Référence   | MFC-09C                              |
| Domaine     | Notifications                        |
| Priorité    | Critique                             |
| Acteurs     | Utilisateur, Support, Administrateur |
| Dépendances | MFC-09A, MFC-09B                     |

## 2. Objectif

Gérer l'envoi fiable des notifications via les différents canaux de communication, avec des mécanismes de sélection, de reprise, de suivi et de délivrabilité.

## 3. Périmètre fonctionnel

- Notifications Push (Android/iOS/Web).

- Notifications E-mail.

- Notifications SMS.

- Notifications WhatsApp Business (Phase 2).

- Sélection automatique du canal.

- Fallback multi-canaux.

- Suivi des statuts d'envoi.

- Gestion des fournisseurs.

## 4. Canaux pris en charge

| Canal             | Usage                          | Phase   |
|-------------------|--------------------------------|---------|
| Push              | Notifications temps réel       | MVP     |
| E-mail            | Contrats, reçus, confirmations | MVP     |
| SMS               | OTP, alertes critiques         | MVP     |
| WhatsApp Business | Messages transactionnels       | Phase 2 |

## 5. Workflow principal

1.  Réception d'un événement métier.

2.  Sélection des destinataires.

3.  Choix du canal selon les préférences et la criticité.

4.  Génération du message.

5.  Envoi via le fournisseur configuré.

6.  Contrôle de délivrabilité.

7.  Relance ou bascule vers un autre canal si nécessaire.

8.  Journalisation.

## 6. Règles métier

- Les notifications critiques peuvent utiliser plusieurs canaux.

- Les préférences utilisateur sont respectées sauf obligation légale ou de sécurité.

- Les échecs déclenchent un mécanisme de retry configurable.

- Les fournisseurs sont interchangeables.

- Chaque envoi possède un identifiant unique et un statut.

## 7. Statuts

| Statut     | Description             |
|------------|-------------------------|
| En attente | File d'envoi            |
| Envoyé     | Transmis au fournisseur |
| Distribué  | Remis au destinataire   |
| Lu         | Confirmation disponible |
| Échec      | Non distribué           |
| Expiré     | Notification périmée    |

## 8. Cas d'erreur

- Fournisseur indisponible.

- Adresse e-mail invalide.

- Numéro de téléphone invalide.

- Token Push expiré.

- Quota fournisseur dépassé.

## 9. Permissions

| Action                         | Utilisateur | Support | Administrateur |
|--------------------------------|-------------|---------|----------------|
| Consulter le statut            | Oui         | Oui     | Oui            |
| Relancer un envoi              | Non         | Oui     | Oui            |
| Configurer un fournisseur      | Non         | Non     | Oui            |
| Modifier les règles de routage | Non         | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Architecture asynchrone.

- Haute disponibilité.

- Temps d'envoi des alertes critiques inférieur à 5 secondes.

- Chiffrement des communications.

- Scalabilité horizontale.

## 11. Critères d'acceptation

- Le canal approprié est sélectionné automatiquement.

- Les statuts sont historisés.

- Les relances fonctionnent en cas d'échec.

- Les fournisseurs peuvent être remplacés sans impact sur les modules métiers.

## 12. KPI

- Taux de délivrabilité par canal.

- Taux d'ouverture.

- Temps moyen d'envoi.

- Taux d'échec par fournisseur.

- Temps moyen de bascule (fallback).
