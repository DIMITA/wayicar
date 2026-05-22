# Sprint 1 — Fondations : Auth & KYC
**Dates** : 01 – 07 juin 2026
**Équipe** : carPool
**Vélocité** : 21 points
**Milestone** : Phase 1 — MVP Validation
**Objectif** : Un utilisateur peut créer son compte, se connecter, compléter son profil, et soumettre ses documents KYC. C'est le socle sans lequel rien d'autre ne peut exister.

---

## User Stories

### CP-2 · US-01 — Inscription par numéro de téléphone (OTP SMS)
**Priorité** : Urgent | **Estimate** : 3 pts

**En tant que** nouvel utilisateur,
**je veux** m'inscrire avec mon numéro de téléphone,
**afin de** créer mon compte sans avoir besoin d'une adresse email.

**Critères d'acceptation :**
- Le champ principal d'inscription est le numéro de téléphone (format international +221, +225, etc.)
- Un OTP à 6 chiffres est envoyé par SMS après saisie du numéro
- L'OTP expire après 10 minutes
- 3 tentatives max avant blocage temporaire (5 min)
- Après validation OTP → écran de complétion du profil (prénom, nom, ville)
- Le compte est créé en base avec statut "non vérifié" jusqu'au KYC

**Dépendances** : aucune — premier ticket à développer

---

### CP-3 · US-02 — Connexion sécurisée (OTP phone/email)
**Priorité** : Urgent | **Estimate** : 2 pts

**En tant que** utilisateur existant,
**je veux** me connecter avec mon numéro de téléphone ou email + OTP,
**afin d'** accéder à mon compte de façon sécurisée.

**Critères d'acceptation :**
- Connexion via téléphone (OTP SMS) ou email (OTP email)
- Option "Se souvenir de moi" (token valide 30 jours)
- Si compte inexistant → rediriger vers inscription
- Gestion du cas "téléphone perdu" → fallback email
- Session JWT stockée de façon sécurisée côté Flutter (flutter_secure_storage)

**Dépendances** : CP-2

---

### CP-4 · US-03 — Complétion du profil utilisateur
**Priorité** : High | **Estimate** : 2 pts

**En tant que** utilisateur inscrit,
**je veux** compléter mon profil avec photo, ville et rôle,
**afin que** les autres utilisateurs puissent me faire confiance.

**Critères d'acceptation :**
- Upload photo de profil (caméra ou galerie, compression auto à 500KB max)
- Champ ville avec autocomplétion (quartiers AOF : Plateau, Cocody, Almadies, Médina, etc.)
- Choix du rôle : locataire, propriétaire, ou les deux
- Profil visible publiquement après validation KYC
- Badge "Profil incomplet" visible jusqu'à complétion à 100%

**Dépendances** : CP-2, CP-3

---

### CP-6 · US-04 — Soumission permis de conduire (locataire)
**Priorité** : Urgent | **Estimate** : 5 pts

**En tant que** locataire,
**je veux** soumettre mon permis de conduire pour vérification,
**afin de** pouvoir réserver un véhicule sur la plateforme.

**Critères d'acceptation :**
- Photo recto du permis de conduire (guidée par overlay caméra)
- Photo verso du permis
- Selfie de correspondance (liveness : l'utilisateur tourne la tête gauche/droite)
- Les photos sont uploadées en HTTPS vers le backend (S3/Cloudinary)
- Statut : "en attente de validation" → notification WhatsApp envoyée
- Validation manuelle par agent dans les 24h (phase 1)
- Notification de validation ou rejet avec motif
- En cas de rejet → possibilité de soumettre à nouveau
- Aucune réservation possible avant validation

**Dépendances** : CP-4

---

### CP-7 · US-05 — Soumission CNI / Passeport (propriétaire)
**Priorité** : Urgent | **Estimate** : 3 pts

**En tant que** propriétaire,
**je veux** soumettre ma CNI ou passeport pour vérification,
**afin de** pouvoir mettre mon véhicule en location sur la plateforme.

**Critères d'acceptation :**
- Choix du type de document : CNI, passeport, carte de résident
- Photo recto + verso (CNI) ou page principale (passeport) — overlay de guidage
- Selfie liveness check
- Validation manuelle agent < 24h
- Notification WhatsApp à chaque changement de statut
- Aucun listing possible avant validation
- Historique des soumissions visible dans les paramètres du compte

**Dépendances** : CP-4

---

### CP-25 · US-17 — Notifications multi-canal (Push + WhatsApp + SMS)
**Priorité** : High | **Estimate** : 5 pts

**En tant que** utilisateur,
**je veux** recevoir des notifications pertinentes sur WhatsApp et par push,
**afin de** ne jamais manquer un événement critique lié à ma location.

**Critères d'acceptation :**
- Intégration WhatsApp Business API (messages transactionnels)
- Intégration Firebase Cloud Messaging (push notifications)
- SMS via Twilio ou Orange SMS API pour les événements critiques
- Paramétrage des préférences de notification par l'utilisateur
- Pas de notification entre 22h et 7h (heure locale)
- Pas de doublon push + WhatsApp pour le même événement (sauf critiques)

**Dépendances** : CP-2 (compte utilisateur nécessaire pour stocker les tokens)

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-2 | US-01 · Inscription OTP SMS | 3 |
| CP-3 | US-02 · Connexion OTP | 2 |
| CP-4 | US-03 · Profil utilisateur | 2 |
| CP-6 | US-04 · KYC permis locataire | 5 |
| CP-7 | US-05 · KYC CNI propriétaire | 3 |
| CP-25 | US-17 · Notifications multi-canal | 5 |
| | | |
| | **Total sprint** | **20 pts** |

---

## Definition of Done
- [ ] Code mergé sur `develop` avec PR reviewée
- [ ] Tests unitaires couvrant les cas nominaux et d'erreur (OTP expiré, format invalide, etc.)
- [ ] Overlay caméra fonctionnel sur Android (iOS secondaire en phase 1)
- [ ] Intégration WhatsApp Business API testée en sandbox
- [ ] Flux complet testé end-to-end sur un device physique Android
- [ ] Aucun crash sur les scénarios de perte de connexion pendant l'upload
