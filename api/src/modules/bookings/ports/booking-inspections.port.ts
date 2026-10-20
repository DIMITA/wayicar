import { Injectable } from '@nestjs/common';

export type InspectionPhase = 'CHECK_IN' | 'CHECK_OUT';

/**
 * Port vers les états des lieux détaillés (MFC-08) : photos guidées, horodatage, géolocalisation,
 * comparaison automatique. MFC-05E ne relève ici que kilométrage, carburant et réserves.
 */
export abstract class BookingInspections {
  /** Les éléments obligatoires de l'état des lieux sont réunis (MFC-05E §12). */
  abstract isComplete(bookingId: string, phase: InspectionPhase): Promise<boolean>;
}

/** En attendant MFC-08 : aucun état des lieux photo n'est exigé, les relevés suffisent. */
@Injectable()
export class ReadingsOnlyInspections extends BookingInspections {
  isComplete(): Promise<boolean> {
    return Promise.resolve(true);
  }
}
