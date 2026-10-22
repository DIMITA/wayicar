import { BookingStatus } from './booking-status';

const HOUR_MS = 3_600_000;

/** Pré-requis d'une remise ou d'une restitution, affichés par l'app avant la tentative. */
export interface HandoverRequirement {
  code: 'CHECK_IN_WINDOW_OPEN' | 'CONTRACT_SIGNED' | 'INSPECTION_COMPLETE';
  met: boolean;
  message: string;
  /** Moment où le pré-requis sera rempli, quand il ne dépend que du temps. */
  availableAt?: Date;
  /** Éléments de l'état des lieux encore manquants (MFC-08A §6). */
  missing?: string[];
}

/**
 * Mêmes règles que le check-in lui-même (MFC-05E, MFC-05F) : fenêtre ouverte avant le départ,
 * contrat et avenants signés par les deux parties, état des lieux complet. null hors CONFIRMED.
 */
export function checkInRequirements(input: {
  status: BookingStatus;
  startAt: Date;
  now: Date;
  opensHoursBefore: number;
  contractSigned: boolean;
  missingInspectionItems: string[];
}): HandoverRequirement[] | null {
  if (input.status !== BookingStatus.Confirmed) return null;
  const opensAt = new Date(input.startAt.getTime() - input.opensHoursBefore * HOUR_MS);
  return [
    {
      code: 'CHECK_IN_WINDOW_OPEN',
      met: input.now.getTime() >= opensAt.getTime(),
      availableAt: opensAt,
      message: `Le check-in ouvre ${input.opensHoursBefore} h avant le départ.`,
    },
    {
      code: 'CONTRACT_SIGNED',
      met: input.contractSigned,
      message: 'Le contrat et ses avenants doivent être signés par les deux parties.',
    },
    inspection(input.missingInspectionItems, 'L’état des lieux de départ doit être complet.'),
  ];
}

export function checkOutRequirements(input: {
  status: BookingStatus;
  missingInspectionItems: string[];
}): HandoverRequirement[] | null {
  if (input.status !== BookingStatus.InProgress) return null;
  return [
    inspection(input.missingInspectionItems, 'L’état des lieux de retour doit être complet.'),
  ];
}

const inspection = (missing: string[], message: string): HandoverRequirement => ({
  code: 'INSPECTION_COMPLETE',
  met: missing.length === 0,
  message,
  missing,
});
