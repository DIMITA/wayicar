# API MFC-04 · Recherche et catalogue

Contrat pour l'application mobile et le futur site web. Sauf mention `Public`, toutes les routes exigent `Authorization: Bearer <accessToken>`.
Format d'erreur commun : `{ statusCode, code, message, details? }`. `message` est en français, prêt à afficher.
Montants : entiers en XOF (`currency: "XOF"`), à afficher « 35 000 FCFA ». Instants : ISO 8601 UTC (`2026-11-02T09:00:00.000Z`).

Les routes `/search/…` sont publiques : un visiteur cherche, filtre, consulte la carte et compare sans compte. `GET /search/vehicles` reconnaît aussi l'utilisateur s'il envoie son jeton (`Optional auth`) : l'historique est alors enregistré et `favorite` est renseigné. Un jeton expiré ou invalide n'empêche pas la recherche : elle devient anonyme.

## Ce qu'est un véhicule « disponible »

Un résultat est toujours un véhicule réservable, au sens de MFC-03 :

- annonce `PUBLISHED` (les annonces suspendues, archivées, supprimées, en brouillon ou en validation n'apparaissent jamais) ;
- documents obligatoires (`vehicles.requiredDocuments`) validés et en cours de validité ;
- propriétaire au KYC `VERIFIED` et au compte actif ;
- calendrier libre sur la période : ni réservation, ni blocage, ni maintenance non close. Sans dates, le calendrier est évalué à l'instant présent ;
- avec des dates : durée comprise entre `minRentalDays` et `maxRentalDays` du véhicule.

Une annonce suspendue ou archivée disparaît immédiatement : rien n'est mis en cache côté serveur. L'app garde les derniers résultats pour le mode hors ligne (RG-SRCH-03) et affiche leur fraîcheur.

## Position publique (MFC-04D §6)

Les coordonnées exactes et l'adresse ne sont **jamais** renvoyées. La position publique (`location.approximate`, points de la carte) est la position exacte calée sur une grille de 0,001° (≈ 110 m, `search.publicLocationGridDegrees`), arrondie à 6 décimales. Le rayon, la zone de carte, la distance et le tri par distance portent sur cette position publique : faire varier le rayon ou la zone ne permet pas de retrouver l'adresse. Plusieurs véhicules d'un même quartier peuvent donc partager le même point : regrouper les marqueurs (clustering) côté app.

## MFC-04A / 04B / 04C · Recherche, filtres, catalogue

### `GET /search/vehicles` (Public, Optional auth)

Paramètres de requête, tous facultatifs sauf le lieu. Les listes s'écrivent séparées par des virgules (`categories=SUV,SEDAN`).

| Paramètre | Type | Effet |
|---|---|---|
| `latitude`, `longitude` | nombres | Position de l'utilisateur ou adresse géocodée par l'app. Les deux ou aucun |
| `radiusKm` | nombre ≥ 0,5 | Rayon autour de la position. Défaut 15, maximum 100 (`422 SEARCH_RADIUS_TOO_LARGE`) |
| `minLatitude`, `minLongitude`, `maxLatitude`, `maxLongitude` | nombres | Zone visible de la carte (synchronisation carte ↔ liste). Les quatre ou aucun. Remplace le rayon ; la position sert alors seulement à la distance |
| `city` | texte | Ville, sans tenir compte de la casse. Se combine avec les autres critères |
| `countryCode` | `BJ`… | Pays du véhicule |
| `startAt`, `endAt` | instants ISO | Période de location. Les deux ou aucun |
| `minPrice`, `maxPrice` | entiers XOF | Prix journalier de base |
| `categories` | codes | Parmi `vehicles.categories` (`/vehicles/catalog`) |
| `brand`, `model` | texte | Égalité sans tenir compte de la casse |
| `transmissions` | `MANUAL`, `AUTOMATIC` | |
| `energies` | `PETROL`, `DIESEL`, `HYBRID`, `ELECTRIC`, `LPG` | |
| `minSeats` | entier | Places minimum |
| `minIncludedKmPerDay` | entier | Kilométrage inclus minimum par jour ; un kilométrage illimité passe toujours |
| `minRating`, `minReviews` | nombre, entier | Note moyenne (0 à 5) et nombre d'avis minimum (MFC-10, voir plus bas) |
| `equipment` | codes | Tous les équipements demandés doivent être présents |
| `instantBooking` | `true` / `false` | Réservation instantanée |
| `delivery` | `true` / `false` | Livraison disponible (WF-35) |
| `sort` | `RELEVANCE` (défaut), `PRICE_ASC`, `PRICE_DESC`, `DISTANCE`, `RATING`, `NEWEST` | `DISTANCE` exige `latitude`/`longitude` |
| `page`, `pageSize` | entiers ≥ 1 | Pagination par numéro de page. `pageSize` : 20 par défaut, plafonné à 50. `page × pageSize` ≤ 1 000 |

Un lieu est obligatoire : position, zone de carte ou ville (`422 SEARCH_LOCATION_REQUIRED`). La géolocalisation n'est demandée qu'avec le consentement de l'utilisateur, côté app ; s'il refuse, proposer la saisie d'une ville.
Tous les filtres se combinent ; le tri s'applique aux résultats filtrés. Un paramètre inconnu (par ex. `freeCancellation`, `delivery`) répond `400 VALIDATION_FAILED`.

Pagination : par page plutôt que par curseur, car les tris par distance et pertinence portent sur des valeurs calculées. Pour le défilement infini, demander `page + 1` tant que `page × pageSize < total`. Une annonce publiée entre deux pages peut décaler les résultats d'un cran : dédoublonner par `id` côté app.

Réponse `200` :

```json
{
  "page": 1, "pageSize": 20, "total": 37, "radiusKm": 15,
  "results": [{
    "id": "uuid", "brand": "Toyota", "model": "Corolla", "year": 2019,
    "category": "SEDAN", "transmission": "AUTOMATIC", "energy": "PETROL", "seats": 5,
    "equipment": ["AIR_CONDITIONING", "GPS"],
    "mainPhotoUrl": "http://…/files/…jpg",
    "location": { "countryCode": "BJ", "city": "Cotonou", "locationLabel": "Fidjrossè",
                  "approximate": { "latitude": 6.35, "longitude": 2.38 } },
    "distanceKm": 1.4,
    "pricing": { "currency": "XOF", "dailyPrice": 35000,
                 "period": { "days": 3, "totalAmount": 94500, "includedKm": 600 } },
    "includedKmPerDay": 200, "instantBooking": false, "delivery": false,
    "rating": { "average": 4.6, "count": 9 },
    "badges": ["NEW", "PROMOTION"],
    "favorite": true,
    "publishedAt": "…"
  }],
  "alternatives": null
}
```

- `distanceKm` : `null` sans position ; arrondi au dixième, calculé depuis la position publique.
- `pricing.period` : `null` sans dates. Sinon total du devis de MFC-03E (prix saisonniers, promotion, réduction longue durée ; sans option, frais de service ni caution). C'est le même calcul que `GET /vehicles/:id/quote`.
- `rating.average` : `null` tant qu'il n'y a pas d'avis.
- `badges` : `NEW` (publiée depuis 30 jours au plus), `INSTANT_BOOKING`, `PROMOTION` (une promotion couvre l'un des jours demandés, ou aujourd'hui sans dates).
- `favorite` : `null` pour un visiteur.
- `alternatives` : si `total = 0` en page 1 d'une recherche par rayon, `{ "reason": "WIDER_AREA", "radiusKm": 100, "results": [ … 5 cartes au plus ] }` ; `null` sinon (y compris si l'élargissement ne trouve rien).

Ouvrir la fiche d'un résultat : `GET /vehicles/:id` (MFC-03G), qui renvoie désormais aussi `rating: { average, count }`.

#### Pertinence (tri par défaut)

Score transparent, somme pondérée de signaux entre 0 et 1, poids dans `search.relevanceWeights` :

| Signal | Valeur | Poids par défaut |
|---|---|---|
| Proximité | `1 − distance / rayon` (0 sans rayon) | 0,5 |
| Note | `note moyenne / 5` (0 sans avis) | 0,3 |
| Réservation instantanée | 1 ou 0 | 0,1 |
| Nouveauté | 1 si publiée depuis 30 jours au plus | 0,1 |

Égalités départagées par identifiant, pour un ordre stable d'une page à l'autre.

### `GET /search/vehicles/facets` (Public)

Mêmes paramètres que la recherche (pagination et tri ignorés). Nombre de résultats par valeur de filtre : chaque compteur applique tous les autres filtres, pas le sien, et correspond donc au nombre de résultats qu'obtiendrait l'utilisateur en cochant cette valeur.

```json
{
  "categories": { "ECONOMY": 1, "SEDAN": 1, "SUV": 2 },
  "energies": { "DIESEL": 1, "HYBRID": 1 },
  "transmissions": { "AUTOMATIC": 1, "MANUAL": 1 },
  "instantBooking": { "true": 1, "false": 1 }
}
```

Les valeurs sans résultat sont absentes.

### Filtres sauvegardés (MFC-04B)

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| GET | `/me/saved-searches` | — | `200` `[{ id, name, criteria, createdAt }]`, plus récentes d'abord |
| POST | `/me/saved-searches` | `{ "name": "SUV pas chers", "criteria": { "city": "Cotonou", "categories": ["SUV"], "maxPrice": 48000 } }` | `201` recherche sauvegardée. `criteria` : paramètres de `GET /search/vehicles` hors pagination, en JSON (listes en tableaux). Ils sont validés comme une recherche (mêmes erreurs `422`) |
| DELETE | `/me/saved-searches/:id` | — | `204` ; `404 SAVED_SEARCH_NOT_FOUND` |

Au plus 20 par utilisateur (`422 SAVED_SEARCHES_LIMIT_REACHED`). Rejouer : passer `criteria` à `GET /search/vehicles`. Des dates passées sont refusées à ce moment-là (`422 PERIOD_IN_PAST`) : proposer de les modifier.

### Historique des recherches (MFC-04A)

Enregistré automatiquement pour un utilisateur connecté, à chaque recherche en page 1. Une recherche identique remonte en tête au lieu de créer une ligne. 10 dernières conservées.

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/me/search-history` | `200` `[{ id, criteria, searchedAt }]`, plus récentes d'abord |
| DELETE | `/me/search-history` | `204`, efface tout |

## MFC-04D · Carte

### `GET /search/vehicles/map` (Public)

Mêmes critères que la recherche. En pratique : la zone visible (`minLatitude`…`maxLongitude`, 2° de côté au plus, sinon `422 MAP_AREA_TOO_LARGE`), plus les filtres actifs. Recharger à chaque déplacement de la carte, et relancer `GET /search/vehicles` avec la même zone pour synchroniser la liste.

```json
{ "total": 1, "truncated": false,
  "points": [{ "id": "uuid", "latitude": 6.35, "longitude": 2.38, "dailyPrice": 35000 }] }
```

500 points au plus (`search.mapMaxPoints`), les moins chers d'abord ; `truncated: true` invite à zoomer. Toucher un marqueur ouvre `GET /vehicles/:id`.
Fournisseur de carte libre (Google Maps, Mapbox, OpenStreetMap) : l'API ne renvoie que des coordonnées WGS 84.

## MFC-04E · Comparaison

### `GET /search/compare?ids=uuid,uuid[,…]&startAt=…&endAt=…&latitude=…&longitude=…` (Public)

De 2 à 4 véhicules (`search.maxCompared`) ; l'ordre de `ids` est conservé. Dates et position facultatives. La liste de comparaison elle-même vit dans l'app (visiteurs compris) : l'API calcule le comparatif.

```json
{
  "period": { "startAt": "…", "endAt": "…", "days": 3 },
  "items": [
    { "id": "uuid", "listed": true, "bookable": true, "unavailableReasons": [],
      "quote": { "…": "devis MFC-03E complet" }, "distanceKm": 0,
      "vehicle": { "…": "fiche publique, identique à GET /vehicles/:id" } },
    { "id": "uuid", "listed": true, "bookable": false, "unavailableReasons": ["BLOCKED"],
      "quote": { "…": "…" }, "distanceKm": 3.1, "vehicle": { "…": "…" } },
    { "id": "uuid", "listed": false, "bookable": false, "vehicle": null }
  ],
  "differences": ["dailyPrice", "totalAmount", "model", "category", "distanceKm"]
}
```

- Un véhicule indisponible sur la période reste comparé, `bookable: false` avec ses motifs (`BOOKED`, `BLOCKED`, `MAINTENANCE`, `VEHICLE_SUSPENDED`, `DOCUMENTS_EXPIRED`, `OWNER_NOT_VERIFIED`…). Une durée hors bornes donne `quote: null` et `unavailableReasons: ["RENTAL_DURATION_OUT_OF_RANGE"]`.
- Un véhicule qui n'est plus en ligne (ou un identifiant inconnu) : `listed: false`, sans données. Afficher « Ce véhicule n'est plus disponible » et proposer de le retirer.
- `differences` : critères dont la valeur diffère entre les véhicules en ligne, à mettre en évidence. Codes : `dailyPrice`, `totalAmount`, `brand`, `model`, `year`, `category`, `transmission`, `energy`, `evRangeKm`, `seats`, `trunkLitres`, `includedKmPerDay`, `equipment`, `options`, `city`, `distanceKm`, `ratingAverage`, `ratingCount`, `instantBooking`.
- Sans dates : `quote: null`, `bookable` selon l'état de l'annonce seulement.

## MFC-04F · Favoris

Associés au compte : synchronisés entre appareils. Ajout et retrait idempotents (rejouables depuis la file d'attente hors ligne). Les favoris temporaires d'un visiteur restent dans l'app, à envoyer après connexion.

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/me/favorites` | `200` liste, ajout le plus récent d'abord (voir ci-dessous) |
| GET | `/me/favorites/ids` | `200` `["uuid", …]` : pour afficher le cœur sans charger la liste |
| PUT | `/me/favorites/:vehicleId` | `200` `{ vehicleId, addedAt }`, même si déjà en favori. `404 VEHICLE_NOT_FOUND` si l'annonce n'est pas en ligne ; `422 FAVORITES_LIMIT_REACHED` au-delà de 200 |
| DELETE | `/me/favorites/:vehicleId` | `204`, même s'il n'était pas en favori |

```json
[{
  "vehicleId": "uuid", "addedAt": "…", "status": "AVAILABLE",
  "vehicle": { "id": "uuid", "brand": "Toyota", "model": "Corolla", "year": 2019, "mainPhotoUrl": "…",
               "location": { "countryCode": "BJ", "city": "Cotonou", "locationLabel": "Fidjrossè" },
               "pricing": { "currency": "XOF", "dailyPrice": 35000 },
               "rating": { "average": null, "count": 0 } }
}]
```

`status` : `AVAILABLE` (réservable maintenant), `RESERVED` (loué en ce moment), `SUSPENDED` (annonce suspendue), `UNAVAILABLE` (maintenance, documents expirés, propriétaire non vérifié, annonce hors ligne). Les véhicules archivés ou supprimés disparaissent automatiquement de la liste ; la suppression définitive efface le favori.

## Erreurs

| HTTP | `code` | `message` |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Messages des champs (paramètre inconnu, format invalide) |
| 401 | `AUTH_REQUIRED` | Routes `/me/…` sans jeton |
| 404 | `VEHICLE_NOT_FOUND` / `SAVED_SEARCH_NOT_FOUND` | « Véhicule introuvable. » / « Recherche sauvegardée introuvable. » |
| 422 | `SEARCH_LOCATION_REQUIRED` | « Indiquez une ville ou une adresse, ou autorisez la géolocalisation, pour lancer la recherche. » |
| 422 | `SEARCH_COORDINATES_INCOMPLETE` | « Position incomplète : indiquez la latitude et la longitude. » |
| 422 | `SEARCH_RADIUS_TOO_LARGE` | « Le rayon de recherche ne peut pas dépasser 100 km. » `details.maxRadiusKm` |
| 422 | `MAP_AREA_INVALID` / `MAP_AREA_TOO_LARGE` | « La zone de la carte est invalide. Déplacez la carte puis réessayez. » / « La zone affichée est trop étendue. Zoomez sur la carte pour voir les véhicules. » |
| 422 | `SEARCH_DATES_INCOMPLETE` | « Indiquez une date de début et une date de fin. » |
| 422 | `PERIOD_INVALID` / `PERIOD_IN_PAST` / `PERIOD_TOO_FAR` | « La date de fin doit être postérieure à la date de début. » / « La date de début est déjà passée. Choisissez une date à venir. » (15 min de tolérance) / « Les réservations s'ouvrent 365 jours à l'avance au maximum… » |
| 422 | `PRICE_RANGE_INVALID` | « Le prix minimum doit être inférieur ou égal au prix maximum. » |
| 422 | `SEARCH_FILTER_UNAVAILABLE` | « Un des filtres choisis n'est pas disponible. Réinitialisez les filtres. » `details: { filter, unknown }` |
| 422 | `SEARCH_SORT_REQUIRES_POSITION` | « Le tri par distance nécessite votre position… » |
| 422 | `SEARCH_PAGE_TOO_FAR` | « Affinez votre recherche avec des filtres pour voir plus de résultats. » |
| 422 | `COMPARE_COUNT_INVALID` / `COMPARE_LIMIT_REACHED` | « Choisissez de 2 à 4 véhicules à comparer. » / « Vous comparez déjà 4 véhicules. Retirez-en un pour en ajouter un autre. » |
| 422 | `FAVORITES_LIMIT_REACHED` / `SAVED_SEARCHES_LIMIT_REACHED` | Plafond atteint, `details.max` |

Pas de notification serveur dans ce module : « aucun résultat », « limite atteinte », « ajouté aux favoris » sont des messages d'interface.

## Pour les autres modules

- **MFC-05 (réservation)** : livré. `BookedVehicles` est implémenté par `BookingsCoreModule` : une requête par recherche sur les réservations qui occupent `[startAt, endAt[` (demande en attente, paiement attendu, confirmée, en cours, prolongation en attente ; une échéance dépassée ne bloque plus). Reste à faire : le compteur de réservations pour le tri « Popularité ».
- **MFC-10 (avis)** : tenir à jour `vehicles.ratingAverage` (numeric 3,2, `null` sans avis) et `vehicles.ratingCount` à chaque avis validé (BR-06). Recherche, catalogue, fiche et comparateur les lisent déjà. Badge « Super Hôte » à ajouter dans `listingBadges`.

## Paramètres (MFC-16, valeurs par défaut à confirmer)

| Clé | Défaut |
|---|---|
| `search.defaultRadiusKm` / `search.maxRadiusKm` | 15 / 100 km |
| `search.defaultPageSize` / `search.maxPageSize` | 20 / 50 |
| `search.maxResultWindow` | 1 000 résultats |
| `search.pastStartToleranceMinutes` | 15 |
| `search.publicLocationGridDegrees` | 0,001° (≈ 110 m) |
| `search.newListingDays` | 30 |
| `search.relevanceWeights` | proximité 0,5, note 0,3, instantané 0,1, nouveauté 0,1 |
| `search.alternativesCount` | 5 |
| `search.mapMaxPoints` / `search.mapMaxSpanDegrees` | 500 / 2° |
| `search.maxCompared` | 4 (MFC-04E §6) |
| `search.maxFavorites` / `search.maxSavedSearches` / `search.historySize` | 200 / 20 / 10 |
| `vehicles.calendarHorizonDays` | 365 (début de période au plus tard) |
