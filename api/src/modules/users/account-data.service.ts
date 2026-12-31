import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { conflict, DomainError, forbidden } from '../../common/errors/domain-error';
import { FileStorage } from '../../storage/file-storage';
import { ApprovalsService } from '../administration/approvals.service';
import { ApprovalType } from '../administration/entities/approval.entity';
import { EvidenceHoldsService } from '../administration/evidence-holds.service';
import { PasswordService } from '../auth/password.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { ActiveEngagementChecker } from './active-engagement.checker';
import { User, UserRole, UserStatus } from './entities/user.entity';
import { toUserView } from './user.view';
import { UsersService } from './users.service';

/**
 * Données remises à la personne (MFC-12M, MFC-16). Colonnes choisies une à une : ni secret, ni
 * donnée d'un autre utilisateur, ni notation interne. $1 : utilisateur.
 */
const EXPORTS: Record<string, string> = {
  preferences: `SELECT language, "notificationChannels", privacy, search FROM user_preferences WHERE "userId" = $1`,
  kycDocuments: `SELECT type, status, kind, "documentNumberLast4", "issuingCountry", nationality, "firstName",
                        "lastName", "birthDate", "issueDate", "expiryDate", categories, "createdAt"
                   FROM kyc_documents WHERE "userId" = $1 ORDER BY "createdAt"`,
  vehicles: `SELECT brand, model, year, "plateNumber", vin, status, description, city, address, "dailyPrice",
                    "depositAmount", "createdAt"
               FROM vehicles WHERE "ownerId" = $1 ORDER BY "createdAt"`,
  bookings: `SELECT reference, CASE WHEN "renterId" = $1 THEN 'RENTER' ELSE 'OWNER' END AS role, status, "startAt",
                    "endAt", "totalAmount", "depositAmount", "createdAt",
                    CASE WHEN "renterId" = $1 THEN "renterMessage" ELSE "ownerMessage" END AS message
               FROM bookings WHERE "renterId" = $1 OR "ownerId" = $1 ORDER BY "createdAt"`,
  payments: `SELECT purpose, status, amount, currency, method, operator, "payerPhoneMasked", "createdAt"
               FROM payment_transactions WHERE "payerId" = $1 ORDER BY "createdAt"`,
  payouts: `SELECT status, amount, currency, operator, "recipientPhoneMasked", "createdAt"
              FROM payouts WHERE "ownerId" = $1 ORDER BY "createdAt"`,
  receipts: `SELECT number, type, amount, currency, "issuedAt" FROM receipts WHERE "userId" = $1 ORDER BY "issuedAt"`,
  reviewsWritten: `SELECT rating, criteria, comment, status, "submittedAt"
                     FROM reviews WHERE "authorId" = $1 AND "submittedAt" IS NOT NULL ORDER BY "submittedAt"`,
  messagesSent: `SELECT body, "createdAt" FROM booking_messages WHERE "authorId" = $1 AND NOT automatic ORDER BY "createdAt"`,
  favorites: `SELECT "vehicleId", "createdAt" FROM favorites WHERE "userId" = $1`,
  savedSearches: `SELECT name, criteria, "createdAt" FROM saved_searches WHERE "userId" = $1`,
  searchHistory: `SELECT criteria, "searchedAt" FROM search_history WHERE "userId" = $1`,
  notifications: `SELECT title, body, "createdAt", "readAt" FROM notifications WHERE "userId" = $1 ORDER BY "createdAt"`,
  security: `SELECT type, result, ip, "userAgent", "occurredAt" FROM security_events WHERE "userId" = $1 ORDER BY "occurredAt"`,
};

/** Données sans obligation de conservation, effacées avec le compte. */
const ERASED: [table: string, column: string][] = [
  ['user_preferences', 'userId'],
  ['notification_preferences', 'userId'],
  ['messaging_preferences', 'userId'],
  ['user_presences', 'userId'],
  ['ai_usages', 'userId'],
  ['push_devices', 'userId'],
  ['notifications', 'userId'],
  ['favorites', 'userId'],
  ['saved_searches', 'userId'],
  ['search_history', 'userId'],
  ['recommendation_dismissals', 'userId'],
  ['payout_accounts', 'ownerId'],
  ['owner_report_schedules', 'ownerId'],
  ['idempotency_keys', 'userId'],
  ['user_blocks', 'blockerId'],
  ['fleet_members', 'ownerId'],
  ['fleet_members', 'userId'],
  ['company_members', 'userId'],
  ['user_mfa', 'userId'],
  ['sessions', 'userId'],
];

/** Export et suppression des données personnelles. */
@Injectable()
export class AccountDataService implements OnModuleInit {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly engagements: ActiveEngagementChecker,
    private readonly holds: EvidenceHoldsService,
    private readonly approvals: ApprovalsService,
    private readonly securityEvents: SecurityEventsService,
    private readonly files: FileStorage,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.approvals.register(ApprovalType.DeleteAccount, ({ userId }, { client, decidedBy }) =>
      this.erase(userId as string, client, decidedBy),
    );
  }

  async export(userId: string, password: string, client: ClientContext) {
    const user = await this.authenticated(userId, password);
    const sections: Record<string, unknown> = {};
    for (const [name, sql] of Object.entries(EXPORTS)) {
      sections[name] = await this.database.query(sql, [userId]);
    }
    await this.securityEvents.record({
      type: SecurityEventType.PersonalDataExported,
      userId,
      client,
    });
    return { generatedAt: this.clock.now(), profile: toUserView(user), ...sections };
  }

  async deleteOwn(userId: string, password: string, client: ClientContext): Promise<void> {
    await this.authenticated(userId, password);
    await this.erase(userId, client);
  }

  /**
   * Le compte devient anonyme. Réservations, contrats, factures, journal comptable et dossier KYC
   * restent, le temps de leur conservation légale (D-106).
   */
  private async erase(userId: string, client: ClientContext, actorId?: string): Promise<void> {
    const photoUrl = await this.database.transaction(async (manager) => {
      const user = await manager.findOneOrFail(User, {
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      await this.assertErasable(manager, user);
      for (const [table, column] of ERASED) {
        await manager.query(`DELETE FROM ${table} WHERE "${column}" = $1`, [userId]);
      }
      await manager.query(
        `UPDATE vehicles SET status = 'DELETED', "deletedAt" = $2, "calendarToken" = NULL
          WHERE "ownerId" = $1 AND status <> 'DELETED'`,
        [userId, this.clock.now()],
      );
      await manager.update(User, { id: userId }, anonymous(userId));
      return user.photoUrl;
    });
    const photoKey = photoUrl?.split('/files/')[1];
    if (photoKey) await this.files.remove(photoKey);
    await this.securityEvents.record({
      type: SecurityEventType.AccountDeleted,
      userId,
      client,
      actorId,
    });
  }

  private async assertErasable(manager: EntityManager, user: User): Promise<void> {
    if (user.status === UserStatus.Deleted) {
      throw conflict('ACCOUNT_DELETED', 'Ce compte est déjà supprimé.');
    }
    if (user.roles.some((role) => role === UserRole.Admin || role === UserRole.Support)) {
      throw forbidden('STAFF_ACCOUNT', 'Retirez d’abord les droits d’équipe de ce compte.');
    }
    await this.holds.assertNotHeld(user.id);
    if (await this.engagements.hasActiveEngagement(user.id)) {
      throw conflict(
        'ACTIVE_RESERVATION',
        'Impossible de supprimer le compte : une réservation ou un litige est en cours.',
      );
    }
    const [{ money, alerts }] = await manager.query<{ money: boolean; alerts: boolean }[]>(
      `SELECT EXISTS (SELECT 1 FROM ledger_entries
                       WHERE account IN ('USER_WALLET', 'OWNER_PAYABLE', 'PAYOUTS_IN_TRANSIT')
                         AND "partyId" = $1
                       GROUP BY account HAVING SUM(amount) <> 0) AS money,
              EXISTS (SELECT 1 FROM compliance_alerts
                       WHERE "userId" = $1 AND status <> 'CLOSED') AS alerts`,
      [user.id],
    );
    if (money) {
      throw conflict(
        'BALANCE_NOT_EMPTY',
        'Il reste de l’argent sur ce compte. Retirez-le avant de supprimer le compte.',
      );
    }
    if (alerts) {
      throw conflict(
        'ACCOUNT_UNDER_REVIEW',
        'Une vérification est en cours sur ce compte. Contactez le support.',
      );
    }
  }

  private async authenticated(userId: string, password: string): Promise<User> {
    const user = await this.users.getById(userId);
    if (await this.passwords.verify(user.passwordHash, password)) return user;
    throw new DomainError('CURRENT_PASSWORD_INVALID', 'Le mot de passe est incorrect.');
  }
}

const anonymous = (userId: string): Partial<User> => ({
  status: UserStatus.Deleted,
  statusReason: 'Compte supprimé',
  phone: `deleted-${userId.slice(0, 8)}`,
  email: `deleted-${userId}@deleted.invalid`,
  emailVerifiedAt: null,
  pendingEmail: null,
  passwordHash: '!',
  firstName: 'Compte',
  lastName: 'supprimé',
  birthDate: null,
  address: null,
  city: null,
  secondaryPhone: null,
  photoUrl: null,
  suspendedUntil: null,
});
