# Sprint 7 — KYC Automatisé & GPS Tracking
**Dates** : 13 – 19 juillet 2026
**Équipe** : carPool
**Vélocité** : 20 points
**Milestone** : Phase 2 — Expansion Offre
**Objectif** : Remplacer la validation KYC manuelle par Smile Identity et introduire le tracking GPS. Ces deux features structurent la confiance et la sécurité à l'échelle — nécessaires avant d'ouvrir à une deuxième ville.

**Prérequis** : Sprint 6 terminé — MVP Phase 1 validé avec 50+ transactions

---

## User Stories

### CP-31 · US-21 — KYC automatisé via Smile Identity
**Priorité** : High | **Estimate** : 8 pts

**En tant que** utilisateur,
**je veux** que ma vérification d'identité soit traitée automatiquement en quelques minutes,
**afin de** pouvoir utiliser la plateforme rapidement sans attendre une validation manuelle.

**Critères d'acceptation :**
- Intégration Smile Identity API (couverture : Sénégal, Côte d'Ivoire, Ghana, Nigeria, Bénin)
- OCR automatique sur CNI, passeport, permis de conduire
- Liveness check automatisé (détection de vivacité)
- Matching photo document vs selfie (score de similarité > 80% = validé)
- Décision automatique en < 3 minutes
- Cas edge : score entre 60-80% → validation manuelle humaine dans les 4h
- Score < 60% → rejet automatique avec motif + possibilité de resoumettre
- Logs de vérification conservés 5 ans (conformité)
- Fallback sur validation manuelle si l'API Smile Identity est indisponible

**Dépendances** : CP-6, CP-7 (remplacement du flow KYC manuel)

---

### CP-32 · US-22 — GPS tracking temps réel du véhicule
**Priorité** : Medium | **Estimate** : 8 pts

**En tant que** propriétaire,
**je veux** suivre la position de mon véhicule en temps réel pendant la location,
**afin de** savoir où se trouve mon bien et d'être alerté en cas de comportement anormal.

**Critères d'acceptation :**
- Affichage position véhicule sur carte temps réel (refresh toutes les 30s)
- Mode 1 : tracker GPS physique (Teltonika/Concox) via API
- Mode 2 : partage de position via le téléphone du locataire (consentement explicite au check-in)
- Alerte : sortie d'une zone géographique définie (pays uniquement par défaut)
- Alerte : véhicule immobilisé > 4h dans un endroit inhabituel
- Alerte : vitesse dépassant 130 km/h
- Historique de trajet accessible après le trip (propriétaire uniquement)
- Le locataire est informé du tracking au moment du check-in (consentement)
- Désactivation possible si pas de tracker physique (mode dégradé accepté)

**Dépendances** : CP-19 (check-in — consentement au tracking)

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-31 | US-21 · KYC Smile Identity | 8 |
| CP-32 | US-22 · GPS tracking | 8 |
| | | |
| | **Total sprint** | **16 pts** |

> **Note** : Buffer de 4 points réservé pour la migration des utilisateurs Phase 1 vers le nouveau flow KYC automatisé (rétrocompatibilité + tests de non-régression).

---

## Definition of Done
- [ ] Smile Identity intégrée — décision automatique en < 3 min sur des documents sénégalais et ivoiriens
- [ ] Fallback manuel fonctionnel si l'API est down
- [ ] Anciens utilisateurs Phase 1 (KYC manuel) non impactés — statut conservé
- [ ] GPS tracking opérationnel en mode "partage position téléphone locataire" (mode 2)
- [ ] Alertes de géofencing testées (sortie de zone simulée)
- [ ] Consentement tracking affiché et accepté au check-in — tracé en base
