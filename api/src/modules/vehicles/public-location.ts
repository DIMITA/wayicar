/**
 * Position publique d'un véhicule (MFC-04D §6, D-019) : la position exacte calée sur la grille
 * `search.publicLocationGridDegrees` (paramètre SQL `:grid`). Partagée par la recherche et la
 * fiche publique, pour un arrondi identique ; les coordonnées exactes ne sortent jamais.
 */
export const snappedLocation = (alias: string) =>
  `ST_SnapToGrid(${alias}.location::geometry, :grid)`;

/** Coordonnée publique arrondie : le calage sur la grille laisse des décimales parasites. */
export const publicCoordinate = (alias: string, axis: 'X' | 'Y') =>
  `ROUND(ST_${axis}(${snappedLocation(alias)})::numeric, 6)`;
