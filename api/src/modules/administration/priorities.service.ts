import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';

const LIMIT = 50;

export interface PriorityRow {
  type: 'DISPUTE' | 'KYC' | 'COMPLIANCE' | 'PAYOUT' | 'VEHICLE';
  id: string;
  label: string;
  score: number;
  reason: string;
  since: Date;
}

/**
 * Dossiers à traiter en premier (MFC-15 « priorisation »). Score sur 100 et raison lisible : une
 * règle simple, qui propose un ordre et ne décide rien.
 */
@Injectable()
export class PrioritiesService {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  list(): Promise<PriorityRow[]> {
    return this.database.query(
      `SELECT * FROM (
         SELECT 'DISPUTE' AS type, id::text, reference AS label,
                CASE WHEN "slaDueAt" < $1::timestamptz THEN 100
                     ELSE CASE priority WHEN 'URGENT' THEN 90 WHEN 'HIGH' THEN 70 WHEN 'NORMAL' THEN 50 ELSE 30 END
                END AS score,
                CASE WHEN "slaDueAt" < $1::timestamptz THEN 'Délai de traitement dépassé'
                     ELSE 'Priorité du litige' END AS reason,
                "createdAt" AS since
           FROM disputes WHERE status <> 'CLOSED'
         UNION ALL
         SELECT 'KYC', "userId"::text, 'Dossier KYC',
                CASE WHEN "submittedAt" < $1::timestamptz - make_interval(hours => $2::int) THEN 80 ELSE 40 END,
                CASE WHEN "submittedAt" < $1::timestamptz - make_interval(hours => $2::int)
                     THEN 'Délai d’examen dépassé' ELSE 'En attente d’examen' END,
                "submittedAt"
           FROM kyc_files WHERE status IN ('MANUAL_REVIEW', 'APPEAL_PENDING')
         UNION ALL
         SELECT 'COMPLIANCE', id::text, 'Alerte de conformité', score, 'Score de risque', "createdAt"
           FROM compliance_alerts WHERE status <> 'CLOSED'
         UNION ALL
         SELECT 'PAYOUT', id::text, 'Versement en échec', 85, 'Un propriétaire attend son argent', "createdAt"
           FROM payouts WHERE status = 'FAILED'
         UNION ALL
         SELECT 'VEHICLE', id::text, brand || ' ' || model, 35, 'Annonce à valider', "submittedAt"
           FROM vehicles WHERE status = 'PENDING_REVIEW') tasks
        ORDER BY score DESC, since LIMIT ${LIMIT}`,
      [this.clock.now(), this.settings.get('kyc.reviewSlaHours')],
    );
  }
}
