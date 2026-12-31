import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { growth, projection, share } from './domain/analytics';
import { PeriodDto } from './reporting.dto';

const RENTED = `('CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'DISPUTED')`;
const during = (column: string) =>
  `(${column} AT TIME ZONE $3)::date BETWEEN $1::date AND $2::date`;
const FILTER = `($4::text IS NULL OR lower(v.city) = lower($4::text)) AND ($5::text IS NULL OR v.category = $5::text)`;

type Numbers = Record<string, string | null>;

/** Analyses de la plateforme (MFC-14 §3) : taux, tendances, villes, catégories et heures de demande. */
@Injectable()
export class AnalyticsService {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly settings: SettingsService,
  ) {}

  async overview({ from, to, city, category }: PeriodDto) {
    const parameters = [
      from,
      to,
      this.settings.get('bookings.defaultTimezone'),
      city ?? null,
      category ?? null,
    ];
    const read = <T>(sql: string) => this.database.query<T[]>(sql, parameters);
    const [[rates], [occupancy], [retention], months, cities, categories, demand] =
      await Promise.all([
        read<Numbers>(
          `SELECT COUNT(*) AS requests,
                  COUNT(*) FILTER (WHERE b."confirmedAt" IS NOT NULL) AS confirmed,
                  COUNT(*) FILTER (WHERE b.status = 'CANCELLED' AND b."confirmedAt" IS NOT NULL) AS cancelled
             FROM bookings b JOIN vehicles v ON v.id = b."vehicleId"
            WHERE ${during('b."createdAt"')} AND ${FILTER}`,
        ),
        read<Numbers>(OCCUPANCY),
        read<Numbers>(
          `SELECT COUNT(*) AS renters, COUNT(*) FILTER (WHERE rentals > 1) AS returning FROM (
             SELECT b."renterId", COUNT(*) AS rentals
               FROM bookings b JOIN vehicles v ON v.id = b."vehicleId"
              WHERE b.status IN ${RENTED} AND (b."startAt" AT TIME ZONE $3)::date <= $2::date AND ${FILTER}
              GROUP BY b."renterId"
             HAVING bool_or(${during('b."startAt"')})) active`,
        ),
        read<Numbers & { month: string }>(
          `SELECT to_char(m, 'YYYY-MM') AS month, COUNT(b.id) AS bookings,
                  COALESCE(SUM(b.subtotal), 0) AS volume
             FROM generate_series(date_trunc('month', $1::date), $2::date, interval '1 month') m
             LEFT JOIN (SELECT b.id, b.subtotal, b."startAt" FROM bookings b
                          JOIN vehicles v ON v.id = b."vehicleId"
                         WHERE b.status IN ${RENTED} AND ${FILTER}) b
                    ON date_trunc('month', b."startAt" AT TIME ZONE $3) = m
            GROUP BY m ORDER BY m`,
        ),
        read<Numbers & { name: string }>(breakdown('v.city')),
        read<Numbers & { name: string }>(breakdown('v.category')),
        read<Numbers>(
          `SELECT EXTRACT(ISODOW FROM b."createdAt" AT TIME ZONE $3) AS weekday,
                  EXTRACT(HOUR FROM b."createdAt" AT TIME ZONE $3) AS hour, COUNT(*) AS requests
             FROM bookings b JOIN vehicles v ON v.id = b."vehicleId"
            WHERE ${during('b."createdAt"')} AND ${FILTER} GROUP BY 1, 2 ORDER BY 1, 2`,
        ),
      ]);
    const series = months.map(({ month, bookings, volume }) => ({
      month,
      bookings: Number(bookings),
      volume: Number(volume),
    }));
    return {
      period: { from, to },
      conversionPercent: share(Number(rates.confirmed), Number(rates.requests)),
      cancellationPercent: share(Number(rates.cancelled), Number(rates.confirmed)),
      occupancyPercent: share(Number(occupancy.rented), Number(occupancy.available)),
      retentionPercent: share(Number(retention.returning), Number(retention.renters)),
      months: series,
      growthPercent: growth(series.map(({ volume }) => volume)),
      /** Prolongement de la tendance, pas une promesse : null sous trois mois. */
      nextMonthVolume: projection(series.map(({ volume }) => volume)),
      cities: cities.map(toBreakdown),
      categories: categories.map(toBreakdown),
      demand: demand.map(({ weekday, hour, requests }) => ({
        weekday: Number(weekday),
        hour: Number(hour),
        requests: Number(requests),
      })),
    };
  }
}

/** Jours loués sur jours publiés, chaque véhicule comptant depuis sa publication. */
const OCCUPANCY = `
  WITH days AS (SELECT d::date AS day FROM generate_series($1::date, $2::date, interval '1 day') d)
  SELECT COUNT(*) AS available,
         COUNT(*) FILTER (WHERE EXISTS (
           SELECT 1 FROM bookings b
            WHERE b."vehicleId" = v.id AND b.status IN ${RENTED}
              AND days.day BETWEEN (b."startAt" AT TIME ZONE $3)::date
                               AND ((b."endAt" - interval '1 second') AT TIME ZONE $3)::date)) AS rented
    FROM vehicles v JOIN days ON days.day >= (v."publishedAt" AT TIME ZONE $3)::date
     AND days.day < COALESCE((COALESCE(v."archivedAt", v."deletedAt") AT TIME ZONE $3)::date, 'infinity'::date)
   WHERE ${FILTER}`;

const breakdown = (column: string) =>
  `SELECT ${column} AS name, COUNT(*) AS bookings, SUM(b.subtotal) AS volume
     FROM bookings b JOIN vehicles v ON v.id = b."vehicleId"
    WHERE b.status IN ${RENTED} AND ${during('b."startAt"')} AND ${FILTER} AND ${column} IS NOT NULL
    GROUP BY 1 ORDER BY volume DESC, name LIMIT 20`;

const toBreakdown = (row: Numbers & { name: string }) => ({
  name: row.name,
  bookings: Number(row.bookings),
  volume: Number(row.volume),
});
