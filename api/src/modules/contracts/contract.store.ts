import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Not, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { contractNotFound } from './contracts.errors';
import { ContractParty } from './domain/contract-signing';
import { ContractStatus, effectiveStatus, isPendingSignature } from './domain/contract-status';
import { ContractDocument } from './entities/contract-document.entity';
import { ContractSignature } from './entities/contract-signature.entity';
import { Contract } from './entities/contract.entity';

/** Persistance du dossier contractuel : verrous, versions actives, signatures. */
@Injectable()
export class ContractStore {
  constructor(
    @InjectRepository(Contract) private readonly contracts: Repository<Contract>,
    @InjectRepository(ContractDocument) private readonly documents: Repository<ContractDocument>,
    @InjectRepository(ContractSignature) private readonly signatures: Repository<ContractSignature>,
    private readonly clock: Clock,
  ) {}

  get manager(): EntityManager {
    return this.contracts.manager;
  }

  /** Sérialise génération, avenants et signatures d'une même réservation. */
  async lockBooking(manager: EntityManager, bookingId: string): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`contract:${bookingId}`]);
  }

  findByBooking(bookingId: string, manager = this.manager): Promise<Contract | null> {
    return manager.findOneBy(Contract, { bookingId });
  }

  async getContract(id: string): Promise<Contract> {
    const contract = await this.contracts.findOneBy({ id });
    if (!contract) throw contractNotFound();
    return contract;
  }

  async getDocument(id: string, manager = this.manager): Promise<ContractDocument> {
    const document = await manager.findOneBy(ContractDocument, { id });
    if (!document) throw contractNotFound();
    return document;
  }

  /** Version courante de chaque document (contrat, avenants), par séquence. */
  activeDocuments(contractId: string, manager = this.manager): Promise<ContractDocument[]> {
    return manager.find(ContractDocument, {
      where: { contractId, status: Not(ContractStatus.Superseded) },
      order: { sequence: 'ASC' },
    });
  }

  allDocuments(contractId: string): Promise<ContractDocument[]> {
    return this.documents.find({
      where: { contractId },
      order: { sequence: 'ASC', version: 'DESC' },
    });
  }

  activeVersionOf(document: ContractDocument): Promise<ContractDocument | null> {
    return this.documents.findOneBy({
      contractId: document.contractId,
      sequence: document.sequence,
      status: Not(ContractStatus.Superseded),
    });
  }

  signaturesOf(documentId: string, manager = this.manager): Promise<ContractSignature[]> {
    return manager.find(ContractSignature, {
      where: { documentId },
      order: { signedAt: 'ASC' },
    });
  }

  async signedParties(documentId: string, manager = this.manager): Promise<ContractParty[]> {
    return (await this.signaturesOf(documentId, manager)).map((signature) => signature.party);
  }

  /** Statut effectif : l'échéance de signature s'applique même si le balayage n'est pas passé. */
  effective(document: ContractDocument): ContractStatus {
    return effectiveStatus(document, this.clock.now());
  }

  /** Documents en attente dont l'échéance est passée (balayage). */
  overdue(limit = 100): Promise<ContractDocument[]> {
    return this.documents
      .createQueryBuilder('d')
      .where('d.status IN (:...pending)', {
        pending: [ContractStatus.ToSign, ContractStatus.PartiallySigned],
      })
      .andWhere('d."signatureDeadline" <= :now', { now: this.clock.now() })
      .orderBy('d."signatureDeadline"', 'ASC')
      .limit(limit)
      .getMany();
  }

  pending(limit = 500): Promise<ContractDocument[]> {
    return this.documents.find({
      where: [{ status: ContractStatus.ToSign }, { status: ContractStatus.PartiallySigned }],
      order: { signatureDeadline: 'ASC' },
      take: limit,
    });
  }

  signedNotArchived(limit = 100): Promise<ContractDocument[]> {
    return this.documents.find({ where: { status: ContractStatus.Signed }, take: limit });
  }

  isPending(document: ContractDocument): boolean {
    return isPendingSignature(this.effective(document));
  }
}
