import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { DashboardView, METRIC_CODES, metric, MetricCode } from './domain/metrics';

/** Lecture des indicateurs (MFC-13C). */
@Injectable()
export class MetricsService {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly clock: Clock,
  ) {}

  async value(code: MetricCode): Promise<number> {
    const { sql } = metric(code);
    // PostgreSQL refuse un paramètre que la requête n'utilise pas.
    const parameters = sql.includes('$1') ? [this.clock.now()] : [];
    const [row] = await this.database.query<{ value: string }[]>(sql, parameters);
    return Number(row.value);
  }

  async dashboard(view: DashboardView) {
    const codes = METRIC_CODES.filter((code) => metric(code).views.includes(view));
    const indicators = await Promise.all(
      codes.map(async (code) => {
        const { label, unit } = metric(code);
        return { code, label, unit, value: await this.value(code) };
      }),
    );
    return { view, at: this.clock.now(), indicators };
  }
}
