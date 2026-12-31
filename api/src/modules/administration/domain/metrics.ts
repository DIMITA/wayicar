import { AlertSeverity } from '../entities/platform-alert.entity';

export enum DashboardView {
  Direction = 'DIRECTION',
  Support = 'SUPPORT',
  Finance = 'FINANCE',
  Compliance = 'COMPLIANCE',
  Technical = 'TECHNICAL',
}

interface Metric {
  label: string;
  unit: '' | 'FCFA' | '%';
  views: DashboardView[];
  /** $1 : maintenant. Une seule colonne `value`. */
  sql: string;
  /** Seuil d'alerte proposé : l'alerte s'ouvre au-dessus. */
  alert?: { threshold: number; severity: AlertSeverity };
}

const V = DashboardView;
const { Warning, Critical } = AlertSeverity;
const last = (column: string, hours: number) =>
  `${column} > $1::timestamptz - interval '${hours} hours' AND ${column} <= $1::timestamptz`;
const count = (from: string) => `SELECT COUNT(*) AS value FROM ${from}`;
const ledger = (account: string) =>
  `SELECT COALESCE(-SUM(amount), 0) AS value FROM ledger_entries WHERE account = '${account}'`;

/** Indicateurs des tableaux de bord (MFC-13C) et des alertes (MFC-13C, MFC-14 §9). */
export const METRICS = {
  activeUsers30d: {
    label: 'Utilisateurs connectés sur 30 jours',
    unit: '',
    views: [V.Direction],
    sql: `SELECT COUNT(DISTINCT "userId") AS value FROM sessions WHERE ${last('"lastUsedAt"', 720)}`,
  },
  newUsers30d: {
    label: 'Inscriptions sur 30 jours',
    unit: '',
    views: [V.Direction],
    sql: count(`users WHERE ${last('"createdAt"', 720)}`),
  },
  publishedVehicles: {
    label: 'Véhicules publiés',
    unit: '',
    views: [V.Direction],
    sql: count(`vehicles WHERE status = 'PUBLISHED'`),
  },
  bookings30d: {
    label: 'Demandes de réservation sur 30 jours',
    unit: '',
    views: [V.Direction],
    sql: count(`bookings WHERE ${last('"createdAt"', 720)}`),
  },
  currentRentals: {
    label: 'Locations en cours',
    unit: '',
    views: [V.Direction, V.Support],
    sql: count(`bookings WHERE status = 'IN_PROGRESS'`),
  },
  collected30d: {
    label: 'Encaissements sur 30 jours',
    unit: 'FCFA',
    views: [V.Direction, V.Finance],
    sql: `SELECT COALESCE(SUM(amount), 0) AS value FROM payment_transactions WHERE ${last('"succeededAt"', 720)}`,
  },
  commission30d: {
    label: 'Commission sur 30 jours',
    unit: 'FCFA',
    views: [V.Direction, V.Finance],
    sql: `${ledger('PLATFORM_COMMISSION')} AND ${last('"createdAt"', 720)}`,
  },
  depositsHeld: {
    label: 'Cautions détenues',
    unit: 'FCFA',
    views: [V.Finance],
    sql: ledger('DEPOSIT_ESCROW'),
  },
  ownersDue: {
    label: 'Dû aux propriétaires',
    unit: 'FCFA',
    views: [V.Finance],
    sql: ledger('OWNER_PAYABLE'),
  },
  walletBalances: {
    label: 'Soldes des wallets',
    unit: 'FCFA',
    views: [V.Finance],
    sql: ledger('USER_WALLET'),
  },
  failedPayouts: {
    label: 'Versements en échec',
    unit: '',
    views: [V.Finance],
    sql: count(`payouts WHERE status = 'FAILED'`),
    alert: { threshold: 0, severity: Critical },
  },
  refundRequestsPending: {
    label: 'Demandes de remboursement à traiter',
    unit: '',
    views: [V.Finance, V.Support],
    sql: count(`refund_requests WHERE status = 'PENDING'`),
    alert: { threshold: 20, severity: Warning },
  },
  paymentFailureRate24h: {
    label: 'Paiements refusés sur 24 heures',
    unit: '%',
    views: [V.Finance, V.Technical],
    // Sous 10 paiements, un taux ne veut rien dire.
    sql: `SELECT CASE WHEN COUNT(*) < 10 THEN 0
                 ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'FAILED') / COUNT(*), 1) END AS value
            FROM payment_transactions
           WHERE status NOT IN ('INITIATED', 'PENDING', 'CANCELLED') AND ${last('"createdAt"', 24)}`,
    alert: { threshold: 30, severity: Critical },
  },
  kycPending: {
    label: 'Dossiers KYC à examiner',
    unit: '',
    views: [V.Compliance, V.Support],
    sql: count(`kyc_files WHERE status IN ('MANUAL_REVIEW', 'APPEAL_PENDING')`),
  },
  kycLate: {
    label: 'Dossiers KYC en attente depuis plus de 24 heures',
    unit: '',
    views: [V.Compliance, V.Support],
    sql: count(
      `kyc_files WHERE status IN ('MANUAL_REVIEW', 'APPEAL_PENDING') AND "submittedAt" < $1::timestamptz - interval '24 hours'`,
    ),
    alert: { threshold: 0, severity: Warning },
  },
  complianceAlertsOpen: {
    label: 'Alertes de conformité ouvertes',
    unit: '',
    views: [V.Compliance],
    sql: count(`compliance_alerts WHERE status <> 'CLOSED'`),
    alert: { threshold: 10, severity: Warning },
  },
  vehiclesToReview: {
    label: 'Annonces à valider',
    unit: '',
    views: [V.Support],
    sql: count(`vehicles WHERE status = 'PENDING_REVIEW'`),
  },
  disputesOpen: {
    label: 'Litiges ouverts',
    unit: '',
    views: [V.Direction, V.Support],
    sql: count(`disputes WHERE status <> 'CLOSED'`),
  },
  disputesLate: {
    label: 'Litiges hors délai',
    unit: '',
    views: [V.Support],
    sql: count(`disputes WHERE status <> 'CLOSED' AND "slaDueAt" < $1::timestamptz`),
    alert: { threshold: 0, severity: Critical },
  },
  notificationFailureRate24h: {
    label: 'Notifications en échec sur 24 heures',
    unit: '%',
    views: [V.Technical],
    sql: `SELECT CASE WHEN COUNT(*) < 20 THEN 0
                 ELSE ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'FAILED') / COUNT(*), 1) END AS value
            FROM notification_deliveries WHERE ${last('"createdAt"', 24)}`,
    alert: { threshold: 20, severity: Warning },
  },
  loginFailures1h: {
    label: 'Connexions refusées sur 1 heure',
    unit: '',
    views: [V.Technical],
    sql: count(`security_events WHERE type = 'LOGIN_FAILED' AND ${last('"occurredAt"', 1)}`),
    alert: { threshold: 100, severity: Warning },
  },
  staffRefusals1h: {
    label: 'Accès refusés à l’administration sur 1 heure',
    unit: '',
    views: [V.Technical, V.Compliance],
    sql: count(`audit_events WHERE "statusCode" = 403 AND ${last('"occurredAt"', 1)}`),
    alert: { threshold: 20, severity: Critical },
  },
  staffExports1h: {
    label: 'Exports d’un même membre de l’équipe sur 1 heure',
    unit: '',
    views: [V.Technical, V.Compliance],
    sql: `SELECT COALESCE(MAX(n), 0) AS value FROM (
            SELECT COUNT(*) AS n FROM audit_events
             WHERE action LIKE '%export%' AND "statusCode" < 400 AND ${last('"occurredAt"', 1)}
             GROUP BY "actorId") exports`,
    alert: { threshold: 10, severity: Critical },
  },
} satisfies Record<string, Metric>;

export type MetricCode = keyof typeof METRICS;
export const METRIC_CODES = Object.keys(METRICS) as MetricCode[];
export const metric = (code: MetricCode): Metric => METRICS[code];
export const isMetric = (code: string): code is MetricCode => Object.hasOwn(METRICS, code);
