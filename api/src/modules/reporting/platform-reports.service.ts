import { HttpStatus, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, LessThanOrEqual, Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { DomainError, forbidden, notFound } from '../../common/errors/domain-error';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { firstRun, nextRun, ReportFormat, reportPeriod } from '../insights/domain/owner-report';
import { daysIn } from '../insights/domain/owner-stats';
import { renderReport, REPORT_MIME } from '../insights/report-file';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { localDate } from '../vehicles/domain/vehicle-pricing';
import { cellOf, PLATFORM_REPORTS, PlatformReport, totalOf } from './domain/platform-reports';
import { PlatformReportSchedule } from './entities/platform-report-schedule.entity';
import { PeriodDto, PlatformReportDto, PlatformScheduleDto } from './reporting.dto';

const MAX_DAYS = 1098;
const isStaff = (roles: UserRole[]) =>
  roles.includes(UserRole.Admin) || roles.includes(UserRole.Support);

/** Rapports opérationnels et financiers de la plateforme (MFC-14), à la demande ou programmés. */
@Injectable()
export class PlatformReportsService implements OnModuleInit {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    @InjectRepository(PlatformReportSchedule)
    private readonly schedules: Repository<PlatformReportSchedule>,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationService,
    private readonly tasks: PeriodicTasks,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.tasks.register({ name: 'Rapports de la plateforme', run: () => this.runSchedules() });
  }

  catalog(user: AuthUser) {
    return Object.values(PlatformReport)
      .filter((code) => this.allowed(user.roles, code))
      .map((code) => {
        const { title, financial, columns } = PLATFORM_REPORTS[code];
        return { code, title, financial, columns };
      });
  }

  async file(user: AuthUser, code: PlatformReport, dto: PlatformReportDto) {
    this.assertAllowed(user.roles, code);
    this.assertPeriod(dto);
    const { format = ReportFormat.Csv, from, to, city, category } = dto;
    const definition = PLATFORM_REPORTS[code];
    const limit = this.settings.get('insights.reportMaxRows');
    const { records, fields } = await this.read(definition.sql, [
      from,
      to,
      this.settings.get('bookings.defaultTimezone'),
      limit + 1,
      city ?? null,
      category ?? null,
    ]);
    // Un rapport coupé sans le dire serait faux : la période doit être réduite.
    if (records.length > limit) {
      throw new DomainError(
        'REPORT_TOO_LARGE',
        `Ce rapport dépasse ${limit} lignes. Choisissez une période plus courte.`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const rows = records.map((record) => fields.map((_, index) => cellOf(record[index])));
    const table = {
      title: definition.title,
      columns: definition.columns,
      rows,
      summary: totalOf(definition, rows),
    };
    return {
      content: await renderReport(format, table, { from, to }, this.clock.now()),
      mime: REPORT_MIME[format],
      filename: `wayicar-${code.toLowerCase()}-${from}-${to}.${format.toLowerCase()}`,
    };
  }

  assertPeriod(period: PeriodDto): void {
    if (period.to >= period.from && daysIn(period) <= MAX_DAYS) return;
    throw new DomainError('PERIOD_INVALID', 'Choisissez une période de 3 ans au plus.');
  }

  listSchedules(userId: string) {
    return this.schedules.find({ where: { userId }, order: { createdAt: 'ASC' } });
  }

  schedule(user: AuthUser, dto: PlatformScheduleDto) {
    this.assertAllowed(user.roles, dto.report);
    const nextRunOn = firstRun(dto.frequency, this.today());
    return this.schedules.save(this.schedules.create({ ...dto, userId: user.id, nextRunOn }));
  }

  async unschedule(userId: string, id: string): Promise<void> {
    const { affected } = await this.schedules.delete({ id, userId });
    if (!affected) throw notFound('SCHEDULE_NOT_FOUND', 'Rapport programmé introuvable.');
  }

  /** Une personne qui n'a plus ses droits perd aussi ses rapports programmés. */
  private async runSchedules(): Promise<void> {
    const today = this.today();
    for (const due of await this.schedules.findBy({ nextRunOn: LessThanOrEqual(today) })) {
      const user = await this.database.manager.findOneBy(User, { id: due.userId });
      if (user?.status !== UserStatus.Active || !this.allowed(user.roles, due.report)) {
        await this.schedules.delete({ id: due.id });
        continue;
      }
      const { affected } = await this.schedules.update(
        { id: due.id, nextRunOn: due.nextRunOn },
        { nextRunOn: nextRun(due.frequency, today) },
      );
      if (!affected) continue;
      const { from, to } = reportPeriod(due.frequency, due.nextRunOn);
      await this.notifications.notify({
        userId: due.userId,
        template: NotificationTemplate.PlatformReportReady,
        params: { report: PLATFORM_REPORTS[due.report].title, from, to },
        eventKey: `platform-report:${due.id}:${due.nextRunOn}`,
      });
    }
  }

  /** Lignes en tableaux : deux colonnes de même nom SQL (`reference`) ne s'écrasent pas. */
  private async read(sql: string, parameters: unknown[]) {
    const runner = this.database.createQueryRunner('slave');
    try {
      const client = (await runner.connect()) as {
        query(config: object): Promise<{ rows: unknown[][]; fields: unknown[] }>;
      };
      const { rows, fields } = await client.query({
        text: sql,
        values: parameters,
        rowMode: 'array',
      });
      return { records: rows, fields };
    } finally {
      await runner.release();
    }
  }

  private assertAllowed(roles: UserRole[], code: PlatformReport): void {
    if (!this.allowed(roles, code)) {
      throw forbidden('FORBIDDEN', 'Ce rapport est réservé aux administrateurs.');
    }
  }

  private allowed(roles: UserRole[], code: PlatformReport): boolean {
    return PLATFORM_REPORTS[code].financial ? roles.includes(UserRole.Admin) : isStaff(roles);
  }

  private today(): string {
    return localDate(this.clock.now(), this.settings.get('bookings.defaultTimezone'));
  }
}
