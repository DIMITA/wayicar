# MFC-09A – Notifications système

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                      |
|-------------|--------------------------------------------------|
| Référence   | MFC-09A                                          |
| Domaine     | Notifications                                    |
| Priorité    | Critique                                         |
| Acteurs     | Locataire, Propriétaire, Administrateur, Support |
| Dépendances | Tous les modules métiers                         |

## 2. Objectif

Déclencher, générer et distribuer automatiquement les notifications liées aux événements métiers de la plateforme afin d'assurer une information rapide, cohérente et traçable.

## 3. Périmètre fonctionnel

- Détection des événements métiers.

- Génération automatique des notifications.

- Gestion des priorités.

- Sélection des destinataires.

- Choix des canaux selon les préférences.

- Relance en cas d'échec.

- Journalisation complète.

## 4. Événements déclencheurs

- Création ou annulation de réservation.

- Acceptation ou refus d'une demande.

- Paiement, remboursement ou versement.

- État des lieux à réaliser.

- Contrat prêt à signer.

- Litige ouvert ou résolu.

- KYC validé ou rejeté.

- Document arrivant à expiration.

- Message reçu dans la messagerie.

## 5. Workflow principal

1.  Un événement métier est émis.

2.  Le moteur de notification identifie les destinataires.

3.  Le modèle correspondant est sélectionné.

4.  Le niveau de priorité est appliqué.

5.  La notification est envoyée sur un ou plusieurs canaux.

6.  Le statut est enregistré et une relance est programmée si nécessaire.

## 6. Règles métier

- Chaque événement possède un modèle de notification associé.

- Les notifications obligatoires ne peuvent pas être désactivées.

- Les notifications critiques peuvent être envoyées sur plusieurs canaux.

- Les doublons sont évités grâce à un identifiant unique.

- Tous les envois sont historisés.

## 7. Priorités

| Priorité | Usage                                  |
|----------|----------------------------------------|
| Critique | Paiement, sécurité, litige             |
| Élevée   | Réservation, contrat, check-in/out     |
| Normale  | Messages et informations               |
| Faible   | Marketing et informations non urgentes |

## 8. Cas d'erreur

- Destinataire introuvable.

- Canal indisponible.

- Échec d'envoi.

- Modèle manquant.

- Événement dupliqué.

## 9. Permissions

| Action                      | Utilisateur | Support | Administrateur |
|-----------------------------|-------------|---------|----------------|
| Consulter les notifications | Oui         | Oui     | Oui            |
| Relancer un envoi           | Non         | Oui     | Oui            |
| Créer un modèle             | Non         | Non     | Oui            |
| Modifier les règles         | Non         | Non     | Oui            |

## 10. Exigences non fonctionnelles

- Traitement asynchrone.

- Haute disponibilité.

- Traçabilité complète.

- Temps d'émission inférieur à 5 secondes pour les événements critiques.

## 11. Critères d'acceptation

- Chaque événement déclenche la notification attendue.

- Les destinataires sont correctement identifiés.

- Les échecs sont journalisés et relançables.

- Les priorités sont respectées.

## 12. KPI

- Nombre de notifications générées.

- Taux de délivrabilité.

- Temps moyen d'envoi.

- Taux d'échec.

- Taux de relance réussie.
