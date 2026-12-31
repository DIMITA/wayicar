import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ASSISTANT_PROMPT, DISPUTE_PROMPT } from '../../ai/prompts';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { DisputeQueryService } from '../disputes/dispute-query.service';
import { maskContacts } from '../messaging/domain/messaging';
import { AiDesk } from './ai-desk';
import { AssistantQuestionDto } from './assistant.dto';

/** Seuls les textes libres ont des espaces : dates, codes et identifiants restent intacts. */
const maskedText = (_key: string, value: unknown) =>
  typeof value === 'string' && value.includes(' ') ? maskContacts(value).text : value;

/** Ce que l'assistant sait de la personne : jamais les coordonnées ni les données d'un autre. */
const SITUATION_SQL = `
  SELECT
    (SELECT json_build_object('prenom', u."firstName", 'ville', u.city,
                              'identite', (SELECT k.status FROM kyc_files k WHERE k."userId" = u.id))
       FROM users u WHERE u.id = $1) AS profil,
    (SELECT json_agg(r) FROM (
       SELECT b.reference, b.status AS statut, b."startAt" AS debut, b."endAt" AS fin,
              b."totalAmount" AS total, b."depositAmount" AS caution, b."depositStatus" AS "etatCaution",
              b."paymentDeadline" AS "payerAvant", concat_ws(' ', v.brand, v.model) AS vehicule,
              CASE WHEN b."renterId" = $1 THEN 'locataire' ELSE 'propriétaire' END AS role
         FROM bookings b JOIN vehicles v ON v.id = b."vehicleId"
        WHERE b."renterId" = $1 OR b."ownerId" = $1
        ORDER BY b."createdAt" DESC LIMIT 10) r) AS reservations,
    (SELECT json_agg(r) FROM (
       SELECT concat_ws(' ', brand, model, year) AS vehicule, status AS statut, "dailyPrice" AS "prixParJour"
         FROM vehicles WHERE "ownerId" = $1 AND status <> 'DELETED'
        ORDER BY "createdAt" DESC LIMIT 10) r) AS vehicules,
    (SELECT json_agg(r) FROM (
       SELECT amount AS montant, status AS statut, "createdAt" AS date
         FROM payouts WHERE "ownerId" = $1 ORDER BY "createdAt" DESC LIMIT 5) r) AS versements,
    (SELECT COALESCE(SUM(amount), 0)::int FROM ledger_entries
      WHERE account = 'USER_WALLET' AND "partyId" = $1) AS "soldeWallet"`;

@Injectable()
export class AssistantService {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly disputes: DisputeQueryService,
    private readonly desk: AiDesk,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async ask(userId: string, { question, conversationId }: AssistantQuestionDto) {
    return this.desk.ask({
      question,
      conversationId,
      userId,
      instructions: ASSISTANT_PROMPT,
      context: await this.situationOf(userId),
    });
  }

  /** Aide à l'instruction (WF-31) : un résumé pour l'équipe, jamais une décision. */
  async briefDispute(user: AuthUser, disputeId: string) {
    const dossier = await this.disputes.staffView(user, disputeId);
    const text = await this.desk.complete('DISPUTE', {
      userId: user.id,
      instructions: DISPUTE_PROMPT,
      content: JSON.stringify(dossier, maskedText),
    });
    return { text };
  }

  private async situationOf(userId: string): Promise<string> {
    const [situation] = await this.database.query<Record<string, unknown>[]>(SITUATION_SQL, [
      userId,
    ]);
    return JSON.stringify({
      date: this.clock.now(),
      ...situation,
      regles: {
        paiement:
          'Mobile Money, après l’accord du propriétaire. La caution se paie avec la location.',
        minutesPourPayer: this.settings.get('bookings.paymentDeadlineMinutes'),
        heuresPourContesterApresRetour: this.settings.get('bookings.disputeWindowHours'),
        annulation: this.settings.get('bookings.cancellationPolicies'),
      },
    });
  }
}
