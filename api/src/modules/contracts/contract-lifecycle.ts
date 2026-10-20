import { Injectable, Logger } from '@nestjs/common';
import { EntityManager, IsNull } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { DomainError } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { BookingStatus } from '../bookings/domain/booking-status';
import { Booking } from '../bookings/entities/booking.entity';
import { BookingContracts, ContractSweep } from '../bookings/ports/booking-contracts.port';
import { SecurityEventType } from '../security-events/security-event.entity';
import { ContractArchiver } from './contract-archiver';
import { ContractFacts } from './contract-facts';
import { AmendmentSource, ContractGenerator, Generated } from './contract-generator';
import { Actor, ContractJournal, SYSTEM } from './contract-journal';
import { ContractNotifier } from './contract-notifier';
import { ContractStore } from './contract.store';
import { contractGenerationFailed } from './contracts.errors';
import { ContractRuleError } from './domain/contract-rule-error';
import { contractNumber, reminderDue } from './domain/contract-deadlines';
import { missingSigners } from './domain/contract-signing';
import {
  ContractAction,
  ContractStatus,
  isSigned,
  nextContractStatus,
} from './domain/contract-status';
import { ContractDocument, GenerationReason } from './entities/contract-document.entity';
import { Contract } from './entities/contract.entity';

/** Réservations dont le contrat est dû : confirmées (MFC-07 §6), ou déjà en cours sans contrat. */
const CONTRACT_STATUSES = [BookingStatus.Confirmed, BookingStatus.InProgress];

const NEW_VERSION_REASONS: Partial<Record<GenerationReason, string>> = {
  BOOKING_CHANGED: 'la réservation a été modifiée',
  ADMIN_REGENERATED: 'mise à jour par l’équipe Wayicar',
  REISSUED: 'nouvelle invitation à signer',
};

/**
 * Cycle de vie du dossier contractuel, branché sur la réservation (port BookingContracts) :
 * génération à la confirmation, nouvelle version ou avenant à chaque modification appliquée,
 * annulation avec la réservation, échéances (expiration, rappel), archivage en reprise.
 */
@Injectable()
export class ContractLifecycle extends BookingContracts {
  private readonly logger = new Logger('Contracts');

  constructor(
    private readonly store: ContractStore,
    private readonly generator: ContractGenerator,
    private readonly facts: ContractFacts,
    private readonly archiver: ContractArchiver,
    private readonly notifier: ContractNotifier,
    private readonly journal: ContractJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {
    super();
  }

  /** Ne fait jamais échouer la confirmation : un échec est journalisé et rejoué par le balayage. */
  async onConfirmed(booking: Booking): Promise<void> {
    await this.ensureOrRecord(booking.id);
  }

  async onAmended(booking: Booking): Promise<void> {
    await this.amend(booking.id).catch((error) => this.logFailure(booking.id, error));
  }

  async onCancelled(booking: Booking): Promise<void> {
    const contract = await this.store.findByBooking(booking.id);
    if (!contract) return;
    for (const document of await this.store.activeDocuments(contract.id)) {
      await this.cancel(document, SYSTEM, 'BOOKING_CANCELLED', false);
    }
  }

  /** Contrat et avenants en vigueur signés par les deux parties, intégrité non mise en cause. */
  async isSignedByBothParties(booking: Booking): Promise<boolean> {
    const contract = await this.ensureOrRecord(booking.id);
    if (!contract) return false;
    const documents = await this.store.activeDocuments(contract.id);
    return (
      documents.some((document) => document.sequence === 0) &&
      documents.every(
        (document) => isSigned(document.status) && document.integrityStatus !== 'ANOMALY',
      )
    );
  }

  async sweep(): Promise<ContractSweep> {
    return {
      generated: await this.generateMissing(),
      amended: await this.amendMissing(),
      expired: await this.expireOverdue(),
      reminded: await this.remind(),
      archived: await this.retryArchiving(),
    };
  }

  /** Comme ensure, mais un échec est journalisé (MFC-07A §8) et rend null. */
  async ensureOrRecord(bookingId: string): Promise<Contract | null> {
    try {
      return await this.ensure(bookingId);
    } catch (error) {
      await this.logFailure(bookingId, error);
      return null;
    }
  }

  /**
   * Contrat de la réservation, généré s'il manque (MFC-07A : un contrat par réservation confirmée).
   * Idempotent et sérialisé par réservation.
   */
  async ensure(bookingId: string, actor: Actor = SYSTEM): Promise<Contract | null> {
    return (await this.ensureGenerated(bookingId, actor)).contract;
  }

  private async ensureGenerated(
    bookingId: string,
    actor: Actor,
  ): Promise<{ contract: Contract | null; generated: Generated | null }> {
    const result = await this.store.manager.transaction(async (manager) => {
      await this.store.lockBooking(manager, bookingId);
      const booking = await manager.findOneByOrFail(Booking, { id: bookingId });
      const existing = await this.store.findByBooking(bookingId, manager);
      if (existing && (await this.hasContractDocument(manager, existing))) {
        return { contract: existing, generated: null };
      }
      if (!CONTRACT_STATUSES.includes(booking.status)) {
        return { contract: existing, generated: null };
      }
      const contract = existing ?? (await this.createContract(manager, booking));
      const generated = await this.generator.generate(manager, {
        contract,
        booking,
        sequence: 0,
        reason: 'BOOKING_CONFIRMED',
        actor,
      });
      await manager.update(
        Contract,
        { id: contract.id },
        { generationError: null, generationFailedAt: null },
      );
      return { contract, generated };
    });
    if (result.generated) await this.announce(result.generated, 'BOOKING_CONFIRMED');
    return result;
  }

  /**
   * Modification appliquée (MFC-07C) : contrat non signé → nouvelle version ; sinon avenant, ou
   * nouvelle version de l'avenant encore en attente, comparé aux dernières conditions signées.
   */
  async amend(bookingId: string): Promise<void> {
    const ensured = await this.ensureGenerated(bookingId, SYSTEM);
    const contract = ensured.contract;
    if (!contract || ensured.generated) return;
    const generated = await this.store.manager.transaction(async (manager) => {
      await this.store.lockBooking(manager, bookingId);
      const booking = await manager.findOneByOrFail(Booking, { id: bookingId });
      const documents = await this.store.activeDocuments(contract.id, manager);
      const initial = documents.find((document) => document.sequence === 0);
      if (!initial || initial.status === ContractStatus.Cancelled) return null;
      if (!isSigned(initial.status)) {
        return this.generator.generate(manager, {
          contract,
          booking,
          sequence: 0,
          reason: 'BOOKING_CHANGED',
          actor: SYSTEM,
        });
      }
      return this.generator.generate(manager, {
        contract,
        booking,
        ...this.nextAmendment(documents),
        reason: 'BOOKING_CHANGED',
        actor: SYSTEM,
        amendment: {
          kind: await this.facts.lastChangeKind(manager, bookingId),
          note: null,
          previous: lastSigned(documents),
        },
      });
    });
    if (generated) await this.announce(generated, 'BOOKING_CHANGED');
  }

  /** Avenant manuel de l'administration (MFC-07C §4 « décision administrative »). */
  async manualAmendment(
    contract: Contract,
    actor: Actor,
    reason: string,
    note: string,
  ): Promise<ContractDocument> {
    const generated = await this.store.manager.transaction(async (manager) => {
      await this.store.lockBooking(manager, contract.bookingId);
      const booking = await manager.findOneByOrFail(Booking, { id: contract.bookingId });
      const documents = await this.store.activeDocuments(contract.id, manager);
      const initial = documents.find((document) => document.sequence === 0);
      if (!initial || !isSigned(initial.status)) {
        throw new DomainError(
          'CONTRACT_NOT_SIGNED',
          'Un avenant ne peut être établi qu’une fois le contrat signé : régénérez plutôt le contrat.',
          409,
        );
      }
      const source: AmendmentSource = { kind: 'ADMIN', note, previous: lastSigned(documents) };
      return this.generator.generate(manager, {
        contract,
        booking,
        ...this.nextAmendment(documents),
        reason: 'ADMIN_AMENDMENT',
        actor,
        comment: reason,
        amendment: source,
      });
    });
    await this.announce(generated, 'ADMIN_AMENDMENT');
    return generated.document;
  }

  /** Nouvelle version d'un document non signé, à partir des données actuelles (MFC-07A §9). */
  async regenerate(
    document: ContractDocument,
    actor: Actor,
    reason: GenerationReason,
    comment: string,
  ): Promise<ContractDocument> {
    const contract = await this.store.getContract(document.contractId);
    const generated = await this.store.manager.transaction(async (manager) => {
      await this.store.lockBooking(manager, contract.bookingId);
      const current = await this.store.getDocument(document.id, manager);
      if (current.status === ContractStatus.Superseded)
        throw new ContractRuleError('CONTRACT_VERSION_OBSOLETE');
      if (isSigned(current.status)) throw new ContractRuleError('CONTRACT_ALREADY_SIGNED');
      if (current.status === ContractStatus.Cancelled) {
        throw new ContractRuleError('CONTRACT_NOT_SIGNABLE', { status: current.status });
      }
      const booking = await manager.findOneByOrFail(Booking, { id: contract.bookingId });
      const documents = await this.store.activeDocuments(contract.id, manager);
      return this.generator.generate(manager, {
        contract,
        booking,
        sequence: current.sequence,
        reason,
        actor,
        comment,
        amendment: current.amendment
          ? {
              kind: current.amendment.kind,
              note: current.amendment.note,
              previous: lastSigned(documents.filter((d) => d.sequence < current.sequence)),
            }
          : null,
      });
    });
    await this.announce(generated, reason);
    return generated.document;
  }

  /** Expire un document échu (lecture ou balayage) ; sans effet s'il a changé entre-temps. */
  async expireIfDue(document: ContractDocument): Promise<ContractDocument> {
    if (
      this.store.effective(document) !== ContractStatus.Expired ||
      document.status === ContractStatus.Expired
    ) {
      return document;
    }
    const status = nextContractStatus(document.status, ContractAction.Expire);
    const claimed = await this.store.manager.update(
      ContractDocument,
      { id: document.id, status: document.status },
      { status, expiredAt: this.clock.now() },
    );
    const updated = await this.store.getDocument(document.id);
    if (claimed.affected !== 1) return updated;
    await this.journal.record({
      contractId: document.contractId,
      documentId: document.id,
      type: 'EXPIRED',
      actor: SYSTEM,
      details: { deadline: document.signatureDeadline },
    });
    await this.notifier.expired(updated);
    return updated;
  }

  async cancel(
    document: ContractDocument,
    actor: Actor,
    reason: string,
    notify: boolean,
  ): Promise<ContractDocument> {
    if (![ContractStatus.ToSign, ContractStatus.PartiallySigned].includes(document.status)) {
      return document;
    }
    const status = nextContractStatus(document.status, ContractAction.Cancel);
    const claimed = await this.store.manager.update(
      ContractDocument,
      { id: document.id, status: document.status },
      { status, cancelledAt: this.clock.now(), cancellationReason: reason.slice(0, 500) },
    );
    const updated = await this.store.getDocument(document.id);
    if (claimed.affected !== 1) return updated;
    await this.journal.record({
      contractId: document.contractId,
      documentId: document.id,
      type: 'CANCELLED',
      actor,
      details: { reason },
    });
    if (notify) await this.notifier.cancelled(updated, reason);
    return updated;
  }

  private async announce(generated: Generated, reason: GenerationReason): Promise<void> {
    const replaced = generated.superseded ? (NEW_VERSION_REASONS[reason] ?? 'mise à jour') : null;
    await this.notifier.toSign(generated.document, replaced);
  }

  private async hasContractDocument(manager: EntityManager, contract: Contract): Promise<boolean> {
    const documents = await this.store.activeDocuments(contract.id, manager);
    return documents.some((document) => document.sequence === 0);
  }

  private async createContract(manager: EntityManager, booking: Booking): Promise<Contract> {
    return manager.save(
      manager.create(Contract, {
        bookingId: booking.id,
        number: contractNumber(booking.reference),
        renterId: booking.renterId,
        ownerId: booking.ownerId,
      }),
    );
  }

  /** Avenant en attente : nouvelle version ; sinon avenant suivant. */
  private nextAmendment(documents: ContractDocument[]): { sequence: number } {
    const last = documents.filter((d) => d.sequence > 0).at(-1);
    if (last && !isSigned(last.status) && last.status !== ContractStatus.Cancelled) {
      return { sequence: last.sequence };
    }
    return { sequence: Math.max(0, ...documents.map((d) => d.sequence)) + 1 };
  }

  private async generateMissing(): Promise<number> {
    const rows: { id: string }[] = await this.store.manager.query(
      `SELECT b.id FROM bookings b
       WHERE b.status = ANY($1)
         AND NOT EXISTS (
           SELECT 1 FROM contract_documents d
           WHERE d."bookingId" = b.id AND d.sequence = 0 AND d.status <> 'SUPERSEDED')
       ORDER BY b."startAt" LIMIT 100`,
      [[BookingStatus.Confirmed]],
    );
    let generated = 0;
    for (const { id } of rows) {
      if (await this.ensureOrRecord(id)) generated += 1;
    }
    return generated;
  }

  /** Modification appliquée sans avenant ni nouvelle version (échec rattrapé, MFC-07C §8). */
  private async amendMissing(): Promise<number> {
    const rows: { id: string }[] = await this.store.manager.query(
      `SELECT b.id FROM bookings b
       JOIN contracts c ON c."bookingId" = b.id
       WHERE b.status = ANY($1)
         AND EXISTS (
           SELECT 1 FROM booking_changes ch
           WHERE ch."bookingId" = b.id AND ch.status = 'APPLIED'
             AND ch."appliedAt" > (
               SELECT max(d."generatedAt") FROM contract_documents d WHERE d."contractId" = c.id))
       LIMIT 100`,
      [[BookingStatus.Confirmed, BookingStatus.InProgress]],
    );
    let amended = 0;
    for (const { id } of rows) {
      try {
        await this.amend(id);
        amended += 1;
      } catch (error) {
        await this.logFailure(id, error);
      }
    }
    return amended;
  }

  private async expireOverdue(): Promise<number> {
    let expired = 0;
    for (const document of await this.store.overdue()) {
      const updated = await this.expireIfDue(document);
      if (updated.status === ContractStatus.Expired) expired += 1;
    }
    return expired;
  }

  private async remind(): Promise<number> {
    const hours = this.settings.get('contracts.signatureReminderHoursBefore');
    const now = this.clock.now();
    let reminded = 0;
    for (const document of await this.store.pending()) {
      if (!reminderDue(document.signatureDeadline, hours, now, document.reminderSentAt)) continue;
      const claimed = await this.store.manager.update(
        ContractDocument,
        { id: document.id, status: document.status, reminderSentAt: IsNull() },
        { reminderSentAt: now },
      );
      if (claimed.affected !== 1) continue;
      const missing = missingSigners(await this.store.signedParties(document.id));
      await this.notifier.reminder(document, missing);
      await this.journal.record({
        contractId: document.contractId,
        documentId: document.id,
        type: 'REMINDER_SENT',
        actor: SYSTEM,
        details: { parties: missing },
      });
      reminded += 1;
    }
    return reminded;
  }

  private async retryArchiving(): Promise<number> {
    let archived = 0;
    for (const document of await this.store.signedNotArchived()) {
      const result = await this.archiver.archive(document.id);
      if (result.status === ContractStatus.Archived) archived += 1;
    }
    return archived;
  }

  /** MFC-07A §8 : échec journalisé une fois par cause, alerte technique, reprise au balayage. */
  private async logFailure(bookingId: string, error: unknown): Promise<void> {
    const code =
      error instanceof ContractRuleError || error instanceof DomainError
        ? error.code
        : 'GENERATION_ERROR';
    this.logger.error(`Contrat de la réservation ${bookingId} non généré : ${String(error)}`);
    const booking = await this.store.manager.findOneBy(Booking, { id: bookingId });
    if (!booking) return;
    await this.store.manager
      .createQueryBuilder()
      .insert()
      .into(Contract)
      .values({
        bookingId,
        number: contractNumber(booking.reference),
        renterId: booking.renterId,
        ownerId: booking.ownerId,
      })
      .orIgnore()
      .execute();
    const contract = await this.store.findByBooking(bookingId);
    if (!contract) return;
    const firstOccurrence = contract.generationError !== code;
    await this.store.manager.update(
      Contract,
      { id: contract.id },
      { generationError: code.slice(0, 60), generationFailedAt: this.clock.now() },
    );
    if (!firstOccurrence) return;
    await this.journal.record({
      contractId: contract.id,
      type: 'GENERATION_FAILED',
      actor: SYSTEM,
      details: { code },
    });
    await this.journal.alert(SecurityEventType.ContractGenerationFailed, { bookingId, code });
  }

  /** Erreur HTTP d'un contrat introuvable faute de génération. */
  generationError(contract: Contract | null): DomainError | null {
    return contract?.generationError ? contractGenerationFailed(contract.generationError) : null;
  }
}

/** Dernières conditions signées : avenant signé le plus récent, sinon le contrat. */
function lastSigned(documents: ContractDocument[]): ContractDocument {
  const signed = documents.filter((document) => isSigned(document.status));
  return signed.reduce((latest, document) =>
    document.sequence > latest.sequence ? document : latest,
  );
}
