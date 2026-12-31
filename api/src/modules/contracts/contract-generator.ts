import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { BookingStatus } from '../bookings/domain/booking-status';
import { Booking } from '../bookings/entities/booking.entity';
import { ContractFacts } from './contract-facts';
import { Actor, ContractJournal } from './contract-journal';
import { renderContractPdf } from './contract-pdf';
import { ContractTemplatesService } from './contract-templates.service';
import { applyContractRule } from './contracts.errors';
import {
  AmendmentKind,
  amendmentVariables,
  assertContractData,
  contractVariables,
  DocumentMeta,
} from './domain/contract-data';
import { documentNumber, DocumentKind, signatureDeadline } from './domain/contract-deadlines';
import { sha256Hex } from './domain/contract-integrity';
import { ContractAction, ContractStatus, nextContractStatus } from './domain/contract-status';
import { renderSections, TemplateType } from './domain/contract-template';
import { ContractDocument, GenerationReason } from './entities/contract-document.entity';
import { Contract } from './entities/contract.entity';

export interface AmendmentSource {
  kind: AmendmentKind;
  note: string | null;
  /** Dernière version signée : conditions en vigueur, base de la comparaison. */
  previous: ContractDocument;
}

export interface GenerateCommand {
  contract: Contract;
  booking: Booking;
  sequence: number;
  reason: GenerationReason;
  actor: Actor;
  comment?: string | null;
  amendment?: AmendmentSource | null;
}

export interface Generated {
  document: ContractDocument;
  superseded: ContractDocument | null;
}

/**
 * Génération d'une version (MFC-07A §5) : données figées de la réservation, fusion avec le modèle
 * publié, PDF reproductible, empreinte SHA-256, stockage privé chiffré. La version précédente du
 * même document, non signée, devient obsolète (MFC-07B §7). À appeler sous le verrou du contrat.
 */
@Injectable()
export class ContractGenerator {
  constructor(
    private readonly facts: ContractFacts,
    private readonly templates: ContractTemplatesService,
    private readonly storage: PrivateFileStorage,
    private readonly journal: ContractJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async generate(manager: EntityManager, command: GenerateCommand): Promise<Generated> {
    const { contract, booking, sequence, amendment } = command;
    const kind = sequence === 0 ? DocumentKind.Contract : DocumentKind.Amendment;
    const data = await this.facts.collect(manager, booking);
    applyContractRule(() => assertContractData(data));
    const language = await this.facts.language(manager, booking, contract.id);
    const template = await this.templates.active(
      kind === DocumentKind.Contract ? TemplateType.Rental : TemplateType.Amendment,
      data.vehicle.countryCode,
      language,
    );
    const previousVersion = await manager.findOne(ContractDocument, {
      where: { contractId: contract.id, sequence },
      order: { version: 'DESC' },
    });
    const generatedAt = this.clock.now();
    const meta: DocumentMeta = {
      number: documentNumber(contract.number, sequence),
      version: (previousVersion?.version ?? 0) + 1,
      generatedAt,
    };
    const variables = amendment
      ? amendmentVariables(
          {
            sequence,
            kind: amendment.kind,
            note: amendment.note,
            previous: amendment.previous.data,
            current: data,
          },
          meta,
          contract.number,
          language,
        )
      : contractVariables(data, meta, language);
    const sections = applyContractRule(() => renderSections(template.sections, variables));
    const pdf = await renderContractPdf({
      title: template.title,
      number: meta.number,
      version: meta.version,
      language,
      generatedAt,
      sections,
    });
    const superseded = await this.supersede(manager, previousVersion, command.actor);
    const storageKey = await this.storage.save('contracts', 'pdf', pdf);
    const document = await manager.save(
      manager.create(ContractDocument, {
        contractId: contract.id,
        bookingId: booking.id,
        renterId: booking.renterId,
        ownerId: booking.ownerId,
        kind,
        sequence,
        version: meta.version,
        number: meta.number,
        status: ContractStatus.ToSign,
        templateId: template.id,
        templateVersion: template.version,
        title: template.title,
        language,
        data,
        amendment: amendment
          ? {
              kind: amendment.kind,
              note: amendment.note,
              previousDocumentId: amendment.previous.id,
              previous: amendment.previous.data,
            }
          : null,
        sections,
        storageKey,
        sha256: sha256Hex(pdf),
        sizeBytes: pdf.length,
        generatedAt,
        generatedById: command.actor.id,
        generationReason: command.reason,
        generationComment: command.comment ?? null,
        supersedesId: superseded?.id ?? null,
        signatureDeadline: this.deadline(kind, booking, generatedAt),
      }),
    );
    await this.journal.record(
      {
        contractId: contract.id,
        documentId: document.id,
        type: 'GENERATED',
        actor: command.actor,
        details: {
          number: document.number,
          version: document.version,
          reason: command.reason,
          templateId: template.id,
          templateVersion: template.version,
          sha256: document.sha256,
        },
      },
      manager,
    );
    return { document, superseded };
  }

  private async supersede(
    manager: EntityManager,
    previous: ContractDocument | null,
    actor: Actor,
  ): Promise<ContractDocument | null> {
    if (!previous || previous.status === ContractStatus.Superseded) return null;
    const status = applyContractRule(() =>
      nextContractStatus(previous.status, ContractAction.Supersede),
    );
    await manager.update(
      ContractDocument,
      { id: previous.id },
      { status, supersededAt: this.clock.now() },
    );
    await this.journal.record(
      { contractId: previous.contractId, documentId: previous.id, type: 'SUPERSEDED', actor },
      manager,
    );
    return previous;
  }

  private deadline(kind: DocumentKind, booking: Booking, generatedAt: Date): Date {
    return signatureDeadline(
      {
        kind,
        startAt: booking.startAt,
        rentalStarted: booking.status === BookingStatus.InProgress,
        generatedAt,
      },
      {
        graceHoursAfterStart: this.settings.get('contracts.signatureGraceHoursAfterStart'),
        amendmentSignatureHours: this.settings.get('contracts.amendmentSignatureHours'),
        minWindowHours: this.settings.get('contracts.minSignatureWindowHours'),
      },
    );
  }
}
