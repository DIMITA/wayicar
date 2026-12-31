import { CsvValue } from '../../../common/csv/csv';

export enum PlatformReport {
  Bookings = 'BOOKINGS',
  Vehicles = 'VEHICLES',
  Users = 'USERS',
  Payments = 'PAYMENTS',
  Disputes = 'DISPUTES',
  Kyc = 'KYC',
  Notifications = 'NOTIFICATIONS',
  Revenue = 'REVENUE',
  Commissions = 'COMMISSIONS',
  Payouts = 'PAYOUTS',
  Refunds = 'REFUNDS',
  Deposits = 'DEPOSITS',
  Taxes = 'TAXES',
}

interface ReportDefinition {
  title: string;
  /** Rapport d'argent : administrateurs seulement. */
  financial: boolean;
  columns: string[];
  /** $1 à $2 : dates incluses, $3 : fuseau, $4 : limite, $5 : ville ou null, $6 : catégorie ou null. */
  sql: string;
  /** Colonne additionnée en tête du rapport. */
  total?: string;
}

const during = (column: string) =>
  `(${column} AT TIME ZONE $3)::date BETWEEN $1::date AND $2::date`;
const day = (column: string) => `to_char(${column} AT TIME ZONE $3, 'YYYY-MM-DD')`;
/** Toutes les requêtes reçoivent les six paramètres : PostgreSQL refuse un paramètre sans type. */
const vehicleFilter = (alias: string) =>
  `($5::text IS NULL OR lower(${alias}.city) = lower($5::text)) AND ($6::text IS NULL OR ${alias}.category = $6::text)`;
const noFilter = `($5::text IS NULL OR true) AND ($6::text IS NULL OR true)`;
const booked = `JOIN bookings b ON b.id = %s."bookingId" JOIN vehicles v ON v.id = b."vehicleId"`;
const viaBooking = (alias: string) => booked.replace('%s', alias);

/** Rapports de la plateforme (MFC-14 §3). Aucune colonne ne porte de téléphone ni d'e-mail. */
export const PLATFORM_REPORTS: Record<PlatformReport, ReportDefinition> = {
  [PlatformReport.Bookings]: {
    title: 'Réservations',
    financial: false,
    columns: [
      'Réservation',
      'Véhicule',
      'Ville',
      'Statut',
      'Départ',
      'Retour',
      'Total',
      'Demandée le',
    ],
    total: 'Total',
    sql: `SELECT b.reference, v.brand || ' ' || v.model, v.city, b.status, ${day('b."startAt"')},
                 ${day('b."endAt"')}, b."totalAmount", ${day('b."createdAt"')}
            FROM bookings b JOIN vehicles v ON v.id = b."vehicleId"
           WHERE ${during('b."createdAt"')} AND ${vehicleFilter('v')}
           ORDER BY b."createdAt" LIMIT $4`,
  },
  [PlatformReport.Vehicles]: {
    title: 'Véhicules',
    financial: false,
    columns: [
      'Véhicule',
      'Immatriculation',
      'Catégorie',
      'Ville',
      'Statut',
      'Prix par jour',
      'Créé le',
    ],
    sql: `SELECT v.brand || ' ' || v.model, v."plateNumber", v.category, v.city, v.status,
                 v."dailyPrice", ${day('v."createdAt"')}
            FROM vehicles v WHERE ${during('v."createdAt"')} AND ${vehicleFilter('v')}
           ORDER BY v."createdAt" LIMIT $4`,
  },
  [PlatformReport.Users]: {
    title: 'Utilisateurs',
    financial: false,
    columns: ['Utilisateur', 'Rôles', 'Ville', 'Statut', 'KYC', 'Inscrit le'],
    sql: `SELECT u.id::text, array_to_string(u.roles, ' '), u.city, u.status::text, u."kycStatus",
                 ${day('u."createdAt"')}
            FROM users u WHERE ${during('u."createdAt"')}
             AND ($5::text IS NULL OR lower(u.city) = lower($5::text)) AND ($6::text IS NULL OR true)
           ORDER BY u."createdAt" LIMIT $4`,
  },
  [PlatformReport.Payments]: {
    title: 'Paiements',
    financial: true,
    columns: [
      'Paiement',
      'Réservation',
      'Statut',
      'Montant',
      'Remboursé',
      'Opérateur',
      'Motif d’échec',
      'Date',
    ],
    total: 'Montant',
    sql: `SELECT t.id::text, b.reference, t.status, t.amount, t."refundedAmount", t.operator,
                 t."failureReason", ${day('t."createdAt"')}
            FROM payment_transactions t ${viaBooking('t')}
           WHERE ${during('t."createdAt"')} AND ${vehicleFilter('v')}
           ORDER BY t."createdAt" LIMIT $4`,
  },
  [PlatformReport.Disputes]: {
    title: 'Litiges',
    financial: false,
    columns: [
      'Litige',
      'Réservation',
      'Catégorie',
      'Gravité',
      'Statut',
      'Décision',
      'Ouvert le',
      'Clos le',
    ],
    sql: `SELECT d.reference, b.reference, d.category, d.severity, d.status, d."decisionType",
                 ${day('d."createdAt"')}, ${day('d."closedAt"')}
            FROM disputes d ${viaBooking('d')}
           WHERE ${during('d."createdAt"')} AND ${vehicleFilter('v')}
           ORDER BY d."createdAt" LIMIT $4`,
  },
  [PlatformReport.Kyc]: {
    title: 'Décisions KYC',
    financial: false,
    columns: ['Utilisateur', 'De', 'Vers', 'Par l’équipe', 'Date'],
    sql: `SELECT h."userId"::text, h."fromStatus", h."toStatus",
                 CASE WHEN h."actorId" IS NULL OR h."actorId" = h."userId" THEN 'Non' ELSE 'Oui' END,
                 ${day('h."occurredAt"')}
            FROM kyc_status_history h WHERE ${during('h."occurredAt"')} AND ${noFilter}
           ORDER BY h."occurredAt" LIMIT $4`,
  },
  [PlatformReport.Notifications]: {
    title: 'Notifications',
    financial: false,
    columns: ['Jour', 'Canal', 'Statut', 'Envois'],
    total: 'Envois',
    sql: `SELECT ${day('d."createdAt"')} AS day, d.channel, d.status, COUNT(*)::int
            FROM notification_deliveries d WHERE ${during('d."createdAt"')} AND ${noFilter}
           GROUP BY day, d.channel, d.status ORDER BY day, d.channel, d.status LIMIT $4`,
  },
  [PlatformReport.Revenue]: {
    title: 'Chiffre d’affaires de la plateforme',
    financial: true,
    columns: ['Mois', 'Commission', 'Frais de service', 'Total'],
    total: 'Total',
    sql: `SELECT to_char(e."createdAt" AT TIME ZONE $3, 'YYYY-MM') AS month,
                 COALESCE(-SUM(e.amount) FILTER (WHERE e.account = 'PLATFORM_COMMISSION'), 0)::bigint,
                 COALESCE(-SUM(e.amount) FILTER (WHERE e.account = 'PLATFORM_SERVICE_FEE'), 0)::bigint,
                 -SUM(e.amount)::bigint
            FROM ledger_entries e
            LEFT JOIN bookings b ON b.id = e."bookingId" LEFT JOIN vehicles v ON v.id = b."vehicleId"
           WHERE e.account IN ('PLATFORM_COMMISSION', 'PLATFORM_SERVICE_FEE')
             AND ${during('e."createdAt"')} AND ${vehicleFilter('v')}
           GROUP BY month ORDER BY month LIMIT $4`,
  },
  [PlatformReport.Commissions]: {
    title: 'Commissions',
    financial: true,
    columns: ['Réservation', 'Véhicule', 'Mouvement', 'Commission', 'Date'],
    total: 'Commission',
    sql: `SELECT b.reference, v.brand || ' ' || v.model, e.movement, (-e.amount)::bigint, ${day('e."createdAt"')}
            FROM ledger_entries e ${viaBooking('e')}
           WHERE e.account = 'PLATFORM_COMMISSION' AND ${during('e."createdAt"')} AND ${vehicleFilter('v')}
           ORDER BY e."createdAt" LIMIT $4`,
  },
  [PlatformReport.Payouts]: {
    title: 'Versements aux propriétaires',
    financial: true,
    columns: [
      'Versement',
      'Propriétaire',
      'Statut',
      'Montant',
      'Opérateur',
      'Créé le',
      'Terminé le',
    ],
    total: 'Montant',
    sql: `SELECT p.id::text, p."ownerId"::text, p.status, p.amount, p.operator, ${day('p."createdAt"')},
                 ${day('p."completedAt"')}
            FROM payouts p WHERE ${during('p."createdAt"')} AND ${noFilter}
           ORDER BY p."createdAt" LIMIT $4`,
  },
  [PlatformReport.Refunds]: {
    title: 'Remboursements',
    financial: true,
    columns: ['Réservation', 'Type', 'Statut', 'Montant', 'Motif', 'Créé le', 'Terminé le'],
    total: 'Montant',
    sql: `SELECT b.reference, r.kind, r.status, r.amount, r.reason, ${day('r."createdAt"')},
                 ${day('r."completedAt"')}
            FROM payment_refunds r ${viaBooking('r')}
           WHERE ${during('r."createdAt"')} AND ${vehicleFilter('v')}
           ORDER BY r."createdAt" LIMIT $4`,
  },
  [PlatformReport.Deposits]: {
    title: 'Cautions',
    financial: true,
    columns: ['Réservation', 'Véhicule', 'Caution', 'État', 'Retenue', 'Départ'],
    total: 'Caution',
    sql: `SELECT b.reference, v.brand || ' ' || v.model, b."depositAmount", b."depositStatus",
                 b."depositRetainedAmount", ${day('b."startAt"')}
            FROM bookings b JOIN vehicles v ON v.id = b."vehicleId"
           WHERE b."depositStatus" IS NOT NULL AND ${during('b."startAt"')} AND ${vehicleFilter('v')}
           ORDER BY b."startAt" LIMIT $4`,
  },
  [PlatformReport.Taxes]: {
    title: 'Pièces fiscales émises',
    financial: true,
    columns: ['Numéro', 'Type', 'Montant', 'Émise le'],
    total: 'Montant',
    sql: `SELECT r.number, r.type, r.amount, ${day('r."issuedAt"')}
            FROM receipts r WHERE ${during('r."issuedAt"')} AND ${noFilter}
           ORDER BY r."issuedAt" LIMIT $4`,
  },
};

/** `pg` rend les grands entiers en texte. */
export const cellOf = (value: unknown): CsvValue =>
  typeof value === 'string' && /^-?\d{1,15}$/.test(value) ? Number(value) : (value as CsvValue);

export function totalOf(definition: ReportDefinition, rows: CsvValue[][]): [string, CsvValue][] {
  const summary: [string, CsvValue][] = [['Lignes', rows.length]];
  if (!definition.total) return summary;
  const index = definition.columns.indexOf(definition.total);
  const total = rows.reduce((sum, row) => sum + Number(row[index] ?? 0), 0);
  return [...summary, [`Somme : ${definition.total}`, total]];
}
