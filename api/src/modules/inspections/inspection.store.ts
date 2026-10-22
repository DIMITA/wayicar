import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { InspectionZone, missingItems } from './domain/inspection-checklist';
import { MediaStatus } from './domain/inspection-media';
import { InspectionDamage } from './entities/inspection-damage.entity';
import { InspectionMedia } from './entities/inspection-media.entity';
import { InspectionReport } from './entities/inspection-report.entity';
import { Inspection, InspectionPhase } from './entities/inspection.entity';
import { inspectionNotFound } from './inspections.errors';

const LIVE_MEDIA = [MediaStatus.Validated, MediaStatus.Archived];

/** Lecture et verrouillage des états des lieux, partagés par le cœur et les services. */
@Injectable()
export class InspectionStore {
  constructor(
    @InjectRepository(Inspection) readonly inspections: Repository<Inspection>,
    @InjectRepository(InspectionMedia) readonly media: Repository<InspectionMedia>,
    @InjectRepository(InspectionDamage) readonly damages: Repository<InspectionDamage>,
    @InjectRepository(InspectionReport) readonly reports: Repository<InspectionReport>,
    private readonly settings: SettingsService,
  ) {}

  get manager(): EntityManager {
    return this.inspections.manager;
  }

  find(bookingId: string, phase: InspectionPhase): Promise<Inspection | null> {
    return this.inspections.findOneBy({ bookingId, phase });
  }

  async get(bookingId: string, phase: InspectionPhase): Promise<Inspection> {
    const inspection = await this.find(bookingId, phase);
    if (!inspection) throw inspectionNotFound();
    return inspection;
  }

  async lock(manager: EntityManager, id: string): Promise<Inspection> {
    const inspection = await manager
      .getRepository(Inspection)
      .createQueryBuilder('inspection')
      .setLock('pessimistic_write')
      .where('inspection.id = :id', { id })
      .getOne();
    if (!inspection) throw inspectionNotFound();
    return inspection;
  }

  liveMedia(inspectionId: string, manager?: EntityManager): Promise<InspectionMedia[]> {
    return (manager ?? this.manager).find(InspectionMedia, {
      where: { inspectionId, status: In(LIVE_MEDIA) },
      order: { createdAt: 'ASC' },
    });
  }

  damagesOf(inspectionId: string, manager?: EntityManager): Promise<InspectionDamage[]> {
    return (manager ?? this.manager).find(InspectionDamage, {
      where: { inspectionId },
      order: { createdAt: 'ASC' },
    });
  }

  photographedZones(media: readonly InspectionMedia[]): InspectionZone[] {
    return [...new Set(media.filter((item) => item.kind === 'PHOTO').map((item) => item.zone))];
  }

  missing(inspection: Inspection, media: readonly InspectionMedia[]): string[] {
    return missingItems({
      requiredZones: this.settings.get('inspections.requiredZones'),
      photographedZones: this.photographedZones(media),
      mileageKm: inspection.mileageKm,
      fuelLevel: inspection.fuelLevel,
    });
  }

  report(bookingId: string): Promise<InspectionReport | null> {
    return this.reports.findOneBy({ bookingId });
  }
}
