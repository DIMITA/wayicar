import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, MoreThan, Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { Booking } from '../bookings/entities/booking.entity';
import { SecurityEventType } from '../security-events/security-event.entity';
import { UserRole } from '../users/entities/user.entity';
import { ContractAccessGuard } from './contract-access.guard';
import { Actor, ContractJournal } from './contract-journal';
import { ContractLifecycle } from './contract-lifecycle';
import { ContractStore } from './contract.store';
import { contractNotAvailable, contractNotFound, integrityAnomaly } from './contracts.errors';
import { AdminContractListQueryDto, ContractListQueryDto, PdfVariant } from './contracts.dto';
import { contractView, documentDetail, documentSummary, proofView } from './contracts.view';
import { ContractAccess, isStaffAccess, proofLevel } from './domain/contract-access';
import { integrityOf, IntegrityStatus } from './domain/contract-integrity';
import { ContractDocument } from './entities/contract-document.entity';
import { ContractEvent, ContractEventType } from './entities/contract-event.entity';
import { Contract } from './entities/contract.entity';

export interface PdfFile {
  filename: string;
  content: Buffer;
}

/**
 * Consultation, téléchargement, dossier de preuve et vérification d'intégrité (MFC-07D, E, G).
 * Chaque consultation et chaque téléchargement sont tracés ; un accès du staff l'est aussi au
 * journal de sécurité (02_Modules §7 « accès justifié et journalisé »).
 */
@Injectable()
export class ContractQueryService {
  constructor(
    private readonly store: ContractStore,
    private readonly access: ContractAccessGuard,
    private readonly lifecycle: ContractLifecycle,
    private readonly journal: ContractJournal,
    private readonly storage: PrivateFileStorage,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(ContractDocument) private readonly documents: Repository<ContractDocument>,
    @InjectRepository(ContractEvent) private readonly events: Repository<ContractEvent>,
  ) {}

  async forBooking(user: AuthUser, client: ClientContext, bookingId: string) {
    const booking = await this.bookings.findOneBy({ id: bookingId });
    if (!booking) throw contractNotFound();
    const access = await this.access.check(user, client, booking, { bookingId });
    const contract = await this.lifecycle.ensureOrRecord(bookingId);
    if (!contract) {
      const existing = await this.store.findByBooking(bookingId);
      throw this.lifecycle.generationError(existing) ?? contractNotAvailable();
    }
    const documents = await this.store.activeDocuments(contract.id);
    if (!documents.length) {
      throw this.lifecycle.generationError(contract) ?? contractNotAvailable();
    }
    return this.contract(contract, documents, access);
  }

  async document(user: AuthUser, client: ClientContext, documentId: string) {
    const { document: found, access } = await this.access.document(user, client, documentId);
    const document = await this.lifecycle.expireIfDue(found);
    const actor = this.actor(user, access, client);
    if (!(await this.viewedRecently(document.id, user.id))) {
      await this.trace(document, 'VIEWED', actor);
    }
    const [signatures, versions] = await Promise.all([
      this.store.signaturesOf(document.id),
      this.documents.find({
        where: { contractId: document.contractId, sequence: document.sequence },
        order: { version: 'DESC' },
      }),
    ]);
    return documentDetail(document, this.store.effective(document), access, signatures, versions, {
      otpRequired: this.settings.get('contracts.signatureOtpRequired'),
    });
  }

  /**
   * Une ligne VIEWED par utilisateur et document par fenêtre (contracts.viewLogWindowMinutes) : le
   * journal garde la preuve de consultation sans une ligne par rafraîchissement de l'écran.
   */
  private async viewedRecently(documentId: string, actorId: string): Promise<boolean> {
    const minutes = this.settings.get('contracts.viewLogWindowMinutes');
    if (minutes <= 0) return false;
    return this.events.exists({
      where: {
        documentId,
        actorId,
        type: 'VIEWED',
        occurredAt: MoreThan(new Date(this.clock.now().getTime() - minutes * 60_000)),
      },
    });
  }

  /** Téléchargement de la version archivée exacte, après contrôle d'empreinte (MFC-07E §12). */
  async pdf(
    user: AuthUser,
    client: ClientContext,
    documentId: string,
    variant?: PdfVariant,
  ): Promise<PdfFile> {
    const { document, access } = await this.access.document(user, client, documentId);
    return this.download(document, this.actor(user, access, client), 'DOWNLOADED', {}, variant);
  }

  /** Document ouvert par un lien temporaire : sans compte, donc sans auteur au journal. */
  sharedPdf(document: ContractDocument, client: ClientContext, shareId: string): Promise<PdfFile> {
    const actor: Actor = { id: null, role: 'LINK', client };
    return this.download(document, actor, 'SHARE_OPENED', { shareId });
  }

  private async download(
    document: ContractDocument,
    actor: Actor,
    event: ContractEventType,
    details: Record<string, unknown>,
    variant?: PdfVariant,
  ): Promise<PdfFile> {
    const signed = variant !== PdfVariant.Original && !!document.signedStorageKey;
    const key = signed ? document.signedStorageKey! : document.storageKey;
    const expected = signed ? document.signedSha256! : document.sha256;
    const content = await this.readVerified(document, key, expected, actor);
    await this.trace(document, event, actor, {
      ...details,
      variant: signed ? 'SIGNED' : 'ORIGINAL',
    });
    const suffix = signed ? '-signe' : `-v${document.version}`;
    return { filename: `${document.number}${suffix}.pdf`, content };
  }

  async proof(user: AuthUser, client: ClientContext, documentId: string) {
    const { document: found, access } = await this.access.document(user, client, documentId);
    const document = await this.lifecycle.expireIfDue(found);
    const actor = this.actor(user, access, client);
    await this.trace(document, 'PROOF_VIEWED', actor);
    return this.proofOf(document, access);
  }

  async proofOf(document: ContractDocument, access: ContractAccess) {
    const [signatures, events] = await Promise.all([
      this.store.signaturesOf(document.id),
      this.events.find({
        where: { documentId: document.id },
        order: { occurredAt: 'ASC' },
      }),
    ]);
    return proofView(
      document,
      this.store.effective(document),
      signatures,
      events,
      proofLevel(access),
    );
  }

  /** MFC-07G RM-04, CA-02 : empreintes recalculées et comparées aux empreintes archivées. */
  async integrity(user: AuthUser, client: ClientContext, documentId: string) {
    const { document, access } = await this.access.document(user, client, documentId);
    const actor = this.actor(user, access, client);
    const original = await this.check(document, document.storageKey, document.sha256);
    const signed = document.signedStorageKey
      ? await this.check(document, document.signedStorageKey, document.signedSha256!)
      : null;
    const status: IntegrityStatus =
      original === 'VALID' && signed !== 'ANOMALY' ? 'VALID' : 'ANOMALY';
    const checkedAt = this.clock.now();
    await this.store.manager.update(
      ContractDocument,
      { id: document.id },
      { integrityStatus: status, integrityCheckedAt: checkedAt },
    );
    await this.trace(document, 'INTEGRITY_CHECKED', actor, { status, original, signed });
    if (status === 'ANOMALY') await this.anomaly(document, { original, signed });
    return {
      documentId: document.id,
      number: document.number,
      status,
      checkedAt,
      original: { sha256: document.sha256, status: original },
      signed: document.signedSha256 ? { sha256: document.signedSha256, status: signed } : null,
    };
  }

  async listForUser(user: AuthUser, query: ContractListQueryDto) {
    return this.list(
      query,
      (qb) =>
        qb.andWhere(
          new Brackets((where) =>
            where
              .where('d."renterId" = :me', { me: user.id })
              .orWhere('d."ownerId" = :me', { me: user.id }),
          ),
        ),
      (document) => (document.renterId === user.id ? ContractAccess.Renter : ContractAccess.Owner),
    );
  }

  async listForStaff(user: AuthUser, query: AdminContractListQueryDto) {
    const access = user.roles.includes(UserRole.Admin)
      ? ContractAccess.Admin
      : ContractAccess.Support;
    return this.list(
      query,
      (qb) => {
        if (query.userId) {
          qb.andWhere(
            new Brackets((where) =>
              where
                .where('d."renterId" = :userId', { userId: query.userId })
                .orWhere('d."ownerId" = :userId', { userId: query.userId }),
            ),
          );
        }
        if (query.bookingId)
          qb.andWhere('d."bookingId" = :bookingId', { bookingId: query.bookingId });
        return qb;
      },
      () => access,
    );
  }

  async staffContract(user: AuthUser, client: ClientContext, contractId: string) {
    const contract = await this.store.getContract(contractId);
    const access = await this.access.check(user, client, contract, { contractId });
    await this.journal.security(
      SecurityEventType.ContractStaffAccess,
      this.actor(user, access, client),
      {
        contractId,
        number: contract.number,
      },
    );
    return this.contract(contract, await this.store.activeDocuments(contract.id), access);
  }

  private async contract(
    contract: Contract,
    documents: ContractDocument[],
    access: ContractAccess,
  ) {
    const refreshed = await Promise.all(documents.map((d) => this.lifecycle.expireIfDue(d)));
    const items = await Promise.all(
      refreshed.map(async (document) => ({
        document,
        status: this.store.effective(document),
        signatures: await this.store.signaturesOf(document.id),
      })),
    );
    return contractView(contract, items, access);
  }

  private async list(
    query: ContractListQueryDto,
    scope: (qb: ReturnType<Repository<ContractDocument>['createQueryBuilder']>) => unknown,
    accessFor: (document: ContractDocument) => ContractAccess,
  ) {
    const pageSize = Math.min(query.pageSize ?? 20, this.settings.get('contracts.listMaxPageSize'));
    const page = query.page ?? 1;
    const qb = this.documents
      .createQueryBuilder('d')
      .where('d.status <> :superseded', { superseded: 'SUPERSEDED' });
    scope(qb);
    if (query.kind) qb.andWhere('d.kind = :kind', { kind: query.kind });
    if (query.status?.length) qb.andWhere('d.status IN (:...status)', { status: query.status });
    if (query.reference) {
      const prefix = `${query.reference.toUpperCase().replace(/[%_]/g, '')}%`;
      qb.andWhere(
        new Brackets((where) =>
          where
            .where('d.number LIKE :prefix', { prefix })
            .orWhere(`d.data->>'bookingReference' LIKE :prefix`, { prefix }),
        ),
      );
    }
    if (query.from) qb.andWhere('d."generatedAt" >= :from', { from: query.from });
    if (query.to) qb.andWhere('d."generatedAt" < :to', { to: query.to });
    const [documents, total] = await qb
      .orderBy('d."generatedAt"', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    const items = await Promise.all(
      documents.map(async (document) =>
        documentSummary(
          document,
          this.store.effective(document),
          accessFor(document),
          await this.store.signaturesOf(document.id),
        ),
      ),
    );
    return { items, total, page, pageSize };
  }

  private async readVerified(
    document: ContractDocument,
    key: string,
    expected: string,
    actor: Actor,
  ): Promise<Buffer> {
    if (document.integrityStatus === 'ANOMALY') throw integrityAnomaly();
    const content = await this.storage.read(key).catch(() => null);
    if (content && integrityOf(expected, content) === 'VALID') return content;
    await this.store.manager.update(
      ContractDocument,
      { id: document.id },
      { integrityStatus: 'ANOMALY', integrityCheckedAt: this.clock.now() },
    );
    await this.trace(document, 'INTEGRITY_CHECKED', actor, { status: 'ANOMALY', key });
    await this.anomaly(document, { key });
    throw integrityAnomaly();
  }

  private async check(document: ContractDocument, key: string, expected: string) {
    const content = await this.storage.read(key).catch(() => null);
    return content ? integrityOf(expected, content) : ('ANOMALY' as const);
  }

  /** PRV-001 : usage probatoire bloqué, alerte. */
  private async anomaly(document: ContractDocument, details: Record<string, unknown>) {
    await this.journal.record({
      contractId: document.contractId,
      documentId: document.id,
      type: 'INTEGRITY_ANOMALY',
      actor: { id: null, role: 'SYSTEM' },
      details,
    });
    await this.journal.alert(SecurityEventType.ContractIntegrityAnomaly, {
      documentId: document.id,
      number: document.number,
      ...details,
    });
  }

  private async trace(
    document: ContractDocument,
    type: ContractEventType,
    actor: Actor,
    details: Record<string, unknown> = {},
  ): Promise<void> {
    await this.journal.record({
      contractId: document.contractId,
      documentId: document.id,
      type,
      actor,
      details,
    });
    if (isStaffAccess(actor.role as ContractAccess)) {
      await this.journal.security(SecurityEventType.ContractStaffAccess, actor, {
        documentId: document.id,
        number: document.number,
        event: type,
      });
    }
  }

  private actor(user: AuthUser, access: ContractAccess, client: ClientContext): Actor {
    return { id: user.id, role: access, client };
  }
}
