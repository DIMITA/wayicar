import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CsvValue } from '../../common/csv/csv';
import { SettingsService } from '../../settings/settings.service';
import { LedgerAccount, LedgerMovement } from '../payments/domain/ledger';
import { currentDocumentOf, documentValidity } from '../vehicles/domain/vehicle-documents';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehicleCompliance } from '../vehicles/vehicle-compliance';
import { REPORT_TITLES, ReportType } from './domain/owner-report';
import { StatsPeriod } from './domain/owner-stats';
import { DOCUMENT_LABELS, VALIDITY_LABELS } from './owner-dashboard.service';
import { OwnerFacts, vehicleLabel } from './owner-facts';
import { OwnerStatisticsService } from './owner-statistics.service';
import { ReportTable } from './report-file';

type Row = CsvValue[];
type RowQuery = { columns: string[]; sql: string };

/** Lignes d'une période, au jour local. $1 propriétaire, $2 véhicules, $3 à $4 dates, $5 fuseau, $6 limite. */
const inPeriod = (column: string) =>
  `(${column} AT TIME ZONE $5)::date BETWEEN $3::date AND $4::date`;

const QUERIES = {
  [ReportType.Bookings]: {
    columns: [
      'Réservation',
      'Véhicule',
      'Locataire',
      'Statut',
      'Départ',
      'Retour',
      'Location et options',
      'Commission',
      'Net prévu',
      'Demandée le',
    ],
    sql: `SELECT b.reference, v.brand || ' ' || v.model, r."firstName", b.status, b."startAt",
                 b."endAt", b.subtotal, b."commissionAmount", b."ownerPayoutAmount", b."createdAt"
            FROM bookings b JOIN vehicles v ON v.id = b."vehicleId" JOIN users r ON r.id = b."renterId"
           WHERE b."ownerId" = $1 AND b."vehicleId" = ANY($2) AND ${inPeriod('b."startAt"')}
           ORDER BY b."startAt" DESC LIMIT $6`,
  },
  [ReportType.Maintenance]: {
    columns: [
      'Véhicule',
      'Type',
      'État',
      'Début',
      'Fin',
      'Coût',
      'Prestataire',
      'Kilométrage',
      'Description',
      'Suite donnée',
    ],
    sql: `SELECT v.brand || ' ' || v.model, m.type, m.state, m."startAt", m."endAt", m.cost, m.provider,
                 m."mileageKm", m.description,
                 m.resolution
            FROM vehicle_maintenances m JOIN vehicles v ON v.id = m."vehicleId"
           WHERE v."ownerId" = $1 AND m."vehicleId" = ANY($2) AND ${inPeriod('m."startAt"')}
           ORDER BY m."startAt" DESC LIMIT $6`,
  },
  [ReportType.Reviews]: {
    columns: ['Véhicule', 'Publié le', 'Note', 'Commentaire', 'Votre réponse'],
    sql: `SELECT v.brand || ' ' || v.model, a."publishedAt", a.rating, a.comment, a.response
            FROM reviews a JOIN vehicles v ON v.id = a."vehicleId"
           WHERE a."subjectId" = $1 AND a."vehicleId" = ANY($2) AND a."authorRole" = 'RENTER'
             AND a.status = 'PUBLISHED' AND ${inPeriod('a."publishedAt"')}
           ORDER BY a."publishedAt" DESC LIMIT $6`,
  },
  [ReportType.Incidents]: {
    columns: [
      'Litige',
      'Véhicule',
      'Réservation',
      'Motif',
      'Gravité',
      'Statut',
      'Montant réclamé',
      'Caution retenue',
      'Ouvert le',
      'Décidé le',
    ],
    sql: `SELECT d.reference, v.brand || ' ' || v.model, b.reference, d.category, d.severity,
                 d.status, d."claimedAmount", d."retainedDepositAmount", d."createdAt", d."decidedAt"
            FROM disputes d JOIN vehicles v ON v.id = d."vehicleId" JOIN bookings b ON b.id = d."bookingId"
           WHERE d."ownerId" = $1 AND d."vehicleId" = ANY($2) AND ${inPeriod('d."createdAt"')}
           ORDER BY d."createdAt" DESC LIMIT $6`,
  },
  [ReportType.Financial]: {
    columns: [
      'Réservation',
      'Véhicule',
      'Brut',
      'Commission',
      'Frais d’encaissement',
      'Net',
      'Caution retenue',
      'Versé',
    ],
    sql: `SELECT b.reference, v.brand || ' ' || v.model, m.net + m.commission + m.fees, m.commission,
                 m.fees, m.net, m.retained, m.paid
            FROM (SELECT e."bookingId",
                         ${sumOf(`e.account = '${LedgerAccount.PlatformCommission}'`, -1)} AS commission,
                         ${sumOf(payable(LedgerMovement.ProviderFee), 1)} AS fees,
                         ${sumOf(payable(LedgerMovement.OwnerEarning, LedgerMovement.ProviderFee), -1)} AS net,
                         ${sumOf(payable(LedgerMovement.DepositRetained), -1)} AS retained,
                         ${sumOf(payable(LedgerMovement.Payout, LedgerMovement.PayoutReversed), 1)} AS paid,
                         MAX(e."createdAt") AS last
                    FROM ledger_entries e JOIN bookings own ON own.id = e."bookingId"
                   WHERE own."ownerId" = $1 AND own."vehicleId" = ANY($2)
                     AND ${inPeriod('e."createdAt"')}
                   GROUP BY e."bookingId") m
            JOIN bookings b ON b.id = m."bookingId" JOIN vehicles v ON v.id = b."vehicleId"
           ORDER BY m.last DESC LIMIT $6`,
  },
} satisfies Partial<Record<ReportType, RowQuery>>;

function payable(...movements: LedgerMovement[]): string {
  const list = movements.map((movement) => `'${movement}'`).join(', ');
  return `e.account = '${LedgerAccount.OwnerPayable}' AND e.movement IN (${list})`;
}

function sumOf(condition: string, sign: 1 | -1): string {
  return `COALESCE(${sign} * SUM(e.amount) FILTER (WHERE ${condition}), 0)::float8`;
}

/** Contenu des rapports (MFC-12N), limité aux véhicules du propriétaire. */
@Injectable()
export class ReportTables {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly facts: OwnerFacts,
    private readonly stats: OwnerStatisticsService,
    private readonly compliance: VehicleCompliance,
    private readonly settings: SettingsService,
  ) {}

  async build(
    ownerId: string,
    type: ReportType,
    period: StatsPeriod,
    vehicleId?: string,
  ): Promise<ReportTable> {
    const title = REPORT_TITLES[type];
    if (type === ReportType.Performance) {
      return { title, ...(await this.performance(ownerId, period, vehicleId)) };
    }
    const vehicles = await this.facts.vehicles(ownerId, { vehicleId });
    if (type === ReportType.Compliance) return { title, ...(await this.documents(vehicles)) };
    const { columns, sql } = QUERIES[type];
    const rows = await this.rows(sql, ownerId, vehicles, period);
    return { title, columns, rows, summary: summaryOf(type, rows) };
  }

  /** Lignes en tableaux : deux colonnes peuvent porter le même nom SQL. */
  private async rows(sql: string, ownerId: string, vehicles: Vehicle[], period: StatsPeriod) {
    const runner = this.db.createQueryRunner();
    try {
      const client = (await runner.connect()) as {
        query(config: object): Promise<{ rows: Row[] }>;
      };
      const { rows } = await client.query({
        text: sql,
        values: [
          ownerId,
          vehicles.map((vehicle) => vehicle.id),
          period.from,
          period.to,
          this.facts.timezone(),
          this.settings.get('insights.reportMaxRows'),
        ],
        rowMode: 'array',
      });
      return rows;
    } finally {
      await runner.release();
    }
  }

  private async performance(ownerId: string, period: StatsPeriod, vehicleId?: string) {
    const stats = await this.stats.statistics(ownerId, period, { vehicleId });
    return {
      columns: [
        'Véhicule',
        'Immatriculation',
        'Locations',
        'Jours loués',
        'Occupation (%)',
        'Brut',
        'Net',
        'Net période précédente',
        'Note',
        'Avis',
      ],
      rows: stats.vehicles.map((vehicle): Row => [
        vehicle.label,
        vehicle.plateNumber,
        vehicle.rentals,
        vehicle.rentedDays,
        vehicle.occupancyPercent,
        vehicle.gross,
        vehicle.net,
        vehicle.previousNet,
        vehicle.rating,
        vehicle.reviewCount,
      ]),
      summary: [
        ['Revenu net', stats.revenue.net],
        ['Locations', stats.bookings.rentals],
        ['Occupation (%)', stats.occupancy.percent],
      ] as [string, CsvValue][],
    };
  }

  private async documents(vehicles: Vehicle[]) {
    const reminderDays = this.settings.get('vehicles.documentExpiryReminderDays');
    const rows: Row[] = [];
    for (const vehicle of vehicles) {
      const { documents, required } = await this.compliance.documentSituation(vehicle);
      const types = new Set([...required, ...documents.map((document) => document.type)]);
      for (const type of types) {
        const document = currentDocumentOf(documents, type);
        rows.push([
          vehicleLabel(vehicle),
          vehicle.plateNumber,
          DOCUMENT_LABELS[type],
          required.includes(type) ? 'oui' : 'non',
          VALIDITY_LABELS[documentValidity(document, this.facts.today(), reminderDays)],
          document?.expiryDate ?? null,
        ]);
      }
    }
    return {
      columns: ['Véhicule', 'Immatriculation', 'Document', 'Obligatoire', 'État', 'Expire le'],
      rows,
    };
  }
}

function summaryOf(type: ReportType, rows: Row[]): [string, CsvValue][] {
  const total = (index: number) => rows.reduce((sum, row) => sum + Number(row[index] ?? 0), 0);
  if (type !== ReportType.Financial) return [['Lignes', rows.length]];
  return [
    ['Brut', total(2)],
    ['Commission', total(3)],
    ['Frais d’encaissement', total(4)],
    ['Net', total(5)],
    ['Cautions retenues', total(6)],
    ['Versé', total(7)],
  ];
}
