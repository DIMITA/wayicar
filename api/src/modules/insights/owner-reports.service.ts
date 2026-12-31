import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, MoreThan, Not, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { vehicleNotFound } from '../vehicles/vehicles.errors';
import {
  firstRun,
  nextRun,
  REPORT_TITLES,
  ReportFormat,
  reportPeriod,
  ReportType,
} from './domain/owner-report';
import { daysIn, StatsPeriod } from './domain/owner-stats';
import { OwnerReport, OwnerReportSchedule } from './entities/owner-insights.entity';
import { InsightReportDto, ReportScheduleDto } from './insights.dto';
import {
  periodInvalid,
  reportExpired,
  reportNotFound,
  scheduleNotFound,
  tooManyReports,
  tooManySchedules,
} from './insights.errors';
import { OwnerFacts } from './owner-facts';
import { renderReport, REPORT_MIME } from './report-file';
import { ReportTables } from './report-tables';

const DAY_MS = 86_400_000;
const MAX_DAYS = 731;
const MAX_SCHEDULES = 10;
const LIST_LIMIT = 50;
const FOLDER = 'reports';

interface ReportRequest {
  type: ReportType;
  format: ReportFormat;
  period: StatsPeriod;
  vehicleId?: string;
  scheduleId?: string;
}

/** Rapports à la demande et programmés (MFC-12N) : fichiers privés, retirés à l'échéance. */
@Injectable()
export class OwnerReportsService implements OnModuleInit {
  constructor(
    @InjectRepository(OwnerReport) private readonly reports: Repository<OwnerReport>,
    @InjectRepository(OwnerReportSchedule)
    private readonly schedules: Repository<OwnerReportSchedule>,
    private readonly tables: ReportTables,
    private readonly facts: OwnerFacts,
    private readonly files: PrivateFileStorage,
    private readonly notifications: NotificationService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    private readonly tasks: PeriodicTasks,
  ) {}

  onModuleInit(): void {
    this.tasks.register({ name: 'Rapports programmés', run: () => this.runSchedules() });
    this.tasks.register({ name: 'Rapports échus', run: () => this.removeExpired() });
  }

  async create(ownerId: string, dto: InsightReportDto) {
    const period = { from: dto.from, to: dto.to };
    if (period.to < period.from || daysIn(period) > MAX_DAYS) throw periodInvalid(MAX_DAYS);
    if (dto.vehicleId) {
      const owned = await this.facts.vehicles(ownerId, { vehicleId: dto.vehicleId });
      if (!owned.length) throw vehicleNotFound();
    }
    const since = new Date(this.clock.now().getTime() - DAY_MS);
    const recent = await this.reports.countBy({ ownerId, createdAt: MoreThan(since) });
    if (recent >= this.settings.get('insights.maxReportsPerDay')) throw tooManyReports();
    return this.view(await this.generate(ownerId, { ...dto, period }));
  }

  async list(ownerId: string) {
    const reports = await this.reports.find({
      where: { ownerId },
      order: { createdAt: 'DESC' },
      take: LIST_LIMIT,
    });
    return reports.map((report) => this.view(report));
  }

  async file(ownerId: string, id: string) {
    const report = await this.reports.findOneBy({ id, ownerId });
    if (!report) throw reportNotFound();
    if (!report.storageKey || report.expiresAt <= this.clock.now()) throw reportExpired();
    const content = await this.files.read(report.storageKey);
    await this.reports.update({ id }, { downloadedAt: this.clock.now() });
    const extension = report.format.toLowerCase();
    return {
      content,
      mime: REPORT_MIME[report.format],
      filename: `wayicar-${report.type.toLowerCase()}-${report.from}-${report.to}.${extension}`,
    };
  }

  listSchedules(ownerId: string): Promise<OwnerReportSchedule[]> {
    return this.schedules.find({ where: { ownerId }, order: { createdAt: 'ASC' } });
  }

  async schedule(ownerId: string, dto: ReportScheduleDto): Promise<OwnerReportSchedule> {
    if ((await this.schedules.countBy({ ownerId })) >= MAX_SCHEDULES) throw tooManySchedules();
    const nextRunOn = firstRun(dto.frequency, this.facts.today());
    return this.schedules.save(this.schedules.create({ ...dto, ownerId, nextRunOn }));
  }

  async unschedule(ownerId: string, id: string): Promise<void> {
    const { affected } = await this.schedules.delete({ id, ownerId });
    if (!affected) throw scheduleNotFound();
  }

  /** L'échéance avance avant la préparation : deux balayages ne préparent pas le même rapport. */
  private async runSchedules(): Promise<void> {
    const today = this.facts.today();
    for (const due of await this.schedules.findBy({ nextRunOn: LessThanOrEqual(today) })) {
      const claimed = await this.schedules.update(
        { id: due.id, nextRunOn: due.nextRunOn },
        { nextRunOn: nextRun(due.frequency, today) },
      );
      if (!claimed.affected) continue;
      const report = await this.generate(due.ownerId, {
        type: due.type,
        format: due.format,
        period: reportPeriod(due.frequency, due.nextRunOn),
        scheduleId: due.id,
      });
      await this.notifications.notify({
        userId: due.ownerId,
        template: NotificationTemplate.OwnerReportReady,
        params: { report: REPORT_TITLES[due.type], from: report.from, to: report.to },
        link: { type: 'REPORT', id: report.id },
        eventKey: `owner-report:${report.id}`,
      });
    }
  }

  private async removeExpired(): Promise<void> {
    const expired = await this.reports.findBy({
      storageKey: Not(IsNull()),
      expiresAt: LessThanOrEqual(this.clock.now()),
    });
    for (const report of expired) {
      await this.files.remove(report.storageKey!);
      await this.reports.update({ id: report.id }, { storageKey: null });
    }
  }

  private async generate(ownerId: string, request: ReportRequest): Promise<OwnerReport> {
    const { type, format, period, vehicleId, scheduleId } = request;
    const now = this.clock.now();
    const table = await this.tables.build(ownerId, type, period, vehicleId);
    const content = await renderReport(format, table, period, now);
    const storageKey = await this.files.save(FOLDER, format.toLowerCase(), content);
    const retentionMs = this.settings.get('insights.reportRetentionDays') * DAY_MS;
    return this.reports.save(
      this.reports.create({
        ownerId,
        type,
        format,
        ...period,
        vehicleId: vehicleId ?? null,
        scheduleId: scheduleId ?? null,
        rowCount: table.rows.length,
        storageKey,
        expiresAt: new Date(now.getTime() + retentionMs),
        downloadedAt: null,
      }),
    );
  }

  private view(report: OwnerReport) {
    const { storageKey, ownerId: _, owner: __, ...rest } = report;
    return {
      ...rest,
      title: REPORT_TITLES[report.type],
      available: !!storageKey && report.expiresAt > this.clock.now(),
    };
  }
}
