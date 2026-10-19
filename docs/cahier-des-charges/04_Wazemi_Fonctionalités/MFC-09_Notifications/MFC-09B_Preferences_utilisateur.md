# MFC-09B – Préférences utilisateur

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                  |
|-------------|----------------------------------------------|
| Référence   | MFC-09B                                      |
| Domaine     | Notifications                                |
| Priorité    | Élevée                                       |
| Acteurs     | Utilisateur, Administrateur, Support         |
| Dépendances | MFC-09A Notifications système, MFC-01 Profil |

## 2. Objectif

Permettre à chaque utilisateur de personnaliser la réception des notifications selon ses préférences, tout en garantissant la réception des communications obligatoires liées à la sécurité, aux contrats et aux transactions.

## 3. Périmètre fonctionnel

- Activation ou désactivation des catégories de notifications.

- Choix des canaux (Push, E-mail, SMS, WhatsApp Phase 2).

- Gestion de la langue des notifications.

- Définition des heures de silence.

- Préférences marketing.

- Réinitialisation aux paramètres par défaut.

## 4. Catégories

- Réservations.

- Paiements et Wallet.

- KYC et conformité.

- Contrats.

- États des lieux.

- Litiges.

- Messagerie.

- Marketing et promotions.

## 5. Workflow principal

1.  Ouverture des préférences.

2.  Modification des paramètres.

3.  Validation.

4.  Enregistrement.

5.  Application immédiate aux nouvelles notifications.

## 6. Règles métier

- Les notifications obligatoires ne peuvent pas être désactivées.

- Les préférences sont propres à chaque utilisateur.

- Les changements prennent effet immédiatement.

- Les modifications sont historisées.

- Les heures de silence ne s'appliquent pas aux notifications critiques.

## 7. Statuts

| Statut     | Description                   |
|------------|-------------------------------|
| Actif      | Préférence appliquée          |
| Désactivé  | Canal ou catégorie désactivé  |
| Par défaut | Configuration initiale        |
| En attente | Modification non synchronisée |

## 8. Cas d'erreur

- Canal indisponible.

- Préférences incompatibles.

- Échec d'enregistrement.

- Synchronisation incomplète.

## 9. Permissions

| Action                                 | Utilisateur | Support | Administrateur |
|----------------------------------------|-------------|---------|----------------|
| Modifier ses préférences               | Oui         | Oui     | Oui            |
| Réinitialiser                          | Oui         | Oui     | Oui            |
| Modifier celles d'un autre utilisateur | Non         | Non     | Oui            |
| Consulter l'historique                 | Oui         | Oui     | Oui            |

## 10. Notifications

- Préférences mises à jour.

- Réinitialisation effectuée.

- Canal indisponible.

## 11. Exigences non fonctionnelles

- Synchronisation en temps réel.

- Protection des données personnelles.

- Compatibilité Web et Mobile.

- Temps de sauvegarde inférieur à 2 secondes.

## 12. Critères d'acceptation

- Les préférences sont appliquées aux nouvelles notifications.

- Les notifications obligatoires restent actives.

- L'historique des modifications est conservé.

- Les paramètres sont synchronisés entre les appareils.

## 13. KPI

- Taux de personnalisation.

- Canal préféré par les utilisateurs.

- Temps moyen de mise à jour.

- Taux d'erreur de synchronisation.

- Nombre de réinitialisations.
