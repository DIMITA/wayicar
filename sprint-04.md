# Sprint 4 — Réservation & Paiement Mobile Money
**Dates** : 22 – 28 juin 2026
**Équipe** : carPool
**Vélocité** : 20 points
**Milestone** : Phase 1 — MVP Validation
**Objectif** : Un locataire peut faire une demande de réservation, payer via Mobile Money, et recevoir une confirmation. C'est le sprint qui débloque les premières vraies transactions.

**Prérequis** : Sprint 3 terminé — fiche véhicule et messagerie opérationnelles

---

## User Stories

### CP-16 · US-11 — Tunnel de réservation (demande + confirmation)
**Priorité** : Urgent | **Estimate** : 8 pts

**En tant que** locataire vérifié,
**je veux** effectuer une demande de réservation,
**afin de** réserver le véhicule choisi pour les dates souhaitées.

**Critères d'acceptation :**
- Écran récapitulatif : véhicule, dates, durée, prix total détaillé (tarif + caution + frais livraison)
- Choix du mode de remise : récupération sur place ou livraison (adresse + surcoût affiché)
- Choix option chauffeur si disponible (tarif ajouté au total)
- Motif de location optionnel (voyage, déménagement, événement, usage quotidien)
- Bouton de confirmation → déclenchement du paiement
- La caution est bloquée en escrow, le tarif est pré-autorisé (pas encore débité)
- Le propriétaire reçoit notification push + WhatsApp avec délai de réponse affiché (4h)
- Statut de réservation visible en temps réel : "En attente", "Confirmée", "Refusée"
- Si pas de réponse dans le délai → annulation automatique, aucun débit
- KYC locataire validé obligatoire pour accéder au tunnel

**Dépendances** : CP-14 (fiche véhicule), CP-6 (KYC locataire)

---

### CP-17 · US-12 — Paiement via Mobile Money (Wave / Orange / MTN)
**Priorité** : Urgent | **Estimate** : 8 pts

**En tant que** locataire,
**je veux** payer ma réservation via Mobile Money,
**afin de** confirmer ma location sans avoir besoin d'une carte bancaire.

**Critères d'acceptation :**
- Sélection du moyen de paiement : Wave, Orange Money, MTN MoMo (selon disponibilité pays)
- Numéro Mobile Money pré-rempli depuis le profil (modifiable)
- Confirmation du montant total avant validation
- Intégration CinetPay ou Notchpay pour l'agrégation Mobile Money
- La caution est bloquée séparément du tarif (deux lignes distinctes affichées)
- Confirmation de paiement : notification push + WhatsApp + récapitulatif in-app
- Gestion des erreurs : solde insuffisant, timeout, erreur réseau → message clair + retry
- Remboursement automatique si propriétaire refuse ou délai dépassé
- Historique des transactions accessible dans le profil

**Dépendances** : CP-16 (tunnel de réservation)

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-16 | US-11 · Tunnel de réservation | 8 |
| CP-17 | US-12 · Paiement Mobile Money | 8 |
| | | |
| | **Total sprint** | **16 pts** |

> **Note** : Sprint volontairement sous-chargé. Le paiement et le tunnel de réservation sont les features les plus critiques et les plus à risque. Mieux vaut finir proprement ces deux blocs que d'empiler une troisième US et livrer du code bâclé sur la partie financière.

---

## Definition of Done
- [ ] Tunnel de réservation complet : de la fiche véhicule à la confirmation propriétaire
- [ ] Statut de réservation synchronisé en temps réel (polling ou WebSocket)
- [ ] Annulation automatique si propriétaire ne répond pas dans les 4h — vérifiée par test
- [ ] Intégration CinetPay / Notchpay testée en sandbox Wave + Orange Money
- [ ] Caution bloquée et tarif pré-autorisé séparément — vérifiable en base
- [ ] Remboursement automatique testé sur le scénario "propriétaire refuse"
- [ ] Aucun débit possible si la réservation n'est pas confirmée
- [ ] Tests de charge basiques : pas de double réservation sur le même créneau sous concurrence
