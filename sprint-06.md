# Sprint 6 — Reviews, Litiges & Clôture MVP
**Dates** : 06 – 12 juillet 2026
**Équipe** : carPool
**Vélocité** : 20 points
**Milestone** : Phase 1 — MVP Validation
**Objectif** : Compléter le cycle de confiance — reviews bidirectionnels après chaque trip, gestion des litiges. À la fin de ce sprint, le MVP Phase 1 est complet et prêt pour les 50 premières transactions réelles.

**Prérequis** : Sprint 5 terminé — cycle complet de location fonctionnel

---

## User Stories

### CP-22 · US-15 — Système de reviews bidirectionnel post-trip
**Priorité** : High | **Estimate** : 5 pts

**En tant que** locataire et propriétaire,
**je veux** laisser un avis après chaque trip terminé,
**afin de** contribuer à la confiance sur la plateforme et aider les autres utilisateurs.

**Critères d'acceptation :**
- Notification de demande d'avis 2h après la clôture du trip (push + WhatsApp)
- Fenêtre de 14 jours pour laisser son avis
- Système de révélation simultanée : les deux avis publiés seulement quand les deux parties ont répondu ou à J+14
- Locataire note le propriétaire sur : état du véhicule, conformité annonce, communication, ponctualité
- Propriétaire note le locataire sur : soin du véhicule, ponctualité, communication, respect des règles
- Note globale de 1 à 5 étoiles + commentaire texte libre (max 500 caractères)
- Réponse possible à un avis reçu (une seule réponse, publique)
- Modération automatique (filtre injures) + signalement manuel
- Seuils : < 4.0 → avertissement ; < 3.5 → suspension temporaire
- Badge "Hôte de confiance" décerné à partir de 4.8 et 20 trips

**Dépendances** : CP-20 (trip clôturé)

---

### CP-28 · US-19 — Gestion des litiges post-trip
**Priorité** : Urgent | **Estimate** : 8 pts

**En tant que** propriétaire ou locataire,
**je veux** ouvrir un litige en cas de désaccord sur l'état du véhicule ou le déroulement du trip,
**afin d'** obtenir une résolution équitable avec l'aide de la plateforme.

**Critères d'acceptation :**
- Bouton "Ouvrir un litige" disponible dans les 24h après la clôture du trip
- Choix du motif : dommage non déclaré, km dépassement contesté, véhicule non conforme, propriétaire absent, retard locataire, autre
- Formulaire de soumission de preuves : photos, messages, description écrite (max 1000 caractères)
- L'autre partie est notifiée et a 48h pour soumettre ses preuves
- Un agent plateforme instruit le dossier (SLA : 48h ouvrées)
- Décision rendue avec justification écrite
- Application automatique : débit caution, remboursement selon décision
- Possibilité d'appel unique dans les 24h suivant la décision
- Tout le processus accessible via WhatsApp en parallèle de l'app
- Barème de dommages publié et accepté à l'inscription (référence pour les décisions)

**Dépendances** : CP-20 (check-out avec dommage signalé)

---

### CP-1 · [EPIC] Authentification & Compte — Backlog technique sprint 6
**Priorité** : Medium | **Estimate** : 3 pts (tâches techniques transverses)

Tâches techniques de stabilisation MVP :
- Gestion de la déconnexion et expiration de token (refresh token flow)
- Écran "Conditions d'utilisation & Barème de dommages" obligatoire à l'inscription (acceptation trackée en base)
- Deep links : partage d'une fiche véhicule via URL (ouvre l'app ou redirige vers store)
- Suppression de compte (RGPD) : données anonymisées, transactions conservées
- Écran FAQ in-app (questions fréquentes, consultable hors ligne)

**Dépendances** : aucune — tâches de stabilisation parallèles

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-22 | US-15 · Reviews bidirectionnels | 5 |
| CP-28 | US-19 · Gestion des litiges | 8 |
| — | Stabilisation technique MVP | 3 |
| | | |
| | **Total sprint** | **16 pts** |

> **Note** : Sprint allégé intentionnellement — c'est le sprint de finalisation du MVP. Le buffer est utilisé pour les bugs bloquants remontés lors des tests end-to-end des sprints précédents.

---

## Definition of Done
- [ ] Reviews envoyés et révélés simultanément — impossible de voir l'avis adverse avant de soumettre le sien
- [ ] Modération automatique filtre les injures (liste de termes, extensible)
- [ ] Litige ouvre correctement, notifie les deux parties, et bloque la libération de la caution
- [ ] Appel possible une seule fois — le système refuse un second appel
- [ ] Barème de dommages affiché à l'inscription et accepté (flag en base)
- [ ] Deep link fiche véhicule fonctionnel sur Android
- [ ] Suppression de compte anonymise les données sans supprimer les transactions
- [ ] Flux complet MVP testé de bout en bout : inscription → KYC → listing → recherche → réservation → paiement → check-in → check-out → review
- [ ] Zéro bug bloquant en prod avant lancement Phase 1

---

## 🎯 Fin de la Phase 1 — MVP

À la fin du Sprint 6, la plateforme est capable de gérer le cycle complet :

```
Inscription → KYC → Listing → Calendrier
    → Recherche → Fiche → Messagerie
        → Réservation → Paiement Mobile Money
            → Check-in → Trip → Check-out
                → Review → (Litige si besoin)
                    → Virement propriétaire
```

**KPI cible pour passer à la Phase 2** : 50 transactions propres, taux de litige < 5%
