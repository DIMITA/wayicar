import { HttpStatus, Injectable } from '@nestjs/common';
import { DomainError } from '../../common/errors/domain-error';

export interface TrackerPosition {
  latitude: number;
  longitude: number;
  recordedAt: Date;
}

/** Fournisseur de boîtiers. Aucun n'est choisi (D-104) : seule cette interface est codée. */
export abstract class TrackerProvider {
  abstract locate(deviceId: string): Promise<TrackerPosition | null>;
}

@Injectable()
export class NoTrackerProvider extends TrackerProvider {
  locate(): Promise<never> {
    return Promise.reject(
      new DomainError(
        'TRACKER_PROVIDER_UNAVAILABLE',
        'Le suivi de position n’est pas encore disponible.',
        HttpStatus.SERVICE_UNAVAILABLE,
      ),
    );
  }
}
