import { Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SYSTEM, ContractJournal } from './contract-journal';
import { sealContractPdf } from './contract-pdf';
import { ContractStore } from './contract.store';
import { formatLocalDateTime } from './domain/contract-data';
import { retentionUntil } from './domain/contract-deadlines';
import { integrityOf, sha256Hex } from './domain/contract-integrity';
import { ContractParty } from './domain/contract-signing';
import { ContractAction, ContractStatus, nextContractStatus } from './domain/contract-status';
import { ContractDocument } from './entities/contract-document.entity';
import { ContractSignature } from './entities/contract-signature.entity';

const PARTY_LABELS: Record<ContractParty, string> = {
  [ContractParty.Renter]: 'Locataire',
  [ContractParty.Owner]: 'Propriétaire',
};

const METHOD_LABELS: Record<string, string> = {
  SMS_OTP: 'code à usage unique envoyé par SMS',
  SESSION: 'session authentifiée',
};

/**
 * Scellement et archivage d'un document entièrement signé (MFC-07B §6.6-7, MFC-07D §5) : PDF
 * signé = document présenté + certificat de signature, empreinte finale, échéance de conservation.
 * Un échec laisse le document SIGNED et alerte ; le balayage réessaie (SIG-007, PRV-008).
 */
@Injectable()
export class ContractArchiver {
  constructor(
    private readonly store: ContractStore,
    private readonly storage: PrivateFileStorage,
    private readonly journal: ContractJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async archive(documentId: string): Promise<ContractDocument> {
    const document = await this.store.getDocument(documentId);
    if (document.status !== ContractStatus.Signed) return document;
    try {
      return await this.seal(document);
    } catch (error) {
      const reason = error instanceof Error ? error.message.slice(0, 60) : 'UNKNOWN';
      await this.store.manager.update(
        ContractDocument,
        { id: document.id },
        { archivingError: reason },
      );
      await this.journal.record({
        contractId: document.contractId,
        documentId: document.id,
        type: 'ARCHIVING_FAILED',
        actor: SYSTEM,
        details: { reason },
      });
      await this.journal.alert(SecurityEventType.ContractArchivingFailed, {
        documentId: document.id,
        number: document.number,
        reason,
      });
      return this.store.getDocument(documentId);
    }
  }

  private async seal(document: ContractDocument): Promise<ContractDocument> {
    const original = await this.storage.read(document.storageKey);
    if (integrityOf(document.sha256, original) !== 'VALID') throw new Error('ORIGINAL_INTEGRITY');
    const signatures = await this.store.signaturesOf(document.id);
    const sealedAt = this.clock.now();
    const sealed = await sealContractPdf(original, {
      sealedAt,
      documentSha256: document.sha256,
      lines: signatures.map((signature) => this.certificateLine(document, signature)),
    });
    const signedStorageKey = await this.storage.save('contracts', 'pdf', sealed);
    const status = nextContractStatus(document.status, ContractAction.Archive);
    const claimed = await this.store.manager.update(
      ContractDocument,
      { id: document.id, status: ContractStatus.Signed },
      {
        status,
        signedStorageKey,
        signedSha256: sha256Hex(sealed),
        signedSizeBytes: sealed.length,
        sealedAt,
        retentionUntil: retentionUntil(sealedAt, this.settings.get('contracts.retentionYears')),
        integrityStatus: 'VALID',
        integrityCheckedAt: sealedAt,
        archivingError: null,
      },
    );
    if (claimed.affected === 1) {
      await this.journal.record({
        contractId: document.contractId,
        documentId: document.id,
        type: 'ARCHIVED',
        actor: SYSTEM,
        details: { signedSha256: sha256Hex(sealed) },
      });
    } else {
      await this.storage.remove(signedStorageKey);
    }
    return this.store.getDocument(document.id);
  }

  private certificateLine(document: ContractDocument, signature: ContractSignature): string {
    const at = formatLocalDateTime(signature.signedAt, document.data.timezone);
    const parts = [
      `${PARTY_LABELS[signature.party]} : ${signature.signerName}`,
      `signé le ${at} (${signature.signedAt.toISOString()} UTC)`,
      `authentification : ${METHOD_LABELS[signature.authenticationMethod]}`,
    ];
    if (signature.phoneMasked) parts.push(`téléphone ${signature.phoneMasked}`);
    if (signature.ipMasked) parts.push(`adresse IP ${signature.ipMasked}`);
    parts.push(`empreinte signée ${signature.documentSha256}`);
    return parts.join(', ');
  }
}
