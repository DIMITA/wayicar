import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { DomainError } from '../../common/errors/domain-error';
import { maskIp, maskPhone } from '../../common/masking/mask';
import { SettingsService } from '../../settings/settings.service';
import { KycGate, KycPurpose } from '../kyc/kyc-gate';
import { OtpChannel, OtpPurpose } from '../otp/entities/otp-code.entity';
import { OtpService } from '../otp/otp.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { User } from '../users/entities/user.entity';
import { ContractAccessGuard } from './contract-access.guard';
import { ContractArchiver } from './contract-archiver';
import { Actor, ContractJournal } from './contract-journal';
import { ContractLifecycle } from './contract-lifecycle';
import { ContractNotifier } from './contract-notifier';
import { ContractStore } from './contract.store';
import { applyContractRule, otpUnavailable, ruleError, versionObsolete } from './contracts.errors';
import { RefuseDocumentDto, SignDocumentDto } from './contracts.dto';
import { ContractAccess, ContractPermission } from './domain/contract-access';
import { ContractRuleError } from './domain/contract-rule-error';
import {
  assertAwaitingSignature,
  assertCanSign,
  ContractParty,
  signatureAction,
} from './domain/contract-signing';
import { ContractAction, ContractStatus, nextContractStatus } from './domain/contract-status';
import { ContractDocument } from './entities/contract-document.entity';
import { ContractSignature } from './entities/contract-signature.entity';

/** Texte exact du consentement conservé avec chaque signature (MFC-07G §4). */
export function consentText(document: ContractDocument): string {
  return `J’ai lu le document ${document.number} (version ${document.version}, empreinte SHA-256 ${document.sha256}) et j’accepte de le signer électroniquement.`;
}

const PARTY_OF: Partial<Record<ContractAccess, ContractParty>> = {
  [ContractAccess.Renter]: ContractParty.Renter,
  [ContractAccess.Owner]: ContractParty.Owner,
};

/**
 * Signature électronique simple (MFC-07B, niveau MVP) : signataire authentifié par sa session et
 * un code SMS à usage unique, consentement explicite, horodatage serveur, empreinte de la version
 * signée. Les échecs sont journalisés (MFC-07G RM-07).
 */
@Injectable()
export class ContractSigningService {
  constructor(
    private readonly store: ContractStore,
    private readonly access: ContractAccessGuard,
    private readonly lifecycle: ContractLifecycle,
    private readonly archiver: ContractArchiver,
    private readonly notifier: ContractNotifier,
    private readonly journal: ContractJournal,
    private readonly otp: OtpService,
    private readonly kyc: KycGate,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /** Envoie le code de signature au numéro vérifié du signataire (MFC-07B §6.4). */
  async requestCode(user: AuthUser, client: ClientContext, documentId: string) {
    const { document, party, actor } = await this.signer(user, client, documentId);
    await this.assertNotObsolete(document);
    const signed = await this.store.signedParties(document.id);
    applyContractRule(() => assertAwaitingSignature(this.store.effective(document), party, signed));
    await this.assertKyc(user.id, party);
    const phone = await this.phoneOf(user.id);
    const { expiresInSeconds } = await this.otp.issue(
      {
        destination: phone,
        purpose: OtpPurpose.ContractSignature,
        channel: OtpChannel.Sms,
        userId: user.id,
        subject: document.id,
      },
      this.clock.now(),
    );
    await this.journal.record({
      contractId: document.contractId,
      documentId: document.id,
      type: 'SIGNATURE_CODE_SENT',
      actor,
    });
    return { expiresInSeconds, phoneMasked: maskPhone(phone) };
  }

  async sign(
    user: AuthUser,
    client: ClientContext,
    documentId: string,
    dto: SignDocumentDto,
  ): Promise<ContractDocument> {
    const { document, party, actor } = await this.signer(user, client, documentId);
    await this.assertNotObsolete(document);
    this.assertSignable(document, party, dto);
    await this.assertKyc(user.id, party);
    const phone = await this.phoneOf(user.id);
    const otpVerifiedAt = await this.verifyCode(document, actor, phone, dto.code);
    const result = await this.store.manager.transaction(async (manager) => {
      const locked = await manager.findOneOrFail(ContractDocument, {
        where: { id: document.id },
        lock: { mode: 'pessimistic_write' },
      });
      const signedBefore = await this.store.signedParties(locked.id, manager);
      applyContractRule(() =>
        assertCanSign({
          status: this.store.effective(locked),
          party,
          signedParties: signedBefore,
          documentSha256: locked.sha256,
          presentedSha256: dto.documentSha256,
          consent: dto.consent,
        }),
      );
      const now = this.clock.now();
      await manager.insert(ContractSignature, {
        documentId: locked.id,
        signerId: user.id,
        party,
        signerName: locked.data[party === ContractParty.Renter ? 'renter' : 'owner'].fullName,
        signedAt: now,
        documentSha256: locked.sha256,
        level: 'SIMPLE',
        authenticationMethod: otpVerifiedAt ? 'SMS_OTP' : 'SESSION',
        phoneMasked: otpVerifiedAt ? maskPhone(phone) : null,
        otpVerifiedAt,
        sessionId: user.sessionId,
        ipMasked: maskIp(client.ip),
        userAgent: client.userAgent,
        consentText: consentText(locked),
      });
      const signedParties = [...signedBefore, party];
      const action = signatureAction(signedParties);
      const status = nextContractStatus(locked.status, action);
      await manager.update(
        ContractDocument,
        { id: locked.id },
        { status, ...(action === ContractAction.SignFully && { signedAt: now }) },
      );
      await this.journal.record(
        {
          contractId: locked.contractId,
          documentId: locked.id,
          type: 'SIGNED',
          actor,
          details: { party, sha256: locked.sha256, method: otpVerifiedAt ? 'SMS_OTP' : 'SESSION' },
        },
        manager,
      );
      if (action === ContractAction.SignFully) {
        await this.journal.record(
          { contractId: locked.contractId, documentId: locked.id, type: 'FULLY_SIGNED', actor },
          manager,
        );
      }
      return { fully: action === ContractAction.SignFully };
    });
    await this.journal.security(SecurityEventType.ContractSigned, actor, {
      documentId: document.id,
      number: document.number,
      version: document.version,
      party,
    });
    if (!result.fully) {
      await this.notifier.signedBy(document, party);
      return this.store.getDocument(document.id);
    }
    const archived = await this.archiver.archive(document.id);
    await this.notifier.fullySigned(archived);
    return archived;
  }

  /** MFC-07B §7 : refus journalisé et notifié ; la réservation reste à traiter par le support (D-041). */
  async refuse(
    user: AuthUser,
    client: ClientContext,
    documentId: string,
    dto: RefuseDocumentDto,
  ): Promise<ContractDocument> {
    const { document, party, actor } = await this.signer(user, client, documentId);
    await this.assertNotObsolete(document);
    const signed = await this.store.signedParties(document.id);
    applyContractRule(() => assertAwaitingSignature(this.store.effective(document), party, signed));
    const status = nextContractStatus(document.status, ContractAction.Refuse);
    const claimed = await this.store.manager.update(
      ContractDocument,
      { id: document.id, status: document.status },
      {
        status,
        refusedAt: this.clock.now(),
        refusedById: user.id,
        refusalReason: dto.reason ?? null,
      },
    );
    if (claimed.affected !== 1)
      throw ruleError(new ContractRuleError('CONTRACT_TRANSITION_FORBIDDEN'));
    await this.journal.record({
      contractId: document.contractId,
      documentId: document.id,
      type: 'REFUSED',
      actor,
      details: { party, reason: dto.reason ?? null },
    });
    await this.journal.security(SecurityEventType.ContractRefused, actor, {
      documentId: document.id,
      number: document.number,
      party,
    });
    const refused = await this.store.getDocument(document.id);
    await this.notifier.refused(refused, party);
    return refused;
  }

  private async signer(user: AuthUser, client: ClientContext, documentId: string) {
    const { document: found, access } = await this.access.document(user, client, documentId);
    this.access.require(access, ContractPermission.Sign);
    const party = PARTY_OF[access]!;
    const document = await this.lifecycle.expireIfDue(found);
    const actor: Actor = { id: user.id, role: access, client };
    return { document, party, actor };
  }

  /** SIG-004 : une version obsolète ne se signe jamais ; la version active est indiquée. */
  private async assertNotObsolete(document: ContractDocument): Promise<void> {
    if (document.status !== ContractStatus.Superseded) return;
    const active = await this.store.activeVersionOf(document);
    throw versionObsolete(active?.id ?? null);
  }

  private assertSignable(
    document: ContractDocument,
    party: ContractParty,
    dto: SignDocumentDto,
  ): void {
    applyContractRule(() =>
      assertCanSign({
        status: this.store.effective(document),
        party,
        signedParties: [],
        documentSha256: document.sha256,
        presentedSha256: dto.documentSha256,
        consent: dto.consent,
      }),
    );
  }

  /** SIG-006 : identité vérifiée exigée du signataire. */
  private async assertKyc(userId: string, party: ContractParty): Promise<void> {
    await this.kyc.assertVerified(
      userId,
      party === ContractParty.Renter ? KycPurpose.Booking : KycPurpose.Listing,
    );
  }

  /** SIG-001, SIG-002 : code refusé ou expiré, échec journalisé (RM-07). */
  private async verifyCode(
    document: ContractDocument,
    actor: Actor,
    phone: string,
    code: string | undefined,
  ): Promise<Date | null> {
    if (!this.settings.get('contracts.signatureOtpRequired')) return null;
    try {
      if (!code) {
        throw new DomainError(
          'CONTRACT_SIGNATURE_CODE_REQUIRED',
          'Saisissez le code reçu par SMS pour signer.',
          422,
        );
      }
      await this.otp.verify(
        { destination: phone, purpose: OtpPurpose.ContractSignature, code, subject: document.id },
        this.clock.now(),
      );
      return this.clock.now();
    } catch (error) {
      const reason = error instanceof DomainError ? error.code : 'OTP_ERROR';
      await this.journal.record({
        contractId: document.contractId,
        documentId: document.id,
        type: 'SIGNATURE_FAILED',
        actor,
        details: { reason },
      });
      await this.journal.security(
        SecurityEventType.ContractSignatureFailed,
        actor,
        { documentId: document.id, number: document.number, reason },
        'FAILURE',
      );
      throw error;
    }
  }

  private async phoneOf(userId: string): Promise<string> {
    const user = await this.users.findOneBy({ id: userId });
    if (!user?.phone || !user.phoneVerifiedAt) throw otpUnavailable();
    return user.phone;
  }
}
