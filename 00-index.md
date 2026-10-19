# WayiCar — Plan de Sprints
> Récapitulatif · 9 sprints · 9 semaines · Phase 1 → Phase 3

---

## Vue d'ensemble

| Sprint | Dates | Objectif | Points | Milestone |
|---|---|---|---|---|
| **Sprint 00** | **25–31 mai** | **Landing pre-launch + waitlist** | **13 pts** | **Phase 0** |
| Sprint 1 | 01–07 juin | Auth & KYC | 20 pts | Phase 1 |
| Sprint 2 | 08–14 juin | Listing Véhicule | 18 pts | Phase 1 |
| Sprint 3 | 15–21 juin | Recherche & Découverte | 18 pts | Phase 1 |
| Sprint 4 | 22–28 juin | Réservation & Paiement FedaPay | 16 pts | Phase 1 |
| Sprint 5 | 29 juin–05 juil | Check-in / Check-out & Dashboard Host | 21 pts | Phase 1 |
| Sprint 6 | 06–12 juil | Reviews, Litiges & Clôture MVP | 16 pts | Phase 1 |
| Sprint 7 | 13–19 juil | KYC Automatisé & GPS Tracking | 16 pts | Phase 2 |
| Sprint 8 | 20–26 juil | Dashboard Flotte PME + Bot IA + Tarification | 21 pts | Phase 2 |
| Sprint 9 | 27 juil–02 août | Tourisme & Internationalisation | 21 pts | Phase 3 |

**Total** : 180 points · 10 semaines

---

## Répartition des User Stories par sprint

| US | Titre | Sprint | Points |
|---|---|---|---|
| CP-WEB-01 | Landing page pre-launch | Sprint 00 | 8 |
| CP-WEB-02 | Waitlist + confirmation WhatsApp | Sprint 00 | 3 |
| CP-WEB-03 | Analytics Plausible | Sprint 00 | 2 |
| US-01 | Inscription OTP SMS | Sprint 1 | 3 |
| US-02 | Connexion OTP | Sprint 1 | 2 |
| US-03 | Profil utilisateur | Sprint 1 | 2 |
| US-04 | KYC permis locataire | Sprint 1 | 5 |
| US-05 | KYC CNI propriétaire | Sprint 1 | 3 |
| US-17 | Notifications multi-canal | Sprint 1 | 5 |
| US-06 | Création annonce véhicule | Sprint 2 | 8 |
| US-07 | Upload photos guidé | Sprint 2 | 5 |
| US-08 | Calendrier disponibilités | Sprint 2 | 5 |
| US-09 | Recherche véhicules | Sprint 3 | 8 |
| US-10 | Fiche détail véhicule | Sprint 3 | 5 |
| US-16 | Messagerie in-app | Sprint 3 | 5 |
| US-11 | Tunnel de réservation | Sprint 4 | 8 |
| US-12 | Paiement Mobile Money | Sprint 4 | 8 |
| US-13 | Check-in remise | Sprint 5 | 8 |
| US-14 | Check-out restitution | Sprint 5 | 8 |
| US-18 | Dashboard host revenus | Sprint 5 | 5 |
| US-15 | Reviews bidirectionnels | Sprint 6 | 5 |
| US-19 | Gestion des litiges | Sprint 6 | 8 |
| US-21 | KYC Smile Identity | Sprint 7 | 8 |
| US-22 | GPS tracking | Sprint 7 | 8 |
| US-20 | Dashboard flotte PME | Sprint 8 | 13 |
| US-23 | Paiement carte internationale | Sprint 9 | 8 |
| US-24 | Frontend web Next.js | Sprint 9 | 13 |

---

## Chaîne de dépendances critiques

```
Sprint 00 : Landing pre-launch + waitlist (Next.js statique — indépendant)
    │
    │ (collecte des inscrits pendant que le dev app démarre)
    ▼
Sprint 1 : Auth + KYC (socle app Flutter + NestJS)
    └── Sprint 2 : Listing + Calendrier
            └── Sprint 3 : Recherche + Fiche + Messagerie
                    └── Sprint 4 : Réservation + Paiement Mobile Money
                            └── Sprint 5 : Check-in + Check-out + Dashboard
                                    └── Sprint 6 : Reviews + Litiges [FIN MVP Phase 1]
                                            └── Sprint 7 : KYC Auto + GPS
                                                    └── Sprint 8 : Flotte PME [FIN Phase 2]
                                                            └── Sprint 9 : Tourisme + Web [FIN Phase 3]
```

---

## Notes de cadrage

**Vélocité cible** : 16-21 points/sprint (1 dev full-stack Flutter + NestJS)
Les sprints 4 et 6 sont volontairement allégés — l'un couvre le paiement (risque élevé), l'autre la stabilisation MVP.

**Cycles Linear à créer** :
- Cycle 0 → Sprint 00 (25-31 mai) — équipe carPool
- Cycle 1 → Sprint 1 (01-07 juin)
- Cycle 2 → Sprint 2 (08-14 juin)
- Cycle 3 → Sprint 3 (15-21 juin)
- Cycle 4 → Sprint 4 (22-28 juin)
- Cycle 5 → Sprint 5 (29 juin - 05 juil)
- Cycle 6 → Sprint 6 (06-12 juil)
- Cycle 7 → Sprint 7 (13-19 juil)
- Cycle 8 → Sprint 8 (20-26 juil)
- Cycle 9 → Sprint 9 (27 juil - 02 août)