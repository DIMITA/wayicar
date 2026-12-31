import { HttpStatus } from '@nestjs/common';
import { conflict, DomainError } from '../../common/errors/domain-error';

export const operationOnHold = () =>
  new DomainError(
    'COMPLIANCE_HOLD',
    'Cette opération demande une vérification par notre équipe. Contactez le support pour la débloquer.',
    HttpStatus.CONFLICT,
  );

export const alertNotFound = () =>
  new DomainError('COMPLIANCE_ALERT_NOT_FOUND', 'Alerte introuvable.', HttpStatus.NOT_FOUND);

export const alertTransitionForbidden = () =>
  conflict('COMPLIANCE_TRANSITION_FORBIDDEN', 'Ce changement de statut n’est pas possible.');

export const alertDecisionRequired = () =>
  new DomainError(
    'COMPLIANCE_DECISION_REQUIRED',
    'Indiquez la décision qui clôt l’alerte.',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );
