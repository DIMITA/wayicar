# Wayicar — Plateforme de location de véhicules P2P · Afrique de l'Ouest
> Analyse du modèle Turo · Adaptation AOF · Trajectoire produit · v2.0

---

## 1. Le modèle Turo — ce qui fait tenir la machine

Turo c'est une marketplace de confiance, pas une app de location. La technologie est secondaire. Ce qui génère de la valeur c'est l'infrastructure invisible : assurance intégrée, vérification d'identité, réputation bidirectionnelle, et paiement sécurisé. Retirer n'importe lequel de ces quatre piliers, le modèle s'effondre.

**Modèle économique**
- Commission de 25% sur chaque transaction (niveau fixe sur Wayicar — pas de niveaux multiples comme Turo)
- Le propriétaire fixe son prix (assisté par Mistral Nemo en phase 2), Wayicar prend sa part
- Pas d'abonnement, pas de frais fixes — 100% transactionnel

---

## 2. Fonctionnalités — description exhaustive

### 2.1 Inscription & Compte

**Ce que c'est**
Le point d'entrée de toute la plateforme. Un même compte peut avoir les deux rôles : host et guest.

**Flux détaillé**
1. Saisie du numéro de téléphone (phone-first) → envoi OTP SMS
2. Vérification OTP → création du compte
3. Complétion du profil : prénom, nom, photo de profil, ville
4. Choix du rôle (locataire / propriétaire / les deux)
5. Redirection vers le flow KYC correspondant

**Adaptation AOF**
- Phone-first par défaut — l'email est secondaire
- Le numéro de téléphone sert aussi d'identifiant FedaPay Mobile Money : un seul champ, deux usages
- OAuth Google disponible (Android dominant en AOF), Apple reporté en phase 3
- Gestion multi-comptes (gestionnaire de flotte d'un proche)

---

### 2.2 Vérification d'identité (KYC)

**Ce que c'est**
Premier filtre de confiance. Bloquant — impossible de réserver ou de lister sans KYC validé.

**Phase 1 — Validation manuelle (sprints 1-6)**
- Photo recto/verso CNI ou passeport + selfie liveness (côté Flutter : overlay caméra guidé)
- Validation humaine sous 24h — notification WhatsApp du résultat
- Documents AOF acceptés : CNIE sénégalaise, CNI ivoirienne/béninoise, passeports CEDEAO, permis CEDEAO et anciens formats

**Phase 2 — Automatisation Smile Identity (sprint 7)**
- OCR automatique sur les documents AOF (SN, CI, GH, NG, BJ)
- Liveness check + matching biométrique
- Score > 80% → validé en < 3 min ; 60-80% → file manuelle ; < 60% → rejeté avec motif
- Fallback automatique sur validation manuelle si l'API Smile est indisponible

**Adaptation AOF**
- Formats de documents hétérogènes selon les pays — tolérance sur la mise en page
- Vérification communautaire possible : un parrain déjà vérifié valide un nouvel inscrit

---

### 2.3 Listing du véhicule

**Ce que c'est**
Formulaire multi-étapes de création d'annonce par le propriétaire vérifié.

**Données collectées**
- Infos de base : marque, modèle, année, immatriculation, kilométrage, carburant, boîte, places, clim
- Équipements optionnels : GPS, Bluetooth, USB, siège bébé, galerie de toit
- Photos : minimum 6 obligatoires, guidées par overlay caméra (avant, arrière, côtés, intérieur ×2)
- Prix/jour en FCFA — saisi manuellement en phase 1, assisté par Mistral Nemo en phase 2
- Règles : km inclus/jour, tarif km supp, fumeur interdit, animaux
- Option chauffeur : disponible (oui/non) + tarif journalier
- Localisation : adresse de remise + rayon de livraison

**Adaptation AOF**
- Option chauffeur dès le départ — feature différenciante majeure par rapport à Turo
- Guidage photo par overlay Flutter : critique pour les propriétaires peu habitués aux apps
- Vérification terrain optionnelle en phase 1 : un agent inspecte physiquement le véhicule → badge "Vérifié terrain"
- Brouillon sauvegardé automatiquement à chaque étape (offline-first Hive)

---

### 2.4 Tarification assistée par IA — Ollama / Mistral Nemo (Phase 2)

**Ce que c'est**
Un modèle Mistral Nemo auto-hébergé sur le VPS Hetzner via Ollama. Il suggère un prix optimal au propriétaire au moment de la création ou de la modification de son listing, en se basant sur les données de la plateforme.

**Comment ça fonctionne**
- Le propriétaire saisit les informations de son véhicule (marque, modèle, année, équipements, ville)
- NestJS construit un prompt avec le contexte de marché : prix médian des véhicules similaires dans la même ville, taux d'occupation moyen, saisonnalité (fêtes locales, vacances, événements)
- Mistral Nemo retourne une fourchette de prix recommandée avec une justification courte
- Le propriétaire accepte la suggestion ou fixe son propre prix — la suggestion n'est jamais imposée

**Pourquoi Ollama/Mistral Nemo et pas une API cloud**
- Aucun coût par appel — critique quand chaque listing déclenche une requête
- Données de prix des véhicules AOF restent on-premise — pas de fuite vers des tiers
- Mistral Nemo (12B) tourne correctement sur un VPS avec 16GB RAM
- Latence acceptable (3-8s) pour une suggestion non bloquante

**Limites acceptées en phase 2**
- La qualité des suggestions est proportionnelle au volume de données — les 50 premières transactions ne suffisent pas ; la feature monte en pertinence à partir de ~200 transactions
- Pas de tarification dynamique en temps réel (pas de variation minute par minute) — c'est une suggestion à la création, pas un algorithme de yield management

---

### 2.5 Calendrier & Disponibilités

**Ce que c'est**
Gestion du planning du véhicule — évite les doubles réservations et les conflits de planning.

**Côté host**
- Vue calendrier mensuelle avec code couleur (disponible / réservé / bloqué manuellement)
- Blocage de dates (entretien, usage personnel)
- Horaires de remise configurables, délai de préparation entre deux locations (1h à 4h)
- Durée min/max de location configurable

**Côté guest**
- Sélecteur de dates avec disponibilité en temps réel
- Calcul automatique du prix total (tarif de base × durée + options)
- Délai de préparation visible (pas de créneau trop court après un trip)

**Adaptation AOF**
- Gestion à la demi-journée (matin/après-midi) — courant dans la location informelle locale
- Notifications WhatsApp automatiques si le calendrier n'a pas été mis à jour depuis 30 jours

---

### 2.6 Recherche & Découverte

**Ce que c'est**
Moteur de recherche côté locataire — interface principale de conversion.

**Paramètres**
- Localisation : ville, quartier AOF (Plateau, Cocody, Almadies, Médina, etc.), ou "autour de moi" (géolocalisation)
- Dates : date/heure début et fin
- Filtres : type de véhicule, budget max/jour, avec chauffeur, boîte automatique, clim, places min
- Tri : pertinence, prix, note, distance

**Résultats**
- Vue liste et vue carte (pins Google Maps / Mapbox)
- Carte résultat : photo, marque/modèle, prix/jour, note, distance, badges (livraison, chauffeur, vérifié terrain)
- Lazy load (20 résultats → scroll → 20 suivants)
- Cache offline 30 min (Hive) — résultats disponibles sans connexion

---

### 2.7 Fiche Véhicule

**Ce que c'est**
Page de conversion — tout ce qui lève les objections du locataire avant qu'il appuie sur "Réserver".

**Contenu**
- Galerie photos (swipe horizontal, plein écran)
- Prix total calculé dynamiquement selon les dates sélectionnées
- Détail du prix : tarif + caution + frais livraison éventuels
- Caractéristiques en icônes (places, carburant, boîte, clim, km inclus)
- Règles de location
- Profil propriétaire : photo, ancienneté, taux de réponse, délai moyen, note
- Localisation sur carte approximative (adresse exacte débloquée après confirmation)
- Calendrier disponibilité simplifié
- Section avis (5 derniers + "voir tous")
- Badge "Vérifié terrain" si applicable
- Bouton "Contacter" (messaging in-app) + bouton "Réserver" sticky en bas

---

### 2.8 Réservation

**Ce que c'est**
Tunnel de conversion — de la décision de louer jusqu'à la confirmation propriétaire.

**Flux**
1. Récapitulatif : véhicule, dates, durée, prix total détaillé
2. Choix mode de remise : sur place ou livraison (adresse + surcoût)
3. Choix option chauffeur si disponible
4. Confirmation → paiement FedaPay (caution bloquée + tarif pré-autorisé)
5. Propriétaire notifié (push + WhatsApp) → 4h pour accepter ou refuser
6. Statut en temps réel : "En attente" → "Confirmée" / "Refusée"
7. Si pas de réponse dans les 4h → annulation automatique + remboursement FedaPay

**KYC locataire validé obligatoire** pour accéder au tunnel.

---

### 2.9 Paiement — FedaPay

**Ce que c'est**
Agrégateur de paiement Mobile Money et carte bancaire natif AOF. Remplace CinetPay/Notchpay cités dans les versions précédentes — FedaPay offre un meilleur DX Flutter, un SDK Node.js officiel, et une couverture complète AOF.

**Couverture opérateurs**
- Wave (SN, CI) — priorité absolue en phase 1
- Orange Money (SN, CI, BJ, TG)
- MTN MoMo (CI, BJ)
- Moov Money (BJ, TG)
- Carte bancaire Visa/Mastercard (phase 3 — segment touriste)

**Flux financier**
1. Réservation confirmée → caution bloquée + tarif préautorisé via FedaPay Flutter SDK
2. Check-out sans litige → `k.setup_payout()` déclenche le virement propriétaire J+1
3. Annulation ou refus propriétaire → `k.refund(transactionId)` remboursement automatique
4. Webhook FedaPay → NestJS vérifie via `k.verify(transactionId)` avant tout changement d'état

**Machine d'état paiement côté backend**
`INITIATED → PENDING → SUCCESS | FAILED | TIMEOUT → REFUNDED`
Idempotence garantie sur les webhooks — le même event reçu deux fois ne déclenche rien de plus.

---

### 2.10 Check-in & Check-out

**Ce que c'est**
Documentation photographique de l'état du véhicule à la remise et à la restitution. Feature la plus critique pour éviter les litiges.

**Check-in (remise)**
- Overlay caméra guidé : 6 angles obligatoires (avant, arrière, côtés ×2, intérieur avant, tableau de bord)
- Saisie kilométrage de départ (photo du compteur obligatoire)
- Saisie niveau de carburant
- Annotations sur les photos (cercle rouge sur dommage existant)
- Double confirmation in-app des deux parties → trip démarre
- Photos timestampées et géolocalisées côté serveur

**Check-out (restitution)**
- Même process photo que le check-in
- Comparaison côte-à-côte check-in vs check-out par angle
- Calcul automatique km supplémentaires et frais carburant manquant
- Si pas de dommage → caution libérée sous 24-48h + virement propriétaire déclenché
- Si dommage signalé → flow litige ouvert automatiquement

---

### 2.11 Assurance & Caution

**Phase 1 — Caution escrow FedaPay**
- Caution bloquée via FedaPay à la confirmation — pas débitée, juste réservée
- En cas de dommage : la plateforme arbitre et prélève selon le barème publié
- Le barème est accepté par les deux parties à l'inscription (obligatoire)

**Phase 2 — Assurance formelle**
- Partenariat à construire avec NSIA Assurances (9 pays AOF), Saham, ou Allianz Afrique
- Produit assurance spécifique "location peer-to-peer" : prime par trip payée automatiquement à la réservation
- Objectif : remplacer ou compléter la caution escrow par une vraie couverture

---

### 2.12 Reviews & Réputation

**Ce que c'est**
Mécanisme de confiance à long terme — bidirectionnel, révélation simultanée.

**Fonctionnement**
- Déclenchement automatique 2h après la clôture du trip
- Fenêtre de 14 jours pour noter
- Révélation simultanée : les deux avis publiés seulement quand les deux ont répondu, ou à J+14
- Locataire note le propriétaire sur : état du véhicule, conformité annonce, communication, ponctualité
- Propriétaire note le locataire sur : soin du véhicule, ponctualité, communication, respect des règles
- Note 1-5 + commentaire texte libre (500 car. max)
- Réponse possible (une seule, publique)
- Modération automatique (filtre injures) + signalement manuel
- Seuils : < 4.0 → avertissement ; < 3.5 → suspension temporaire
- Badge "Hôte de confiance" à partir de 4.8 et 20 trips

---

### 2.13 Messagerie in-app

**Ce que c'est**
Canal de communication propriétaire ↔ locataire avant, pendant, et après le trip.

**Fonctionnement**
- Messagerie texte temps réel (WebSocket NestJS Gateway)
- Envoi de photos dans la conversation
- Templates de messages rapides (ex : "Je confirme la remise à 9h", "Où êtes-vous ?")
- Historique persistant offline (Hive) — trace pour litiges éventuels
- Numéros de téléphone masqués avant confirmation, débloqués après
- Notification push + WhatsApp pour chaque message reçu
- Pas de suppression de messages possible

---

### 2.14 Bot Support IA — Ollama / Mistral Nemo (Phase 2)

**Ce que c'est**
Un assistant de support de premier niveau hébergé on-premise sur le VPS Hetzner via Ollama. Il répond aux questions fréquentes des utilisateurs sur WhatsApp et dans le chat in-app, et passe le relai à un agent humain quand il ne sait pas répondre ou quand la situation est trop sensible.

**Architecture**
```
Utilisateur (WhatsApp ou chat in-app)
    │
    ▼
NestJS — SupportBotService
    │
    ├─ Requête simple (FAQ) → Mistral Nemo (Ollama VPS)
    │                              │
    │                    Réponse confident → envoi WhatsApp
    │
    └─ Requête complexe / litige / faible confiance
                                   │
                              Handoff humain
                                   │
                    Notification agent support (WhatsApp Business / dashboard)
```

**Cas gérés par le bot (niveau 1)**
- Questions sur le process KYC ("Combien de temps pour valider mon document ?")
- Statut d'une réservation ("Où en est ma demande ?")
- Explication du paiement et de la caution ("Quand est-ce que je récupère ma caution ?")
- Questions sur le check-in/check-out ("Comment ça se passe la remise des clés ?")
- Problèmes de compte courants (réinitialisation, changement de numéro)
- FAQ générale (commissions, zones de livraison, véhicules acceptés)

**Handoff vers agent humain**
Le bot escalade automatiquement dans ces situations :
- Confiance de la réponse < seuil (le modèle détecte qu'il ne sait pas)
- Mots-clés critiques détectés : "accident", "vol", "litige", "arnaque", "remboursement refusé"
- Utilisateur répond "non" ou exprime une insatisfaction après une réponse bot
- Conversation en cours depuis > 3 échanges sans résolution
- Horaires hors plage bot (22h-7h → message "Notre équipe vous répond dès 8h")

Quand le handoff se déclenche :
1. Message à l'utilisateur : "Je vous transfère à un membre de notre équipe. Temps d'attente estimé : [X]."
2. Notification push + WhatsApp à l'agent support disponible avec le contexte complet de la conversation
3. L'agent reprend la main dans le même fil de conversation — l'utilisateur ne repart pas à zéro

**Pourquoi Ollama/Mistral Nemo et pas GPT/Claude API**
- Aucun coût par token — un support actif peut générer des milliers de requêtes par jour
- Données de support (litiges, plaintes, situations sensibles) restent on-premise
- Mistral Nemo (12B) offre un bon équilibre qualité/performance sur 16GB RAM
- Le modèle peut être fine-tuné sur les historiques de support Wayicar à terme

**Limites acceptées**
- Le bot ne gère pas les litiges — toujours escaladé à un agent humain
- Qualité des réponses en wolof ou dioula faible — français uniquement en phase 2
- Pas de mémoire entre deux conversations séparées (contexte limité à la conversation en cours)

---

### 2.15 Notifications

**Canaux par ordre de priorité (AOF)**
1. WhatsApp Business — canal principal, le plus ouvert et lu
2. Push notification Firebase (FCM) — complément
3. SMS — uniquement pour les événements ultra-critiques (confirmation paiement, code OTP)

**Événements notifiés**
- Nouvelle demande de réservation (host)
- Réservation confirmée / refusée (guest)
- Rappel J-1 et H-2 avant la remise
- Message reçu (messagerie in-app)
- Trip démarré / terminé
- Review reçue
- Litige ouvert / décision rendue
- Paiement reçu / caution libérée
- Réponse du bot support / handoff agent

**Règles**
- Pas de notification entre 22h et 7h (heure locale)
- Pas de doublon : push livré → pas de WhatsApp pour le même événement (sauf critiques)

---

### 2.16 Tableau de bord Host

**Pour les particuliers**
- Revenus mois en cours vs précédent
- Trips complétés / en cours / à venir
- Taux d'occupation
- Note moyenne et évolution
- Taux de réponse et délai moyen
- Historique des transactions (montant brut / commission / net)
- Export CSV mensuel
- Cache offline 24h (Hive)

**Ajouts Phase 2 — PME flotte**
- Vue consolidée multi-véhicules
- Affectation véhicules à des conducteurs internes (avec KYC propre)
- Tarifs dégressifs configurables (> 7j, > 14j)
- Facturation automatique PDF avec numérotation séquentielle
- Export comptable mensuel
- Accès multi-utilisateurs avec rôle "gestionnaire" (droits limités)

---

### 2.17 Gestion des Litiges

**Ce que c'est**
Process de résolution des conflits — arbitrage équitable avec preuve photographique comme pièce centrale.

**Flux**
1. Ouverture litige (< 24h après fin du trip)
2. Soumission des preuves par les deux parties (48h)
3. Instruction par un agent plateforme (SLA 48h ouvrées)
4. Décision motivée + application automatique (débit caution ou libération)
5. Appel unique possible dans les 24h

**Barème de dommages publié et accepté à l'inscription** — réduit les contestations et accélère les décisions.
Process accessible via WhatsApp en parallèle de l'app — pas uniquement via formulaire in-app.

---

### 2.18 Support Client

**Niveaux de support**
- **Niveau 1** : Bot Mistral Nemo (WhatsApp + chat in-app) — 24h/24, réponse < 30s sur les FAQ
- **Niveau 2** : Agent humain (WhatsApp Business, chat in-app) — SLA 2h (9h-20h)
- **Niveau 3** : Support téléphonique — urgences P1 (accident, vol, litige critique)

**Canaux**
- WhatsApp Business : canal principal pour tous les niveaux
- Chat in-app : questions non urgentes
- Téléphone : urgences uniquement (numéro local, pas international)
- Email : réclamations formelles et documents

---

## 3. Analyse d'adaptation — ce qui tient, ce qui casse

### ✅ Ce qui se transfère directement depuis Turo

- Modèle de commission — les propriétaires louent déjà informellement, ils veulent un canal plus fiable
- Calendrier et disponibilités — besoin universel
- Reviews bidirectionnels — les cultures AOF ont des mécanismes de confiance communautaire forts
- Livraison du véhicule — déjà pratiqué, devient une feature standard
- Listing avec photos — simple, universel

### ❌ Ce qui casse en AOF et comment on le résout

| Problème | Pourquoi ça ne marche pas | Solution Wayicar |
|---|---|---|
| Assurance peer-to-peer | Assureurs locaux ne couvrent pas ce modèle | Caution escrow FedaPay (phase 1) → partenariat NSIA/Saham (phase 2) |
| Vérification d'identité (Stripe Identity) | Couverture nulle en AOF | Manuel (phase 1) → Smile Identity (phase 2) |
| Paiement Stripe / carte | Bancarisation faible, Stripe indisponible | FedaPay — Wave, Orange Money, MTN MoMo, Moov |
| Tarification dynamique IA | Sans données locales, peu pertinente | Suggestion Mistral Nemo (phase 2) — pas imposée |
| Documents standardisés | Formats hétérogènes selon les pays | Tolérance formats + validation humaine (phase 1) |
| Support bot générique | Contexte culturel AOF spécifique | Mistral Nemo fine-tunable sur historiques support Wayicar |

### 🆕 Ce que Turo n'a pas mais qui est nécessaire en AOF

- **Option chauffeur inclus** — contrainte locale transformée en feature
- **Bot support niveau 1 avec handoff humain** — WhatsApp est le canal principal, pas l'email
- **Tarification assistée par IA on-premise** — suggestion de prix sans coût par requête
- **Vérification communautaire** — parrain déjà vérifié qui valide un nouvel inscrit
- **Mode offline partiel** — Hive pour le cache, retry Dio pour les connexions 3G
- **Multi-devise / multi-pays** — FCFA XOF (SN, CI, BJ, TG) dès le départ

---

## 4. Trajectoire produit — 4 phases

### Phase 0 — Pre-launch (Sprint 00 · 25–31 mai 2026)
**Objectif : être présent avant d'exister**

Avant que la première ligne de Flutter soit écrite, carPool doit avoir une adresse sur internet et une liste de gens qui attendent. C'est le rôle du Sprint 00 — une semaine, une page, un formulaire.

- **Landing page** Next.js statique déployée sur Vercel
- **Double audience** : "Je propose mon véhicule" (host) / "Je veux louer" (locataire)
- **Collecte waitlist** : numéro de téléphone + rôle + ville → stocké en Supabase
- **Confirmation WhatsApp** automatique après inscription (template `waitlist_confirmation`)
- **Compteur live** d'inscrits visible sur la page (Supabase Realtime)
- **Analytics** Plausible (privacy-first, pas de cookies)
- Design system carPool complet — palette Earth, Bricolage Grotesque, PatternBars

Stack Sprint 00 : Next.js 14 (SSG) + Tailwind + Supabase + WhatsApp Business API. Aucune dépendance à NestJS ou Flutter.

**KPI exit** : landing live, **50+ inscrits** avant le 1er juin (objectif stretch : 200)

---

### Phase 1 — Validation (Sprints 1-6 · juin–juillet 2026)
**Objectif : prouver que la confiance fonctionne dans un contexte local**

- Une seule ville : Dakar ou Abidjan (selon réseau)
- Segment : **particuliers urbains uniquement**
- Features livrées :
  - Auth phone-first + OTP SMS
  - KYC manuel (permis + CNI photo, validation agent < 24h)
  - Listing véhicule (formulaire multi-étapes, photos overlay, calendrier)
  - Recherche + fiche véhicule (carte + liste, filtres, cache offline)
  - Messagerie in-app (WebSocket temps réel)
  - Tunnel de réservation complet
  - Paiement **FedaPay** (Wave + Orange Money en priorité)
  - Caution escrow bloquée
  - Check-in / Check-out guidé par photos (timestampé serveur)
  - Reviews bidirectionnels (révélation simultanée)
  - Gestion des litiges (barème dommages)
  - Dashboard host (revenus, taux occupation, export CSV)
  - Notifications WhatsApp Business + FCM push + SMS critiques

- **Bot support** : pas encore — support 100% humain en phase 1 (WhatsApp Business + téléphone)
- **Tarification** : prix manuel uniquement
- **Assurance** : caution escrow FedaPay + négociation partenaire assureur en parallèle
- **KPI exit** : 50 transactions propres, taux de litige < 5%

---

### Phase 2 — Expansion (Sprints 7-8 · juillet–août 2026)
**Objectif : automatiser la confiance, ouvrir aux PME, introduire l'IA**

- Deuxième ville
- Ouverture segment **PME avec flotte** (dashboard multi-véhicules, facturation, tarifs dégressifs)
- **KYC automatisé** via Smile Identity (sprint 7)
- **GPS tracking** temps réel (sprint 7 — tracker physique ou téléphone locataire)
- **Bot support niveau 1** Mistral Nemo via Ollama (sprint 8)
  - Réponses FAQ WhatsApp + chat in-app
  - Handoff automatique vers agent humain sur les cas complexes
- **Tarification assistée** Mistral Nemo (sprint 8)
  - Suggestion de prix au propriétaire à la création du listing
  - Basée sur les données des transactions Wayicar (prix médian, taux d'occupation, saisonnalité)
- Assurance formelle si partenariat signé
- Feature chauffeur généralisée (option disponible sur tous les listings)
- **KPI exit** : 500 transactions/mois, 100 véhicules listés

---

### Phase 3 — Tourisme & Régional (Sprint 9 · août 2026+)
**Objectif : capter la valeur internationale, s'étendre**

- Segment **touristes** : interface EN/FR
- Paiement carte bancaire internationale via **FedaPay** (Visa/Mastercard)
- Frontend web **Next.js** (même API NestJS backend) — réservation depuis laptop
- SEO pages véhicules (SSR/SSG — indexables Google)
- Intégrations partenaires : Booking.com, hôtels locaux, agences de voyage
- Extension géographique : Abidjan si démarrage Dakar, puis Cotonou, Accra
- Multi-devise native (XOF, GHS, EUR)
- Programme fidélité hosts (réduction commission paliers 25% → 20% → 15%)
- Bot support multilingue (EN + FR — wolof/dioula en feuille de route)
- **KPI exit** : 3+ villes, 1000+ véhicules, MRR positif

---

## 5. Stack technique

```
Mobile          Flutter (iOS + Android — codebase unique)
Web (phase 3)   Next.js (même API NestJS backend)
Backend         NestJS (TypeScript) + PostgreSQL (PostGIS)
Paiement        FedaPay (Wave, Orange Money, MTN, Moov, carte)
KYC phase 1     Validation manuelle (agent interne)
KYC phase 2     Smile Identity (SN, CI, GH, NG, BJ)
IA pricing       Ollama + Mistral Nemo 12B (self-hosted VPS)
IA support bot   Ollama + Mistral Nemo 12B (même instance)
Maps            Google Maps Platform (Places API, Maps SDK Flutter)
Stockage        Cloudinary (photos véhicules + documents KYC privés)
Offline         Hive (cache Flutter) + Drift (BDD locale si besoin)
Notifs          Firebase Cloud Messaging + WhatsApp Business API
GPS             Teltonika / Concox (trackers physiques) + geolocator Flutter
Queue jobs      BullMQ + Redis (annulations auto, virements différés)
Infra           Hetzner VPS 16GB RAM (Ubuntu 24) + Docker Compose + Nginx
CI/CD           GitHub Actions (lint, tests, build APK, deploy SSH)
Monitoring      Sentry (Flutter + NestJS) + logs structurés Winston
```

**Pourquoi Flutter**
Caméra natif critique pour l'overlay guidé (check-in, KYC, listing). Offline-first via Hive. FedaPay Flutter SDK officiel. Un seul codebase iOS + Android. Performances proches du natif sur les appareils mid-range AOF (Tecno, Infinix, Samsung A-series).

**Pourquoi FedaPay**
Natif AOF — conçu par des développeurs béninois pour les marchés d'Afrique de l'Ouest. SDK Flutter officiel sur pub.dev. Node.js Admin SDK avec `verify()`, `refund()`, `setup_payout()`. Couverture Wave, Orange Money, MTN, Moov, carte. Pas de dépendance à Stripe ou aux agrégateurs intermédiaires.

**Pourquoi Ollama + Mistral Nemo on-premise**
Aucun coût par appel (critical pour le bot support). Données de prix et de support sensibles restent sur le VPS. Fine-tuning possible sur les données Wayicar. Mistral Nemo 12B tourne sur 16GB RAM avec une latence de 3-8s acceptable pour les deux cas d'usage (suggestion de prix non bloquante, bot support asynchrone).

---

## 6. Plan des sprints

| Sprint | Dates | Objectif | Stack | Vélocité |
|---|---|---|---|---|
| **Sprint 00** | **25–31 mai** | **Landing pre-launch + waitlist** | **Next.js + Supabase** | **13 pts** |
| Sprint 1 | 01–07 juin | Auth phone-first + KYC manuel + Notifications | Flutter + NestJS | 20 pts |
| Sprint 2 | 08–14 juin | Listing véhicule (formulaire, photos overlay, calendrier) | Flutter + NestJS | 18 pts |
| Sprint 3 | 15–21 juin | Recherche + Fiche véhicule + Messagerie temps réel | Flutter + NestJS | 18 pts |
| Sprint 4 | 22–28 juin | Tunnel réservation + Paiement **FedaPay** | Flutter + NestJS | 16 pts |
| Sprint 5 | 29 juin–05 juil | Check-in / Check-out + Dashboard host | Flutter + NestJS | 21 pts |
| Sprint 6 | 06–12 juil | Reviews + Litiges + Clôture MVP Phase 1 | Flutter + NestJS | 16 pts |
| Sprint 7 | 13–19 juil | KYC auto Smile Identity + GPS tracking | NestJS + Flutter | 16 pts |
| Sprint 8 | 20–26 juil | Dashboard flotte PME + **Bot Mistral Nemo** + **Tarification IA** | NestJS + Ollama | 21 pts |
| Sprint 9 | 27 juil–02 août | Tourisme : carte FedaPay + Frontend Next.js | Next.js + NestJS | 21 pts |

**Total : Sprint 00 + 9 sprints · 10 semaines · 180 points**

---

## 7. Risques à anticiper

**Risque assurance (CRITIQUE)**
Sans partenariat assureur formalisé, le premier accident grave peut tuer la plateforme. La caution escrow FedaPay est un substitut acceptable en phase 1 mais pas un remplacement long terme. Priorité absolue : avoir NSIA ou Saham en discussion avant le lancement sprint 1.

**Risque paiement Mobile Money en conditions réelles**
FedaPay en sandbox fonctionne bien. En production sur réseaux 3G AOF, les webhooks peuvent arriver avec 30 secondes à 5 minutes de délai selon l'opérateur. La machine d'état `INITIATED → PENDING → SUCCESS/FAILED/TIMEOUT` avec idempotence garantie sur les webhooks est non-négociable avant le sprint 4.

**Risque qualité bot support (Phase 2)**
Mistral Nemo sans fine-tuning va répondre correctement sur les FAQ génériques mais peut se tromper sur les cas spécifiques à Wayicar (barème, process litige, règles de la plateforme). Il faut construire une base de connaissances structurée (RAG) avant d'activer le bot, et un mécanisme de feedback humain pour corriger les mauvaises réponses.

**Risque pertinence tarification IA (Phase 2)**
Les suggestions de prix de Mistral Nemo ne valent rien sans données. Les 50 premières transactions ne suffisent pas. Activer la feature tarification assistée seulement à partir de ~200 transactions avec une distribution géographique et de types de véhicules suffisante.

**Risque réglementaire**
Location P2P est une zone grise légale dans plusieurs pays AOF. Vérifier avant chaque nouveau déploiement : DGTP (Sénégal), ANRTS (Côte d'Ivoire), ARTCI.

**Risque confiance**
Un seul incident mal géré visible sur les réseaux peut détruire la réputation avant la masse critique. Process de gestion des litiges béton dès le premier jour — le barème de dommages doit être publié et accepté avant la première transaction.

Dans le dossier Cahier_des_charges_fonctionnel c'est le contenu qui fait foi absolue il y a des dossier dans dossier et des fichier word

Dans ce fichier Figma : https://www.figma.com/design/HIxDO1Gi22kKrrmcV8GYEp/Wayicar
dans la page UI il y a toutes les interfaces et les tokens

---

*Document Wayicar · Version 2.0 · 22 mai 2026*
*Modifications v2 : agrégateur paiement → FedaPay, ajout Ollama/Mistral Nemo (tarification + bot support), cohérence avec plan de 9 sprints*
