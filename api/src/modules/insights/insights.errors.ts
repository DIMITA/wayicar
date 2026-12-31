import { HttpStatus } from '@nestjs/common';
import { conflict, DomainError, notFound, tooManyRequests } from '../../common/errors/domain-error';

export const periodInvalid = (maxDays: number) =>
  new DomainError(
    'STATS_PERIOD_INVALID',
    `Choisissez une période de ${maxDays} jours au plus, dans l’ordre des dates.`,
  );
export const adviceOutdated = () =>
  conflict('ADVICE_OUTDATED', 'Ce conseil n’est plus d’actualité. Actualisez la liste.');
export const adviceWithoutAction = () =>
  conflict('ADVICE_NOT_APPLICABLE', 'Ce conseil se suit à la main : il ne change aucun réglage.');
export const priceNotSet = () =>
  conflict('PRICE_NOT_SET', 'Indiquez d’abord un prix par jour pour ce véhicule.');
export const reportNotFound = () => notFound('REPORT_NOT_FOUND', 'Rapport introuvable.');
export const reportExpired = () =>
  new DomainError(
    'REPORT_EXPIRED',
    'Ce rapport n’est plus disponible. Préparez-en un nouveau.',
    HttpStatus.GONE,
  );
export const tooManyReports = () =>
  tooManyRequests('REPORT_TOO_MANY', 'Trop de rapports aujourd’hui. Réessayez demain.');
export const scheduleNotFound = () =>
  notFound('REPORT_SCHEDULE_NOT_FOUND', 'Envoi programmé introuvable.');
export const tooManySchedules = () =>
  conflict('REPORT_SCHEDULE_LIMIT', 'Vous avez atteint le nombre d’envois programmés possible.');
