import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { zip, ZipEntry } from '../../common/spreadsheet/zip';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { Booking } from '../bookings/entities/booking.entity';
import { formatLocalDateTime } from '../contracts/domain/contract-data';
import { ContractDocument } from '../contracts/entities/contract-document.entity';
import { User } from '../users/entities/user.entity';
import { timezoneOf } from '../vehicles/domain/vehicle-details';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { isUniqueViolation } from '../vehicles/vehicles.errors';
import { staffActor } from './dispute-access';
import { DisputeJournal } from './dispute-journal';
import { DisputeStore } from './dispute.store';
import { applyDisputeRule, insurerClaimNotFound, insurerClaimOpen } from './disputes.errors';
import { EvidenceStatus } from './domain/dispute-evidence';
import { answerClaim, InsurerClaimStatus } from './domain/insurer-claim';
import { DisputeEvidence } from './entities/dispute-evidence.entity';
import { Dispute } from './entities/dispute.entity';
import { InsurerClaim } from './entities/insurer-claim.entity';
import { InsurerAnswerDto, SendToInsurerDto } from './insurer-claims.dto';
import { renderInsurerSummary } from './insurer-file';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'video/mp4': 'mp4',
};
const LEFT_OUT = [EvidenceStatus.Deleted, EvidenceStatus.Rejected];

interface Attachment extends ZipEntry {
  label: string;
  sha256: string;
}

const sha256 = (content: Buffer) => createHash('sha256').update(content).digest('hex');

/**
 * Transmission d'un sinistre à l'assureur (MFC-11D §4, MFC-12J). Aucun assureur n'a d'API
 * raccordée : l'équipe télécharge le dossier, l'envoie, puis suit la réponse ici. L'indemnité est
 * versée hors de Wayicar, elle ne touche aucun compte de la plateforme.
 */
@Injectable()
export class InsurerClaimsService {
  constructor(
    @InjectRepository(InsurerClaim) private readonly claims: Repository<InsurerClaim>,
    private readonly store: DisputeStore,
    private readonly journal: DisputeJournal,
    private readonly files: PrivateFileStorage,
    private readonly clock: Clock,
  ) {}

  async list(disputeId: string) {
    await this.store.get(disputeId);
    const items = await this.claims.find({ where: { disputeId }, order: { sentAt: 'DESC' } });
    return { items };
  }

  async send(user: AuthUser, client: ClientContext, disputeId: string, dto: SendToInsurerDto) {
    const dispute = await this.store.get(disputeId);
    try {
      return await this.claims.manager.transaction(async (manager) => {
        const claim = await manager.save(
          manager.create(InsurerClaim, {
            ...dto,
            disputeId,
            status: InsurerClaimStatus.Sent,
            claimedAmount: dto.claimedAmount ?? dispute.claimedAmount,
            createdById: user.id,
          }),
        );
        const details = { claimId: claim.id, insurer: claim.insurer };
        const actor = staffActor(user, client);
        await this.journal.record(disputeId, 'INSURER_NOTIFIED', actor, details, manager);
        return claim;
      });
    } catch (error) {
      if (isUniqueViolation(error, 'uq_insurer_claims_open')) throw insurerClaimOpen();
      throw error;
    }
  }

  async answer(
    user: AuthUser,
    client: ClientContext,
    { disputeId, claimId }: { disputeId: string; claimId: string },
    dto: InsurerAnswerDto,
  ) {
    const claim = await this.claims.findOneBy({ id: claimId, disputeId });
    if (!claim) throw insurerClaimNotFound();
    const settledAmount = dto.settledAmount ?? null;
    applyDisputeRule(() => answerClaim(claim.status, dto.status, settledAmount));
    return this.claims.manager.transaction(async (manager) => {
      const changes = {
        status: dto.status,
        settledAmount,
        claimNumber: dto.claimNumber ?? claim.claimNumber,
        note: dto.note ?? claim.note,
        answeredAt: this.clock.now(),
      };
      const moved = await manager.update(
        InsurerClaim,
        { id: claimId, status: claim.status },
        changes,
      );
      if (moved.affected !== 1) throw insurerClaimOpen();
      const details = { claimId, status: dto.status, settledAmount };
      const actor = staffActor(user, client);
      await this.journal.record(disputeId, 'INSURER_ANSWERED', actor, details, manager);
      return { ...claim, ...changes };
    });
  }

  /** Dossier complet : résumé, contrat signé et pièces retenues. La sortie est journalisée. */
  async file(user: AuthUser, client: ClientContext, disputeId: string) {
    const dispute = await this.store.get(disputeId);
    const contract = await this.signedContract(dispute.bookingId);
    const attachments = [
      ...(contract ? [await this.contractFile(contract)] : []),
      ...(await this.evidenceFiles(disputeId)),
    ];
    const summary = await this.summary(dispute, contract, attachments);
    await this.journal.record(disputeId, 'INSURER_FILE', staffActor(user, client), {
      attachments: attachments.length,
    });
    return {
      name: `sinistre-${dispute.reference}.zip`,
      content: zip([{ name: 'dossier.pdf', content: summary }, ...attachments]),
    };
  }

  private async summary(
    dispute: Dispute,
    contract: ContractDocument | null,
    attachments: Attachment[],
  ): Promise<Buffer> {
    const { manager } = this.claims;
    const booking = await manager.findOneByOrFail(Booking, { id: dispute.bookingId });
    const vehicle = await manager.findOneByOrFail(Vehicle, { id: dispute.vehicleId });
    const timezone = timezoneOf(vehicle.countryCode);
    const at = (date: Date) => formatLocalDateTime(date, timezone);
    const nameOf = async (id: string) => {
      const { firstName, lastName } = await manager.findOneByOrFail(User, { id });
      return `${firstName} ${lastName}`.trim();
    };
    return renderInsurerSummary({
      reference: dispute.reference,
      bookingReference: booking.reference,
      generatedAt: this.clock.now(),
      openedAt: dispute.createdAt,
      description: dispute.description,
      claimedAmount: dispute.claimedAmount,
      vehicle: `${vehicle.brand} ${vehicle.model} (${vehicle.year})`,
      plateNumber: vehicle.plateNumber,
      period: `du ${at(booking.startAt)} au ${at(booking.endAt)}`,
      owner: contract?.data.owner.fullName ?? (await nameOf(dispute.ownerId)),
      renter: contract?.data.renter.fullName ?? (await nameOf(dispute.renterId)),
      contractNumber: contract?.number ?? null,
      attachments,
    });
  }

  private signedContract(bookingId: string): Promise<ContractDocument | null> {
    return this.claims.manager.findOne(ContractDocument, {
      where: { bookingId, signedStorageKey: Not(IsNull()) },
      order: { sequence: 'DESC', version: 'DESC' },
    });
  }

  private async contractFile(contract: ContractDocument): Promise<Attachment> {
    const content = await this.files.read(contract.signedStorageKey!);
    return {
      name: 'contrat.pdf',
      label: `Contrat signé ${contract.number}`,
      sha256: sha256(content),
      content,
    };
  }

  private async evidenceFiles(disputeId: string): Promise<Attachment[]> {
    const rows = await this.store.evidence.find({
      where: {
        disputeId,
        status: Not(In(LEFT_OUT)),
        storageKey: Not(IsNull()),
        purgedAt: IsNull(),
      },
      order: { createdAt: 'ASC' },
    });
    const files: Attachment[] = [];
    for (const [index, row] of rows.entries()) files.push(await this.evidenceFile(row, index + 1));
    return files;
  }

  private async evidenceFile(row: DisputeEvidence, position: number): Promise<Attachment> {
    const content = await this.files.read(row.storageKey!);
    const extension = EXTENSIONS[row.mime ?? ''] ?? 'bin';
    return {
      name: `piece-${String(position).padStart(2, '0')}.${extension}`,
      label: row.label ?? row.description ?? 'Pièce du dossier',
      sha256: sha256(content),
      content,
    };
  }
}
