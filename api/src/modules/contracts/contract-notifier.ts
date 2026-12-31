import { Injectable } from '@nestjs/common';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate as T } from '../../notifications/templates';
import { formatLocalDateTime } from './domain/contract-data';
import { DocumentKind } from './domain/contract-deadlines';
import { ContractParty } from './domain/contract-signing';
import { ContractDocument } from './entities/contract-document.entity';

type Params = Record<string, string>;

const PARTY_LABELS: Record<ContractParty, string> = {
  [ContractParty.Renter]: 'le locataire',
  [ContractParty.Owner]: 'le propriétaire',
};

/** Notifications aux parties (MFC-07A §10, MFC-07B §12, MFC-07C §10). */
@Injectable()
export class ContractNotifier {
  constructor(private readonly notifications: NotificationService) {}

  /** Nouveau document à signer : premier contrat, avenant, ou nouvelle version. */
  async toSign(document: ContractDocument, replacedReason: string | null): Promise<void> {
    const template = replacedReason
      ? T.ContractNewVersion
      : document.kind === DocumentKind.Amendment
        ? T.ContractAmendmentToSign
        : T.ContractToSign;
    await this.both(document, template, { reason: replacedReason ?? '' });
  }

  async signedBy(document: ContractDocument, signer: ContractParty): Promise<void> {
    const other = signer === ContractParty.Renter ? document.ownerId : document.renterId;
    await this.notify(other, T.ContractSignedByParty, {
      ...this.params(document),
      signer: PARTY_LABELS[signer],
    });
  }

  async fullySigned(document: ContractDocument): Promise<void> {
    await this.both(document, T.ContractFullySigned);
  }

  async refused(document: ContractDocument, refuser: ContractParty): Promise<void> {
    await this.both(document, T.ContractRefused, { refuser: PARTY_LABELS[refuser] });
  }

  async expired(document: ContractDocument): Promise<void> {
    await this.both(document, T.ContractExpired);
  }

  async reminder(document: ContractDocument, parties: ContractParty[]): Promise<void> {
    for (const party of parties) {
      const userId = party === ContractParty.Renter ? document.renterId : document.ownerId;
      await this.notify(userId, T.ContractSignatureReminder, this.params(document));
    }
  }

  async cancelled(document: ContractDocument, reason: string): Promise<void> {
    await this.both(document, T.ContractCancelled, { reason });
  }

  /** Lien de partage créé (MFC-07E §10). */
  async shared(document: ContractDocument, expiresAt: Date): Promise<void> {
    await this.both(document, T.ContractShared, {
      expiresAt: formatLocalDateTime(expiresAt, document.data.timezone),
    });
  }

  private async both(document: ContractDocument, template: T, extra: Params = {}): Promise<void> {
    const params = { ...this.params(document), ...extra };
    await this.notify(document.renterId, template, params);
    await this.notify(document.ownerId, template, params);
  }

  private params(document: ContractDocument): Params {
    const { data } = document;
    const amendment = document.kind === DocumentKind.Amendment;
    return {
      bookingId: document.bookingId,
      number: document.number,
      reference: data.bookingReference,
      vehicle: `${data.vehicle.brand} ${data.vehicle.model}`,
      document: amendment ? 'avenant' : 'contrat',
      Document: amendment ? 'Avenant' : 'Contrat',
      deadline: formatLocalDateTime(document.signatureDeadline, data.timezone),
    };
  }

  private notify(userId: string, template: T, params: Params): Promise<void> {
    const link = params.bookingId ? { type: 'BOOKING' as const, id: params.bookingId } : undefined;
    return this.notifications.notify({ userId, template, params, link });
  }
}
