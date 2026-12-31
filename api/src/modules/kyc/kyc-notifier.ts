import { Injectable } from '@nestjs/common';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { KycTransition, KycRejectionReason, publicRejection } from './domain/kyc-dossier';
import { KycStatus } from './domain/kyc-status';

const S = KycStatus;
const T = NotificationTemplate;

function templateFor({ from, to }: KycTransition, rejected: boolean): NotificationTemplate | null {
  // Statut inchangé : décision sur une pièce ajoutée par un compte vérifié.
  if (from === to) return rejected ? T.KycDocumentRejected : T.KycDocumentAccepted;
  const fromAppeal = from === S.AppealPending;
  switch (to) {
    case S.ManualReview:
      return T.KycSubmitted;
    case S.InfoRequired:
      return T.KycInfoRequired;
    case S.Verified:
      if (fromAppeal) return T.KycAppealAccepted;
      return from === S.Suspended ? T.KycReactivated : T.KycVerified;
    case S.Rejected:
      return fromAppeal ? T.KycAppealRejected : T.KycRejected;
    case S.RejectedFinal:
      return fromAppeal ? T.KycAppealRejected : T.KycRejectedFinal;
    case S.AppealPending:
      return T.KycAppealReceived;
    case S.Suspended:
      return T.KycSuspended;
    case S.Revoked:
      return T.KycRevoked;
    case S.Expired:
      return T.KycExpired;
    default:
      return null;
  }
}

/** Une notification par changement de statut significatif (MFC-02 §11, MFC-02G §7). */
@Injectable()
export class KycNotifier {
  constructor(private readonly notifications: NotificationService) {}

  async statusChanged(
    userId: string,
    transition: KycTransition,
    context: { reason?: KycRejectionReason | null; message?: string } = {},
  ): Promise<void> {
    const template = templateFor(transition, !!context.reason);
    if (!template) return;
    await this.notifications.notify({
      userId,
      template,
      link: { type: 'KYC', id: userId },
      params: {
        reason: context.reason ? publicRejection(context.reason).message : '',
        message: context.message ?? '',
      },
    });
  }

  async expiryReminder(userId: string, expiresOn: string): Promise<void> {
    const [year, month, day] = expiresOn.split('-');
    await this.notifications.notify({
      userId,
      template: T.KycExpiryReminder,
      link: { type: 'KYC', id: userId },
      params: { expiresOn: `${day}/${month}/${year}` },
      eventKey: `kyc-expiry-reminder:${expiresOn}`,
    });
  }
}
