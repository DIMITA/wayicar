# Sprint 5 — Check-in / Check-out & Tableau de Bord Host
**Dates** : 29 juin – 05 juillet 2026
**Équipe** : carPool
**Vélocité** : 20 points
**Milestone** : Phase 1 — MVP Validation
**Objectif** : Documenter l'état du véhicule à la remise et à la restitution par photos guidées. Clôturer un trip proprement. Donner au propriétaire un tableau de bord de ses revenus. À la fin du sprint, le cycle complet d'une location est fonctionnel de bout en bout.

**Prérequis** : Sprint 4 terminé — réservation et paiement opérationnels

---

## User Stories

### CP-19 · US-13 — Check-in : état du véhicule à la remise
**Priorité** : Urgent | **Estimate** : 8 pts

**En tant que** locataire et propriétaire,
**je veux** documenter l'état du véhicule à la remise par photos guidées,
**afin d'** avoir une preuve horodatée de l'état initial en cas de litige.

**Critères d'acceptation :**
- Flow déclenché uniquement après confirmation de réservation, dans la fenêtre de remise (±30 min)
- Overlay caméra guidé : 6 angles obligatoires (avant, arrière, côté gauche, côté droit, intérieur avant, tableau de bord)
- Saisie du kilométrage de départ (photo du compteur obligatoire)
- Saisie du niveau de carburant (jauge visuelle ou photo)
- Annotation possible sur les photos (cercle rouge sur une rayure existante)
- Confirmation des deux parties in-app (bouton "Je confirme l'état")
- Si une partie ne confirme pas dans les 30 min → alerte + possibilité de contacter le support
- Toutes les photos sont timestampées et géolocalisées côté serveur
- Trip démarre officiellement après double confirmation
- Récapitulatif check-in envoyé par WhatsApp aux deux parties

**Dépendances** : CP-17 (réservation confirmée et payée)

---

### CP-20 · US-14 — Check-out : restitution et clôture du trip
**Priorité** : Urgent | **Estimate** : 8 pts

**En tant que** locataire et propriétaire,
**je veux** documenter l'état du véhicule à la restitution et clôturer le trip,
**afin de** constater les éventuels dommages et libérer la caution.

**Critères d'acceptation :**
- Même flow photos que le check-in (6 angles + compteur + carburant)
- Comparaison visuelle côte-à-côte check-in vs check-out pour chaque angle
- Calcul automatique des km supplémentaires (km retour - km départ - km inclus)
- Si km supp > 0 → surcoût calculé et affiché pour validation
- Si carburant manquant → frais de carburant calculés selon barème
- Si aucun dommage → les deux parties confirment → caution libérée sous 24-48h
- Si dommage → bouton "Signaler un dommage" → déclenchement flow litige
- Trip clôturé officiellement après double confirmation
- Virement propriétaire déclenché dans les 24h suivant la clôture sans litige
- Notification de libération de caution envoyée au locataire

**Dépendances** : CP-19 (check-in obligatoire avant check-out)

---

### CP-27 · US-18 — Tableau de bord revenus et performances (host)
**Priorité** : High | **Estimate** : 5 pts

**En tant que** propriétaire,
**je veux** accéder à un tableau de bord de mes revenus et performances,
**afin de** suivre mon activité et optimiser mes annonces.

**Critères d'acceptation :**
- Revenus du mois en cours vs mois précédent (variation % et montant absolu)
- Nombre de trips complétés, en cours, à venir
- Taux d'occupation (% des jours disponibles réservés)
- Calendrier des réservations à venir (vue 30 jours)
- Historique des transactions : montant brut, commission plateforme, montant net
- Note moyenne et évolution
- Taux de réponse et délai moyen de réponse
- Alertes : demandes en attente, avis sans réponse, calendrier non mis à jour depuis 30 jours
- Données disponibles hors ligne (cache Hive 24h)
- Export CSV des transactions mensuel

**Dépendances** : CP-20 (au moins un trip clôturé pour afficher des données)

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-19 | US-13 · Check-in remise | 8 |
| CP-20 | US-14 · Check-out restitution | 8 |
| CP-27 | US-18 · Dashboard host | 5 |
| | | |
| | **Total sprint** | **21 pts** |

---

## Definition of Done
- [ ] Check-in complet : 6 photos guidées + double confirmation + timestamp serveur
- [ ] Check-out complet : comparaison check-in/check-out côte à côte fonctionnelle
- [ ] Calcul km supplémentaires automatique et précis
- [ ] Libération de caution déclenchée automatiquement après check-out sans litige
- [ ] Virement propriétaire déclenché côté backend (simulé en sandbox en phase 1)
- [ ] Dashboard host affiche les données réelles d'un trip de bout en bout
- [ ] Export CSV généré correctement avec tous les champs financiers
- [ ] Flux complet testé : réservation → paiement → check-in → check-out → virement
