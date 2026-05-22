---
name: product-management
domain: metier
level: critique
project: WaiPark
description: Piloter le backlog, prioriser les fonctionnalités, définir les KPIs et tenir la roadmap sur 3 phases d'une plateforme P2P de location de véhicules en AOF.
---

# Product Management — WaiPark

## Rôle dans le projet

Le PM est le garant de la cohérence entre les besoins terrain AOF, les contraintes techniques, et les objectifs business. Sur WaiPark, ce rôle est critique parce que trois segments (particuliers, PME, touristes) ont des besoins radicalement différents — le PM doit maintenir la discipline de ne pas tout construire en même temps.

---

## User Stories

### Format standard

```
En tant que [rôle utilisateur],
je veux [action],
afin de [bénéfice attendu].

Critères d'acceptation :
- [ ] CA 1
- [ ] CA 2
- [ ] CA N

Definition of Done :
- [ ] Code mergé sur develop avec PR reviewée
- [ ] Tests unitaires écrits et passants
- [ ] Testé sur device Android physique
- [ ] Aucun crash sur connexion 3G simulée
```

### Règles de rédaction WaiPark

- Le rôle est toujours l'un de : **locataire**, **propriétaire**, **admin plateforme**, **gestionnaire flotte PME**
- Les CAs décrivent le comportement observable, pas l'implémentation
- Chaque US a un **estimate en story points** (Fibonacci : 1, 2, 3, 5, 8, 13)
- Une US > 8 points doit être découpée
- Les US qui touchent au paiement KKiaPay ont toujours un CA sur la gestion des erreurs réseau

---

## Priorisation Backlog

### Framework MoSCoW adapté WaiPark

| Catégorie | Définition | Exemples |
|---|---|---|
| **Must Have** | Bloquant — sans ça, pas de transaction | Auth, KYC, Listing, Réservation, Paiement KKiaPay, Check-in/out |
| **Should Have** | Important mais contournable temporairement | Messagerie, Reviews, Dashboard host |
| **Could Have** | Valeur ajoutée non critique | Tarification dynamique, GPS tracking |
| **Won't Have (Phase 1)** | Reporté explicitement | Frontend web, Paiement carte, Flotte PME |

### Score RICE

```
Score = (Reach × Impact × Confidence) / Effort

Reach     : nb d'utilisateurs impactés par sprint
Impact    : 0.25 / 0.5 / 1 / 2 / 3
Confidence: % de certitude sur les estimations
Effort    : story points
```

**Règle WaiPark** : toujours prioriser les features qui réduisent le risque de litige ou augmentent la confiance — leur impact réel dépasse leur score RICE apparent.

---

## KPIs par Phase

### Phase 1 — MVP Validation

| KPI | Cible | Fréquence |
|---|---|---|
| Transactions complètes | 50 | Cumulé fin sprint 6 |
| Taux de litige | < 5% | Hebdomadaire |
| Délai moyen validation KYC | < 24h | Quotidien |
| Taux de conversion listing → réservation | > 15% | Hebdomadaire |
| Taux de réponse propriétaire | > 80% dans les 4h | Quotidien |

### Phase 2 — Expansion

| KPI | Cible | Fréquence |
|---|---|---|
| Transactions/mois | 500 | Mensuel |
| Véhicules listés | 100 | Mensuel |
| Taux d'occupation moyen | > 40% | Mensuel |
| NPS propriétaires | > 40 | Mensuel |
| Délai KYC automatique | < 3 min | Quotidien |

### Phase 3 — Tourisme

| KPI | Cible | Fréquence |
|---|---|---|
| Véhicules actifs | 1000+ | Mensuel |
| Villes couvertes | 3+ | — |
| MRR | Positif | Mensuel |
| Part touristes | > 20% des transactions | Mensuel |

---

## Roadmap 3 Phases

```
Phase 1 (Sprints 1-6 · juin–juillet 2026)
  Particuliers urbains · Une ville · MVP complet
  KPI exit : 50 transactions, taux litige < 5%

Phase 2 (Sprints 7-8 · juillet 2026)
  PME flotte · KYC auto · GPS · Deuxième ville
  KPI exit : 500 tx/mois, 100 véhicules

Phase 3 (Sprint 9 · août 2026)
  Touristes · Web Next.js · Carte bancaire · Multi-ville
  KPI exit : MRR positif, 3+ villes
```

**Règle de passage de phase** : ne pas passer à la phase suivante sans avoir atteint les KPIs exit de la phase courante. Aucune exception.

---

## Rituels Agile (équipe lean 2-3 personnes)

### Sprint planning (lundi matin, 1h max)
1. Review des KPIs de la semaine précédente (5 min)
2. Sélection des US du backlog dans la limite de vélocité (30 min)
3. Découpage des US > 5 points en tâches techniques (20 min)
4. Confirmation de la Definition of Done (5 min)

### Daily standup (10 min)
- Qu'est-ce que j'ai fait hier ?
- Qu'est-ce que je fais aujourd'hui ?
- Qu'est-ce qui me bloque ?

### Sprint review (vendredi, 30 min)
- Démo des features développées sur device physique
- Mise à jour des KPIs
- Décision : livrer en prod ou garder en staging

### Retrospective (vendredi, 20 min)
- Ce qui a bien fonctionné
- Ce qui a bloqué
- Une action concrète pour le sprint suivant

---

## Pièges à éviter sur WaiPark

**Scope creep sur le paiement.** Chaque demande d'ajout de moyen de paiement (PayPal, carte) doit être évaluée par rapport à l'adoption réelle en AOF — ne pas construire pour des edge cases qui représentent 2% des utilisateurs.

**Optimisation prématurée de la tarification dynamique.** La suggestion de prix IA n'a aucune valeur sans données historiques — la reporter à phase 2 minimum.

**Ignorer les contraintes réseau.** Chaque feature doit être testée en mode réseau dégradé (3G, coupure) avant d'être considérée comme terminée.

**Construire pour trois segments simultanément.** Le backlog doit toujours refléter la priorité de phase — les US PME et touriste ne doivent pas être développées avant que le MVP particulier soit stable.
