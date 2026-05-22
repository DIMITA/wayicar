# Sprint 8 — Dashboard Flotte PME
**Dates** : 20 – 26 juillet 2026
**Équipe** : carPool
**Vélocité** : 20 points
**Milestone** : Phase 2 — Expansion Offre
**Objectif** : Ouvrir la plateforme aux PME avec flotte. Un gestionnaire de flotte peut piloter plusieurs véhicules depuis un tableau de bord consolidé, configurer des tarifs dégressifs, et exporter sa comptabilité.

**Prérequis** : Sprint 7 terminé

---

## User Stories

### CP-29 · US-20 — Dashboard flotte PME (multi-véhicules)
**Priorité** : High | **Estimate** : 13 pts

**En tant que** PME avec une flotte de véhicules,
**je veux** gérer l'ensemble de ma flotte depuis un tableau de bord consolidé,
**afin de** maximiser le taux d'occupation et les revenus de tous mes véhicules.

**Critères d'acceptation :**
- Vue consolidée de tous les véhicules : statut (disponible, réservé, en maintenance), taux d'occupation, revenus
- Ajout et gestion de plusieurs véhicules depuis un seul compte
- Affectation de véhicules à des conducteurs internes (avec leur propre KYC)
- Tarifs dégressifs configurables : remise automatique pour locations > 7 jours, > 14 jours
- Facturation automatique avec numéro de facture séquentiel (format PDF)
- Export comptable mensuel (CSV)
- Statistiques comparatives entre véhicules (quel véhicule performe le mieux)
- Accès multi-utilisateurs : un propriétaire peut inviter un gestionnaire (rôle limité)

**Dépendances** : CP-9 (listing véhicule), CP-27 (dashboard host individuel)

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-29 | US-20 · Dashboard flotte PME | 13 |
| — | Tâches techniques : rôle "gestionnaire", invitations, gestion des droits | 5 |
| | | |
| | **Total sprint** | **18 pts** |

---

## Definition of Done
- [ ] Un compte PME peut gérer 5+ véhicules sans dégradation de performance
- [ ] Invitation gestionnaire fonctionne — droits limités (pas d'accès aux finances)
- [ ] Tarifs dégressifs appliqués automatiquement lors de la réservation côté locataire
- [ ] Génération PDF facture correcte (numérotation séquentielle, montants exacts)
- [ ] Export CSV mensuel inclut tous les champs : véhicule, dates, locataire, montant brut, commission, net
- [ ] Statistiques comparatives entre véhicules chargées en < 2s
