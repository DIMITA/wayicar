import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { sha256Hex } from '../../common/crypto/sha256';
import { SettingsService } from '../../settings/settings.service';
import { ContractAccessGuard } from './contract-access.guard';
import { ContractJournal } from './contract-journal';
import { ContractNotifier } from './contract-notifier';
import { ContractQueryService, PdfFile } from './contract-query.service';
import { ContractStore } from './contract.store';
import { shareLinkExpired, shareNotFound } from './contracts.errors';
import { ContractShare } from './entities/contract-share.entity';

const HOUR_MS = 3_600_000;

/** Partage d'un contrat par lien temporaire (MFC-07E). Un compte y a droit s'il peut le lire. */
@Injectable()
export class ContractSharingService {
  constructor(
    @InjectRepository(ContractShare) private readonly shares: Repository<ContractShare>,
    private readonly access: ContractAccessGuard,
    private readonly store: ContractStore,
    private readonly query: ContractQueryService,
    private readonly journal: ContractJournal,
    private readonly notifier: ContractNotifier,
    private readonly settings: SettingsService,
    private readonly config: ConfigService,
    private readonly clock: Clock,
  ) {}

  /** Le lien complet n'est rendu qu'ici. Les deux parties sont prévenues : le contrat les nomme. */
  async create(user: AuthUser, client: ClientContext, documentId: string) {
    const { document, access } = await this.access.document(user, client, documentId);
    const token = randomBytes(32).toString('base64url');
    const now = this.clock.now();
    const hours = this.settings.get('contracts.shareLinkHours');
    const share = await this.shares.save(
      this.shares.create({
        documentId,
        createdBy: user.id,
        tokenHash: sha256Hex(token),
        expiresAt: new Date(now.getTime() + hours * HOUR_MS),
        createdAt: now,
      }),
    );
    await this.journal.record({
      contractId: document.contractId,
      documentId,
      type: 'SHARED',
      actor: { id: user.id, role: access, client },
      details: { shareId: share.id, expiresAt: share.expiresAt },
    });
    await this.notifier.shared(document, share.expiresAt);
    const url = `${this.config.getOrThrow<string>('PUBLIC_BASE_URL')}/shared/contracts/${token}`;
    return { ...view(share), url };
  }

  /** Liens encore ouverts que l'utilisateur a créés pour ce document. */
  async list(user: AuthUser, client: ClientContext, documentId: string) {
    await this.access.document(user, client, documentId);
    const shares = await this.shares.find({
      where: {
        documentId,
        createdBy: user.id,
        revokedAt: IsNull(),
        expiresAt: MoreThan(this.clock.now()),
      },
      order: { createdAt: 'DESC' },
    });
    return { items: shares.map(view) };
  }

  async revoke(user: AuthUser, client: ClientContext, documentId: string, id: string) {
    const { document, access } = await this.access.document(user, client, documentId);
    const { affected } = await this.shares.update(
      { id, documentId, createdBy: user.id, revokedAt: IsNull() },
      { revokedAt: this.clock.now() },
    );
    if (!affected) throw shareNotFound();
    await this.journal.record({
      contractId: document.contractId,
      documentId,
      type: 'SHARE_REVOKED',
      actor: { id: user.id, role: access, client },
      details: { shareId: id },
    });
  }

  /** Ouverture sans compte. Un lien inconnu, fermé ou expiré donne la même réponse. */
  async open(token: string, client: ClientContext): Promise<PdfFile> {
    const share = await this.shares.findOneBy({
      tokenHash: sha256Hex(token),
      revokedAt: IsNull(),
      expiresAt: MoreThan(this.clock.now()),
    });
    if (!share) throw shareLinkExpired();
    const document = await this.store.getDocument(share.documentId);
    const file = await this.query.sharedPdf(document, client, share.id);
    await this.shares.increment({ id: share.id }, 'openings', 1);
    return file;
  }
}

const view = ({ id, expiresAt, openings, createdAt }: ContractShare) => ({
  id,
  expiresAt,
  openings,
  createdAt,
});
