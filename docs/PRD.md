# PRD · Wayicar

Version 0.1 · 19 octobre 2026 · Dérivé du README v2.0 (22 mai 2026) et du Figma. Ce document cadre le produit. En cas de conflit, voir l'ordre de priorité dans `CLAUDE.md`.

Les passages marqués **[À TRANCHER]** renvoient à `docs/DECISIONS.md`.

**Avertissement de cadrage.** Ce PRD est dérivé du README v2.0, pas du cahier des charges. Le cahier (16 modules MFC, 115 documents, produit nommé « Wayicar », cible Bénin puis UEMOA) est plus large : contrats électroniques, wallet, AML, administration, reporting, réservation instantanée. Tant que D-006 (nom) et D-008 (périmètre MVP) ne sont pas tranchés, le périmètre du §3 est celui du README et peut être trop étroit par rapport au cahier. Avant de planifier, comparer ce PRD au cahier module par module.

## 1. Problème

En Afrique de l'Ouest, la location de voiture entre particuliers existe déjà, mais de façon informelle : bouche-à-oreille, WhatsApp, paiement en espèces, aucune preuve de l'état du véhicule, aucun recours en cas de litige. Les propriétaires veulent un canal plus fiable. Les locataires veulent une voiture sans passer par une agence.

Hypothèse à valider : un tiers de confiance (identité vérifiée, état des lieux photo, paiement Mobile Money, réputation) suffit à faire passer ces échanges sur une plateforme.

## 2. Utilisateurs

- **Guest (locataire)** : particulier ou professionnel urbain, Android milieu de gamme (Tecno, Infinix, Samsung A), connexion 3G intermittente, paie en Mobile Money.
- **Host (propriétaire)** : particulier avec un véhicule sous-utilisé, peu habitué aux apps. Plus tard : PME avec flotte.
- Un même compte peut avoir les deux rôles.

## 3. Périmètre MVP (phase 1)

Une seule ville, particuliers urbains uniquement. **[À TRANCHER : ville, D-004]**

| Bloc | Contenu | Écrans Figma |
|---|---|---|
| Compte | Téléphone + OTP (SMS ou WhatsApp), profil, choix du rôle | 01 à 04 |
| KYC | Photos CNI/passeport + selfie, validation manuelle < 24 h | à designer |
| Listing | Formulaire multi-étapes, 6 photos guidées, prix en FCFA, règles, option chauffeur | à designer |
| Recherche | Liste et carte, filtres, cache offline | 05, 06a, 06b |
| Fiche véhicule | Galerie, caractéristiques, profil propriétaire, règles | 07 |
| Réservation | Récap, remise ou livraison, option chauffeur | 08 (à confirmer) |
| Paiement | FedaPay, Wave et Orange Money en priorité | 09, 10, 11 |
| Messagerie | Temps réel, relais WhatsApp | 13b |
| Mes réservations | Onglets à venir / en cours / passées, mode hors connexion | 12 |
| Profil | Compte, aide, langue | 14 |
| Check-in / check-out | Photos guidées, comparaison, kilométrage, carburant | à designer |
| Avis | Bidirectionnels, révélation simultanée | à designer |
| Litiges | Ouverture < 24 h, preuves, arbitrage agent | à designer |
| Dashboard host | Revenus, occupation, export CSV | à designer |
| Notifications | WhatsApp, FCM, SMS critique | n/a |

Le Figma lu couvre les écrans 01 à 14. Au-delà de l'écran 14, l'export a été tronqué : à revérifier avant de supposer qu'un écran manque.

## 4. Règles métier

### Modèle économique
- Commission 25 % sur chaque transaction, niveau unique.
- Le propriétaire fixe son prix. Pas d'abonnement.

### Réservation
- KYC validé obligatoire pour réserver ou lister.
- Le propriétaire répond dans un délai fixé, sinon annulation automatique et remboursement. **[À TRANCHER : 2 h ou 4 h, D-003]**
- Le paiement se fait avant ou après l'accord du propriétaire. **[À TRANCHER, D-002]**

### Paiement
- États : `INITIATED → PENDING → SUCCESS | FAILED | TIMEOUT → REFUNDED`.
- Webhooks idempotents, vérification auprès de FedaPay avant tout changement d'état.
- Sur réseau 3G réel, un webhook peut arriver avec 30 s à 5 min de retard : le client ne doit jamais supposer qu'un paiement a échoué avant le TIMEOUT.
- Virement propriétaire J+1 après check-out sans litige.

### Caution
**[À TRANCHER, D-001]** Tout ce qui touche à la caution est suspendu : blocage, restitution, prélèvement en cas de dommage, barème.

### Calendrier
- Blocage de dates par le host, délai de préparation entre deux locations (1 à 4 h), durée min/max.
- Granularité à la demi-journée à étudier (usage courant en location informelle).

### Avis
- Déclenchés 2 h après la clôture du trip, fenêtre de 14 jours, révélation simultanée.
- Note moyenne < 4,0 : avertissement. < 3,5 : suspension temporaire. Badge « Hôte de confiance » à 4,8 et 20 trips.

### Support
- Humain uniquement en phase 1 (WhatsApp Business + téléphone pour les urgences).

## 5. Exigences non fonctionnelles

- **Réseau** : 3G, coupures fréquentes. Cache Hive, retry Dio, actions en file d'attente, bandeau hors-ligne.
- **Appareils** : Android milieu de gamme en priorité.
- **Accessibilité** : contraste AA, cibles tactiles ≥ 44 px, jamais la couleur seule pour informer.
- **Sécurité** : documents KYC en stockage privé, photos d'état des lieux horodatées et géolocalisées côté serveur, numéros de téléphone masqués avant confirmation.
- **Langue** : français en phase 1.

## 6. Hors périmètre MVP

- Bot de support et tarification assistée par IA (Mistral Nemo via Ollama) : phase 2, après benchmark réel sur le VPS et volume de données suffisant (~200 transactions pour le pricing).
- KYC automatique (Smile Identity), GPS temps réel, flotte PME, assurance formelle : phase 2.
- Touristes, carte bancaire internationale, front web Next.js, multi-pays : phase 3.

## 7. Risques

1. **Assurance** : sans partenaire assureur, un accident grave peut tuer la plateforme. À traiter avant le lancement, indépendamment du choix sur la caution (D-001).
2. **Paiement Mobile Money en conditions réelles** : délais de webhook, échecs partiels. Machine d'état et idempotence non négociables.
3. **Cohérence ville / opérateur** : si Cotonou, Wave n'est pas couvert (le README le limite à SN et CI). Orange Money, MTN MoMo et Moov Money deviennent les options prioritaires. **[D-004]**
4. **Réglementaire** : location P2P en zone grise selon les pays. Vérifier avant chaque déploiement.
5. **Confiance** : un seul litige mal géré et visible peut détruire la réputation avant la masse critique.
6. **Planning obsolète** : le plan de 10 semaines du README est daté de mai à août 2026. À refaire depuis la date réelle de démarrage.

## 8. Critères de sortie du MVP

- 50 transactions propres.
- Taux de litige < 5 %.
- À réviser quand la ville et le calendrier réels seront fixés.

## 9. Questions ouvertes

Voir `docs/DECISIONS.md`, section « À trancher » (D-001 à D-008).
