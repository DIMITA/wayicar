# Sprint 2 — Listing Véhicule
**Dates** : 08 – 14 juin 2026
**Équipe** : carPool
**Vélocité** : 20 points
**Milestone** : Phase 1 — MVP Validation
**Objectif** : Un propriétaire vérifié peut créer une annonce complète avec photos et calendrier de disponibilité. À la fin du sprint, les premiers véhicules sont listables sur la plateforme.

**Prérequis** : Sprint 1 terminé — KYC propriétaire validé (CP-7)

---

## User Stories

### CP-9 · US-06 — Création d'une annonce véhicule (formulaire multi-étapes)
**Priorité** : Urgent | **Estimate** : 8 pts

**En tant que** propriétaire vérifié,
**je veux** créer une annonce pour mon véhicule avec toutes les informations nécessaires,
**afin que** des locataires puissent le trouver et le réserver.

**Critères d'acceptation :**
- Formulaire multi-étapes (4 étapes) : infos de base → photos → prix & règles → localisation
- Infos obligatoires : marque, modèle, année, immatriculation, carburant, boîte de vitesse, places, kilométrage inclus/jour
- Infos optionnelles : équipements (clim, GPS, Bluetooth, USB, siège bébé), description libre
- Prix/jour en FCFA (entier, pas de décimales)
- Règles : km supplémentaires (tarif/km), interdiction de fumer (oui/non), animaux (oui/non)
- Option chauffeur : disponible (oui/non), tarif journalier chauffeur
- Brouillon sauvegardé automatiquement à chaque étape
- L'annonce est en statut "En révision" avant publication
- KYC propriétaire validé obligatoire pour accéder au formulaire

**Dépendances** : CP-7 (KYC propriétaire)

---

### CP-10 · US-07 — Upload photos véhicule guidé par overlay
**Priorité** : Urgent | **Estimate** : 5 pts

**En tant que** propriétaire,
**je veux** ajouter des photos de mon véhicule avec un guidage visuel,
**afin que** mon annonce soit attractive et rassurante pour les locataires.

**Critères d'acceptation :**
- Minimum 6 photos exigées, maximum 15
- Overlay caméra guidé : avant, arrière, côté gauche, côté droit, intérieur avant, intérieur arrière
- Accès galerie ou caméra au choix
- Compression automatique côté client (max 800KB par photo)
- Réordonnancement par drag & drop
- Suppression d'une photo avec confirmation
- Upload progressif avec indicateur de progression
- Photo principale mise en avant (première photo = miniature annonce)
- En cas d'échec upload → retry automatique x3

**Dépendances** : CP-9 (intégré dans le formulaire multi-étapes, étape 2)

---

### CP-11 · US-08 — Gestion du calendrier de disponibilité
**Priorité** : High | **Estimate** : 5 pts

**En tant que** propriétaire,
**je veux** gérer le calendrier de disponibilité de mon véhicule,
**afin d'** éviter les conflits de réservation et contrôler quand mon véhicule est disponible.

**Critères d'acceptation :**
- Vue calendrier mensuelle avec code couleur (disponible/réservé/bloqué)
- Blocage manuel de plages de dates (usage personnel, entretien)
- Définition des horaires de remise disponibles (ex : 8h-20h)
- Délai minimum de préparation entre deux locations (configurable : 1h, 2h, 4h)
- Durée minimum de location configurable (demi-journée, 1 jour, 2 jours)
- Durée maximum de location configurable (7 jours, 14 jours, 30 jours)
- Modification impossible sur une plage déjà réservée
- Synchronisation temps réel — si un locataire réserve, le créneau disparaît immédiatement

**Dépendances** : CP-9 (annonce existante)

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-9 | US-06 · Création annonce multi-étapes | 8 |
| CP-10 | US-07 · Upload photos guidé | 5 |
| CP-11 | US-08 · Calendrier disponibilités | 5 |
| | | |
| | **Total sprint** | **18 pts** |

---

## Definition of Done
- [ ] Formulaire multi-étapes complet avec sauvegarde brouillon automatique
- [ ] Upload photos fonctionnel avec overlay sur Android — retry en cas d'échec réseau
- [ ] Calendrier synchronisé en temps réel avec le backend (pas de double réservation possible)
- [ ] Annonce créée visible en base avec statut "En révision"
- [ ] Tests E2E : création annonce complète + vérification persistance entre les étapes
- [ ] Gestion offline : brouillon sauvegardé localement (Hive) si connexion perdue en cours de saisie
