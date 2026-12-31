import { Injectable } from '@nestjs/common';

export interface ScreenedPerson {
  userId: string;
  fullName: string;
}

/**
 * Listes de sanctions et personnes politiquement exposées (MFC-06H §4). Un fournisseur externe s'y
 * branchera ; il lève en cas de panne.
 */
export abstract class SanctionsScreening {
  abstract isListed(person: ScreenedPerson): Promise<boolean>;
}

/** Aucun fournisseur choisi : personne n'est reconnu. */
@Injectable()
export class NoSanctionsScreening extends SanctionsScreening {
  isListed(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
