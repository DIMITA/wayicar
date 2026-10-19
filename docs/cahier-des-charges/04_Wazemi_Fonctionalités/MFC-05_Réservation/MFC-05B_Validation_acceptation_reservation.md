# MFC-05B – Validation et acceptation de la réservation

Projet : Wayicar  
Catalogue Fonctionnel Maître

## 1. Identification

| Élément     | Description                                       |
|-------------|---------------------------------------------------|
| Référence   | MFC-05B                                           |
| Domaine     | Réservations                                      |
| Priorité    | Critique                                          |
| Acteurs     | Propriétaire, Locataire, Administrateur           |
| Dépendances | MFC-05A, MFC-07 Paiements, MFC-03D Disponibilités |

## 2. Objectif

Permettre la validation automatique ou manuelle d'une demande de réservation, tout en garantissant le respect des règles métier, des délais de réponse et de la disponibilité du véhicule.

## 3. Périmètre fonctionnel

- Validation automatique (Réservation instantanée).

- Validation manuelle par le propriétaire.

- Acceptation ou refus de la demande.

- Expiration automatique des demandes.

- Pré-autorisation et confirmation du paiement.

- Notifications en temps réel.

## 4. Conditions de validation

- KYC valide du locataire.

- Permis de conduire conforme.

- Véhicule toujours disponible.

- Paiement ou pré-autorisation valide.

- Respect des règles du propriétaire (âge, ancienneté du permis, etc.).

## 5. Workflow principal

1.  Le locataire soumet une demande.

2.  Le système effectue les contrôles automatiques.

3.  Le propriétaire est notifié si une validation manuelle est requise.

4.  Le propriétaire accepte ou refuse dans le délai imparti.

5.  Le paiement est confirmé.

6.  La réservation passe au statut Confirmée et le calendrier est verrouillé.

## 6. Règles métier

- La réservation instantanée contourne l'étape d'acceptation manuelle.

- Le délai de réponse du propriétaire est configurable.

- Une demande sans réponse expire automatiquement.

- Le refus libère immédiatement le créneau concerné.

- La confirmation est irréversible sauf modification ou annulation selon les règles applicables.

## 7. Statuts

| Statut     | Description                             |
|------------|-----------------------------------------|
| En attente | Validation en cours                     |
| Acceptée   | Validation du propriétaire              |
| Refusée    | Demande rejetée                         |
| Expirée    | Aucune réponse dans le délai            |
| Confirmée  | Paiement confirmé et réservation active |

## 8. Cas d'erreur

- Paiement refusé.

- Véhicule devenu indisponible.

- Délai d'acceptation dépassé.

- KYC invalide ou expiré.

- Erreur de synchronisation du calendrier.

## 9. Permissions

| Action               | Locataire | Propriétaire | Administrateur |
|----------------------|-----------|--------------|----------------|
| Consulter la demande | Oui       | Oui          | Oui            |
| Accepter             | Non       | Oui          | Oui            |
| Refuser              | Non       | Oui          | Oui            |
| Forcer une décision  | Non       | Non          | Oui            |

## 10. Notifications

- Nouvelle demande reçue.

- Réservation acceptée.

- Réservation refusée.

- Demande expirée.

- Paiement confirmé.

## 11. Exigences non fonctionnelles

- Décision enregistrée avec journal d'audit.

- Synchronisation immédiate avec le calendrier.

- Protection contre les doubles validations.

- Disponibilité élevée du service.

## 12. Critères d'acceptation

- La réservation passe au bon statut après décision.

- Les demandes expirent automatiquement selon la configuration.

- Chaque décision génère une notification.

- Le calendrier est mis à jour sans conflit.

## 13. KPI

- Taux d'acceptation.

- Délai moyen de réponse des propriétaires.

- Taux d'expiration des demandes.

- Taux de réservation instantanée.

- Taux de conversion demande → réservation confirmée.
