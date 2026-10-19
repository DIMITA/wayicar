---
name: ux-ui-design-web
domain: metier
level: avance
project: carPool / WayiCar
description: Concevoir le frontend web Next.js de carPool en respectant le design system existant — dashboard host, interface touriste Phase 3. Basé sur web-dashboard.jsx et browser-window.jsx. Même palette Earth, même typographie, mêmes composants que l'app mobile. Breakpoints desktop-first (1440px référence), responsive jusqu'à 768px.
---

# UX/UI Design Web — carPool

## Périmètre

Le web couvre deux surfaces distinctes avec des objectifs différents :

**Dashboard host** (Phase 1) — interface de gestion pour les propriétaires qui gèrent leur flotte depuis un ordinateur. C'est une app dense, data-heavy, sidebar + main content. Référence : `web-dashboard.jsx`.

**Interface touriste** (Phase 3) — landing + recherche + fiche véhicule + tunnel de réservation. C'est une surface marketing-to-conversion, orientée SEO, bilingue FR/EN. Basée sur la même API NestJS que l'app Flutter.

---

## Tokens — mêmes que le mobile, pas de divergence

Le design system web utilise exactement les mêmes variables CSS définies dans `styles.css`. Aucune couleur, police ou espace supplémentaire sans modifier `styles.css` en amont.

```css
/* Rappel des tokens critiques pour le web */
--cp-cocoa:      #241712;  /* Fond sidebar, texte principal fort */
--cp-cocoa-3:    #5A3C32;  /* Labels, meta, texte secondaire */
--cp-paper:      #FBF6EC;  /* Fond de page principal */
--cp-cream:      #F4EBDD;  /* Fond champs, hover surfaces */
--cp-terra:      #C5532E;  /* CTA primaire, badge urgent */
--cp-ochre:      #D9923A;  /* Secondaire, warning */
--cp-mustard:    #E8B43A;  /* Accent, étoiles, highlights */
--cp-sage:       #5F7355;  /* Succès, trust, validation */
--cp-line:       rgba(36,23,18,0.10);
--cp-line-2:     rgba(36,23,18,0.18);
```

---

## Layout Dashboard Host — 1440px

Structure fixe définie dans `web-dashboard.jsx` :

```
┌──────────────────────────────────────────────────────────────┐
│ Sidebar 240px     │  Topbar                                  │
│ bg: cp-cocoa      │  bg: white, border-bottom: cp-line       │
│                   │  [Bonsoir Diatou] [⌘K search] [+ ajouter]│
│ [🔷 carPool HOST] │  [🔔3] [DF avatar]                       │
│                   ├──────────────────────────────────────────│
│ ▸ Tableau de bord │                                          │
│   Calendrier      │  [KPI ×4]  [Calendrier 1.5fr] [Demandes]│
│   Mes véhicules   │                                          │
│   Messages  [4]   │  [Performance véhicules]                 │
│   Paiements       │                                          │
│   Conducteurs     │  [Table derniers trips + export CSV]     │
│   Réglages        │                                          │
│                   │                                          │
│ [⚡ SUPERHÔTE]    │                                          │
└───────────────────┴──────────────────────────────────────────┘
```

### Sidebar — règles visuelles

```css
/* Sidebar : 240px fixe, fond cocoa, non scrollable */
sidebar {
  width: 240px;
  background: var(--cp-cocoa);
  color: var(--cp-cream);
  padding: 22px 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
}

/* Nav item */
.nav-item {
  padding: 11px 12px;
  border-radius: 10px;
  font-size: 13.5px;
  font-weight: 500;
  color: rgba(244, 235, 221, 0.7);
  display: flex;
  align-items: center;
  gap: 12px;
}
.nav-item.active {
  background: rgba(244, 235, 221, 0.08);
  color: var(--cp-cream);
  font-weight: 600;
}
.nav-item:hover:not(.active) {
  background: rgba(244, 235, 221, 0.04);
  color: rgba(244, 235, 221, 0.85);
}

/* Badge notification */
.nav-badge {
  background: var(--cp-terra);
  color: white;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 999px;
  font-weight: 700;
  margin-left: auto;
}
```

**Items de navigation** (dans l'ordre) :
1. Tableau de bord (`grid` icon)
2. Calendrier (`cal` icon)
3. Mes véhicules (`car` icon)
4. Messages (`msg` icon) — badge terra avec le nombre de non-lus
5. Paiements (`receipt` icon)
6. Conducteurs (`user` icon)
7. Réglages (`settings` icon)

**Encart Superhôte** (bas de sidebar) :
```css
.superhote-card {
  margin-top: auto;
  padding: 14px;
  border-radius: 14px;
  background: rgba(232, 180, 58, 0.12);
  border: 1px solid rgba(232, 180, 58, 0.25);
}
/* Titre : mustard, ⚡ icon + "SUPERHÔTE" Mono 11.5px bold */
/* Corps : cream 75% opacité, 11.5px, lineHeight 1.4 */
/* Texte : "Encore X trips ce mois pour réduire votre commission à 15%." */
```

### Topbar

```css
.topbar {
  padding: 14px 28px;
  border-bottom: 1px solid var(--cp-line);
  background: white;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
  height: 68px;
}
```

Contenu de la topbar (gauche → droite) :
- **Salutation** : sous-titre "Bonsoir," cocoa-3 13px + prénom Bricolage Grotesque 18px semibold
- **Barre de recherche** (max 360px, margin-left 28px) : fond cream, borderRadius 12, icône search cocoa-3, placeholder "Rechercher un trip, un conducteur…" 13px, shortcut `⌘K` en Mono
- **Bouton "Ajouter véhicule"** (margin-left auto) : cp-btn-ghost, padding 10px 16px, font-size 13px, icône plus
- **Cloche notifications** : rond 38px fond cream, icône bell — badge terra en position absolute top-right
- **Avatar utilisateur** : rond 38px fond ochre (ou initiales du nom), couleur white, font-weight 700

### KPI Cards (4 colonnes)

```css
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 14px;
}

.kpi-card {
  /* = cp-card */
  background: white;
  border-radius: 20px;
  border: 1px solid var(--cp-line);
  box-shadow: 0 1px 0 rgba(36,23,18,.03), 0 8px 24px rgba(36,23,18,.04);
  padding: 18px;
}
```

Structure interne d'une KPI card :
```
[Label]          ← Geist 12px, cocoa-3
[Valeur] [Unité] ← Bricolage Grotesque 30px bold / Geist 14px cocoa-3
[Delta]          ← Geist 11.5px, couleur variable (sage=hausse, cocoa-3=neutre, mustard=avis)
```

Les 4 KPIs du dashboard :
| Label | Valeur | Unité | Delta | Couleur delta |
|---|---|---|---|---|
| Revenus · mai | 342 800 | F | +18% | sage |
| Taux d'occupation | 67 | % | +4 pts | sage |
| Trips ce mois | 11 | — | 3 en cours | cocoa-3 |
| Note moyenne | 4.92 | ★ | 47 avis | mustard |

**Note** : la valeur et l'unité monétaire sont en Bricolage Grotesque. Les étoiles et pourcentages gardent la police display. Seuls les prix transactionnels (dans les tableaux et chips) passent en JetBrains Mono.

### Calendrier consolidé

```css
.calendar-card {
  /* cp-card, padding 20px */
  /* grid-column: span 1.5fr dans le two-column layout */
}

/* En-tête jours : L M M J V S D */
/* JetBrains Mono, 10px, cocoa-3, uppercase, letterSpacing .05em */

/* Cellule jour */
.cal-day {
  aspect-ratio: 1.4;
  border-radius: 8px;
  background: white;
  border: 1px solid var(--cp-line);
  padding: 6px;
}
.cal-day.today {
  background: var(--cp-cocoa);
  /* chiffre en mustard au lieu de cocoa */
}

/* Barre de réservation en bas de chaque cellule */
/* Pleine  (confirméd) : couleur du véhicule, height 4px, borderRadius 2px */
/* Pending : même couleur mais opacity .45 + repeating-linear-gradient diagonal */
/* Bloqué  : repeating-linear-gradient cocoa-3 / transparent */
```

**Couleurs véhicules** (cohérent avec le mobile et les notifications) :
```
Logan  → var(--cp-sage)   #5F7355
i10    → var(--cp-ochre)  #D9923A
RAV4   → var(--cp-terra)  #C5532E
```

La légende en bas du calendrier reprend ces couleurs + "En attente" (pattern diagonal) + "Bloqué" (hachures).

### Demandes en attente

```css
.request-card {
  /* cp-card, padding 18px */
  /* à droite du calendrier — 1fr */
}

/* En-tête : titre Bricolage 17px + chip terra avec le nombre */

/* Chaque demande */
.request-row {
  padding: 12px;
  border-radius: 12px;
  background: var(--cp-cream);
  display: flex;
  align-items: center;
  gap: 10px;
}
/* Avatar : 36px, fond cocoa, initiales white bold 12px */
/* Nom · Véhicule : 13px bold / 400 cocoa-3 */
/* Date · Prix : 11px cocoa-3, prix en Mono */
/* Badge URGENT : terra, white, 9.5px, 999px borderRadius */
/* Bouton ✓ : rond 30px fond cocoa, white, check icon */
```

### Performance véhicules

Barre de progression horizontale pour chaque véhicule :

```css
.progress-bar-bg {
  flex: 1;
  height: 5px;
  border-radius: 3px;
  background: var(--cp-cream-2);
  overflow: hidden;
}
.progress-bar-fill {
  height: 100%;
  border-radius: 3px;
  /* background = couleur du véhicule */
  /* width = taux d'occupation en % */
}
/* Pourcentage en JetBrains Mono 11px bold */
/* Revenus en JetBrains Mono 12px bold, text-align right */
```

L'illustration `CarIllustration` SVG est utilisée comme thumbnail véhicule (44px, fond cream, borderRadius 8) — `sedan` pour Logan, `mini` pour i10, `suv` pour RAV4.

### Table des derniers trips

```css
.trips-table {
  /* cp-card, padding 20px */
  /* grid 7 colonnes : 1.4fr 1.2fr 1fr 0.8fr 1fr 0.6fr 0.4fr */
}

/* En-tête colonnes */
/* JetBrains Mono, 11px, cocoa-3, uppercase, letterSpacing .05em */
/* Colonnes : Conducteur / Véhicule / Dates / Km / Montant / Note / → */

/* Lignes */
/* Conducteur : avatar 28px (couleur véhicule) + nom 13px */
/* Véhicule, Dates : cocoa-3 13px */
/* Km, Montant : JetBrains Mono 12px — Montant en bold */
/* Note : composant Rating (étoile mustard + valeur) */
/* → : chev_r icon cocoa-3 (lien vers détail du trip) */
/* Séparateur : border-bottom dashed cp-line */
```

**Bouton Export CSV** (top-right de la card) : cp-btn-ghost, padding 6px 12px, font-size 12px, icône download.

---

## Layout Interface Touriste — Phase 3

Surface publique, SEO-first, bilingue FR/EN. Largeur max 1280px, centré, marges latérales 40px. Pas de sidebar.

### Structure de page

```
┌────────────────────────────────────────────────────────────────┐
│  Navbar                                                        │
│  [🔷 carPool] [Recherche rapide] [FR|EN] [Connexion] [S'inscrire]│
├────────────────────────────────────────────────────────────────┤
│  Hero                                                          │
│  [Bricolage 56px] + [barre recherche grande]                   │
│  [PatternBar chevron terra en bas du hero]                     │
├────────────────────────────────────────────────────────────────┤
│  Résultats / Carte                                             │
│  [Filtres sidebar] [Liste véhicules] [Map]                     │
├────────────────────────────────────────────────────────────────┤
│  Footer                                                        │
│  [Logo] [Liens] [FR|EN] [© carPool 2026]                       │
└────────────────────────────────────────────────────────────────┘
```

### Navbar touriste

```css
.navbar {
  height: 64px;
  background: white;
  border-bottom: 1px solid var(--cp-line);
  display: flex;
  align-items: center;
  padding: 0 40px;
  gap: 24px;
  position: sticky;
  top: 0;
  z-index: 100;
}

/* Logo : CarPoolWordmark size 26 */
/* Barre de recherche centrale : fond cream, borderRadius 999px, padding 10px 18px */
/*   Contient : [📍 Dakar] [|] [22 mai] [|] [1 jour] [Chercher →] */
/* Switch langue : FR/EN — même pattern que l'onboarding mobile */
/* Connexion : ghost btn 40px */
/* S'inscrire : terra btn 40px */
```

### Hero

```css
.hero {
  padding: 80px 40px 60px;
  background: var(--cp-paper);
  max-width: 1280px;
  margin: 0 auto;
}

/* Titre : Bricolage Grotesque 56px weight 600, cocoa, lineHeight 1.05, letterSpacing -.02em */
/* "Louez une voiture" normal */
/* "en toute confiance." en terra */

/* Sous-titre : Geist 18px, cocoa-3, maxWidth 560px, marginTop 14px */

/* Barre de recherche hero (grande) */
.search-bar-hero {
  margin-top: 40px;
  background: white;
  border-radius: 20px;
  border: 1px solid var(--cp-line);
  box-shadow: 0 8px 32px rgba(36,23,18,0.08);
  padding: 8px;
  display: grid;
  grid-template-columns: 2fr 1fr 1fr auto;
  gap: 1px; /* séparateurs */
  max-width: 780px;
}
/* Chaque champ : fond transparent, padding 14px 18px, label Mono 10px cocoa-3 + valeur Geist 15px */
/* Bouton Chercher : terra, borderRadius 14px, padding 0 28px, height auto */

/* PatternBar terra chevron sous le hero, height 16px */
```

### Trust signals (sous le hero)

Trois badges horizontaux centrés — repris du langage des chips mobile :

```
[🔒 Paiement sécurisé FedaPay]  [✓ Identités vérifiées]  [⭐ 4.9 · 200+ avis]
```
Chips format `.cp-chip` — variants sage pour les deux premiers, mustard pour la note.

### Cards de résultats véhicule

```css
.vehicle-card {
  /* cp-card, borderRadius 20px */
  overflow: hidden;
  transition: box-shadow .15s, transform .15s;
  cursor: pointer;
}
.vehicle-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 16px 48px rgba(36,23,18,.10);
}

/* Photo : aspect-ratio 4/3, object-fit cover */
/* Sur la photo : chip cp-chip-sage "Instant Book" si applicable */
/*               chip cp-chip-mustard "Chauffeur dispo" si applicable */

/* Corps card */
.vehicle-card-body {
  padding: 14px 16px 16px;
}
/* Ligne 1 : Marque Modèle Année — Geist 15px bold */
/* Ligne 2 : Quartier · icônes équipements — Geist 13px cocoa-3 */
/* Ligne 3 : ⭐ note (Mono 13px) · Prix/jour (Bricolage 20px bold cocoa + Mono /jour cocoa-3) */
/* Bouton : terra pleine largeur 44px, marginTop 12px */
```

### Fiche véhicule

```css
/* Layout 2 colonnes : 1.4fr (galerie + infos) / 0.6fr (sticky booking card) */
/* Max-width 1280px, padding 40px */

.gallery {
  /* Image principale 4/3, borderRadius 16 */
  /* Grid de miniatures en bas : repeat(4, 1fr), gap 8px, height 80px */
}

/* Sticky booking card */
.booking-card {
  position: sticky;
  top: 84px; /* navbar + 20px */
  /* cp-card */
  padding: 24px;
  border-radius: 24px;
}
/* Prix : Bricolage 32px + Mono /jour cocoa-3 */
/* Sélecteurs dates : deux champs cp-field côte à côte */
/* Total estimé : tableau net (tarif + caution) en Mono */
/* CTA : terra pleine largeur 56px "Réserver" */
/* Note rassurante : "Caution non débitée · libérée après le trip" — Geist 12px sage */
```

---

## Composants web spécifiques

### Tableau de données (TripTable)

Utilisé pour les trips, les transactions, les conducteurs. Structure identique au dashboard.

```css
.data-table {
  width: 100%;
  border-collapse: collapse;
}
.data-table th {
  font-family: var(--cp-mono);
  font-size: 11px;
  color: var(--cp-cocoa-3);
  text-transform: uppercase;
  letter-spacing: .05em;
  padding: 0 8px 8px;
  border-bottom: 1px solid var(--cp-line);
  text-align: left;
}
.data-table td {
  padding: 12px 8px;
  font-size: 13px;
  border-bottom: 1px dashed var(--cp-line);
  vertical-align: middle;
}
/* Montants : JetBrains Mono 12px bold */
/* Dates    : JetBrains Mono 12px regular */
/* Noms     : Geist 13px */
```

### Avatar initial

```css
.avatar {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 13px;
  color: white;
  flex-shrink: 0;
}
/* Couleur fond = couleur du véhicule principal de l'utilisateur (sage/ochre/terra) */
/* ou ochre par défaut */
```

### Barre de recherche ⌘K (web)

```css
.search-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(36,23,18,0.4);
  backdrop-filter: blur(4px);
  z-index: 999;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 120px;
}
.search-modal {
  width: 560px;
  background: white;
  border-radius: 20px;
  box-shadow: 0 32px 80px rgba(36,23,18,.20);
  overflow: hidden;
}
.search-modal-input {
  /* cp-field en pleine largeur, pas de label, borderRadius 0, border none */
  /* padding 20px 24px, font-size 17px */
  border-bottom: 1px solid var(--cp-line);
}
/* Résultats : sections séparées (Trips récents / Conducteurs / Véhicules) */
/* Chaque résultat : 48px, hover fond cream, icône + texte principal + méta à droite */
```

### Badge statut réservation (web + mobile)

Cohérent entre le web et l'app mobile :

```css
/* Confirmée   */ .badge-confirmed { background: rgba(95,115,85,.12); color: var(--cp-sage-2); }
/* En attente  */ .badge-pending   { background: rgba(217,146,58,.12); color: #7A5000; }
/* En cours    */ .badge-live      { background: var(--cp-cocoa); color: var(--cp-mustard); }
/* Terminée    */ .badge-past      { background: var(--cp-cream-2); color: var(--cp-cocoa-3); }
/* Annulée     */ .badge-cancelled { background: rgba(176,65,31,.10); color: var(--cp-bad); }
/* Litige      */ .badge-dispute   { background: rgba(176,65,31,.15); color: var(--cp-bad); }
```

---

## Responsive — règles de dégradation

Le dashboard host est desktop-first. En dessous de 1024px l'accès web est redirigé vers l'app mobile. La surface touriste est responsive jusqu'à 768px.

### Dashboard — breakpoints

```css
/* ≥ 1440px : layout de référence */
/* 1024–1439px : sidebar réduite à 60px (icônes seulement, tooltip au hover) */
/* < 1024px : bannière "Utilisez l'app carPool pour gérer vos véhicules" */
@media (max-width: 1023px) {
  .dashboard-layout { display: none; }
  .mobile-redirect-banner { display: flex; }
}
```

### Surface touriste — breakpoints

```css
/* ≥ 1280px : layout 2 colonnes */
/* 768–1279px : layout 1 colonne, carte se déplace sous la liste */
/* < 768px : version mobile (redirige vers app) */
@media (max-width: 1279px) {
  .search-results { grid-template-columns: 1fr; }
  .booking-card { position: static; margin-top: 24px; }
}
@media (max-width: 767px) {
  .tourist-web { display: none; }
  .app-store-banner { display: flex; }
}
```

---

## Grille de spacing web

Cohérent avec les espacements mobiles, transposés en px pour le web.

| Token | Valeur | Usage |
|---|---|---|
| `space-xs` | 4px | Gap interne chips, séparateurs inline |
| `space-sm` | 8px | Gap entre éléments d'une row |
| `space-md` | 14px | Gap entre cards |
| `space-lg` | 20px | Padding interne cards |
| `space-xl` | 28px | Padding topbar/sidebar |
| `space-2xl` | 40px | Padding page, marges sections |
| `space-3xl` | 60-80px | Espacement sections hero |

---

## Checklist avant livraison d'une page web

```
Tokens :
- [ ] Palette Earth uniquement — aucune couleur hors design system
- [ ] Prix et données numériques en JetBrains Mono
- [ ] Titres et KPIs en Bricolage Grotesque
- [ ] Corps, labels, boutons en Geist
- [ ] Couleurs véhicules cohérentes (Logan=sage, i10=ochre, RAV4=terra)

Layout dashboard :
- [ ] Sidebar 240px fond cocoa — items nav avec états active/hover
- [ ] Topbar 68px fond white — barre ⌘K, avatar, badge notifs
- [ ] KPI grid 4 colonnes avec delta coloré
- [ ] Calendrier avec code couleur par véhicule + légende
- [ ] Tableau trips avec colonnes Mono

Layout touriste :
- [ ] Barre de recherche hero max 780px
- [ ] Cards véhicules hover state (translateY -2px)
- [ ] Sticky booking card sur fiche véhicule
- [ ] Trust signals visibles (paiement sécurisé, identités vérifiées, note)

Typographie :
- [ ] Titres h1 jamais en dessous de 36px sur desktop
- [ ] Labels tableau en Mono uppercase letterSpacing .05em
- [ ] Pas de texte en dessous de 12px (labels Mono minimum)

Interactivité :
- [ ] Hover states sur tous les éléments cliquables
- [ ] Focus visible (outline cocoa 2px) pour la navigation clavier
- [ ] Loading states sur les actions réseau (spinner terra)
- [ ] États vides (pas de trips, pas de demandes) avec illustration + CTA

SEO (surface touriste) :
- [ ] Balises meta title/description en FR et EN
- [ ] Images véhicules avec alt texte descriptif
- [ ] Structured data Schema.org pour les fiches véhicules
- [ ] Canonical URL par fiche véhicule (pour partage deep link)
```