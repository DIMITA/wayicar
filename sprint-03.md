# Sprint 3 — Recherche & Découverte
**Dates** : 15 – 21 juin 2026
**Équipe** : carPool
**Vélocité** : 20 points
**Milestone** : Phase 1 — MVP Validation
**Objectif** : Un locataire vérifié peut rechercher un véhicule, filtrer les résultats, et consulter une fiche détaillée. À la fin du sprint, le parcours de découverte est complet côté locataire.

**Prérequis** : Sprint 2 terminé — au moins un véhicule listé en base

---

## User Stories

### CP-13 · US-09 — Recherche de véhicules par localisation et dates
**Priorité** : Urgent | **Estimate** : 8 pts

**En tant que** locataire,
**je veux** rechercher un véhicule disponible par localisation et dates,
**afin de** trouver rapidement un véhicule adapté à mon besoin.

**Critères d'acceptation :**
- Champ de recherche avec autocomplétion : villes et quartiers AOF (Plateau, Cocody, Almadies, Médina, Yoff, Deux-Plateaux, Treichville, etc.)
- Option "Autour de moi" via géolocalisation (permission demandée proprement)
- Sélecteur de dates : date/heure début et fin
- Filtres : type de véhicule, prix max/jour, avec chauffeur, boîte automatique, climatisation, nombre de places min
- Résultats en liste et vue carte (pins Google Maps / Mapbox)
- Tri : pertinence, prix croissant, note décroissante, distance
- Chaque carte résultat : photo, marque/modèle, prix/jour, note, distance, badges (livraison, chauffeur)
- Pagination lazy load (20 résultats puis scroll → 20 suivants)
- Résultats mis en cache offline 30 min (Hive)
- 5 dernières recherches sauvegardées localement

**Dépendances** : CP-11 (calendrier disponibilités — nécessaire pour filtrer par dates)

---

### CP-14 · US-10 — Fiche détail d'un véhicule
**Priorité** : Urgent | **Estimate** : 5 pts

**En tant que** locataire,
**je veux** consulter la fiche complète d'un véhicule,
**afin d'** avoir toutes les informations nécessaires pour prendre ma décision.

**Critères d'acceptation :**
- Galerie photos en plein écran (swipe horizontal)
- Prix total calculé dynamiquement selon les dates sélectionnées
- Détail du prix : tarif de base + caution + frais livraison éventuels
- Caractéristiques clés en icônes (places, carburant, boîte, clim, km inclus)
- Règles de location (km supp, fumeurs, animaux)
- Profil propriétaire : photo, ancienneté, taux de réponse, délai moyen, note moyenne
- Localisation sur carte approximative (rayon 500m — adresse exacte débloquée après confirmation)
- Calendrier de disponibilité simplifié
- Section avis (5 derniers, bouton "voir tous")
- Badge "vérifié par agent terrain" si applicable
- Bouton "Contacter le propriétaire" (messaging in-app)
- Bouton "Réserver" sticky en bas d'écran

**Dépendances** : CP-13 (accessible depuis les résultats de recherche)

---

### CP-24 · US-16 — Messagerie in-app entre propriétaire et locataire
**Priorité** : High | **Estimate** : 5 pts

**En tant que** locataire ou propriétaire,
**je veux** communiquer avec l'autre partie via la messagerie in-app,
**afin d'** échanger des informations sur la location sans quitter la plateforme.

**Critères d'acceptation :**
- Messagerie texte en temps réel (WebSocket ou polling 5s)
- Envoi de photos dans la conversation
- Templates de messages rapides prédéfinis (ex : "Je confirme la remise à 9h", "Où êtes-vous ?", "Le véhicule est prêt")
- Historique des messages persistant et consultable hors ligne (Hive)
- Numéros de téléphone cachés avant confirmation de réservation
- Numéros débloqués après confirmation (affichés en bas de conversation)
- Notification push + WhatsApp pour chaque message reçu
- Indicateur "lu" / "non lu"
- Pas de suppression de messages possible (trace pour litiges)

**Dépendances** : CP-14 (bouton "Contacter" sur la fiche véhicule), CP-25 (notifications)

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-13 | US-09 · Recherche véhicules | 8 |
| CP-14 | US-10 · Fiche détail véhicule | 5 |
| CP-24 | US-16 · Messagerie in-app | 5 |
| | | |
| | **Total sprint** | **18 pts** |

---

## Definition of Done
- [ ] Recherche retourne des résultats filtrés correctement par dates et disponibilité
- [ ] Vue carte fonctionnelle avec pins cliquables sur Android
- [ ] Fiche véhicule affiche le prix total dynamique selon les dates saisies
- [ ] Cache offline recherche opérationnel (résultats disponibles sans connexion)
- [ ] Messagerie temps réel testée avec latence simulée (connexion 3G)
- [ ] Numéro de téléphone bien masqué avant confirmation de réservation
