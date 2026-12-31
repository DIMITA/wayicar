import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, Repository } from 'typeorm';
import { notFound } from '../../common/errors/domain-error';
import { User } from '../users/entities/user.entity';
import { UserQueryDto } from './administration.dto';

const HITS = 10;
/** Texte saisi par l'équipe : % et _ sont cherchés tels quels. */
const contains = (text: string) => `%${text.trim().replace(/[\\%_]/g, '\\$&')}%`;

/** Utilisateurs et recherche globale (MFC-13D). */
@Injectable()
export class DirectoryService {
  constructor(
    @InjectDataSource() private readonly database: DataSource,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async list({ q, status, role, kycStatus, page = 1, pageSize = 20 }: UserQueryDto) {
    const query = this.users.createQueryBuilder('u');
    if (status) query.andWhere('u.status = :status', { status });
    if (kycStatus) query.andWhere('u.kycStatus = :kycStatus', { kycStatus });
    if (role) query.andWhere(':role = ANY(u.roles)', { role });
    if (q) {
      query.andWhere(
        new Brackets((where) =>
          where
            .where(`u."firstName" || ' ' || u."lastName" ILIKE :q`)
            .orWhere('u.email::text ILIKE :q')
            .orWhere('u.phone LIKE :phone'),
        ),
        { q: contains(q), phone: contains(q.replace(/\s/g, '')) },
      );
    }
    const [users, total] = await query
      .orderBy('u.createdAt', 'DESC')
      .addOrderBy('u.id')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return { items: users.map(summary), total, page, pageSize };
  }

  async detail(id: string) {
    const user = await this.users.findOneBy({ id });
    if (!user) throw notFound('USER_NOT_FOUND', 'Utilisateur introuvable.');
    const [counts] = await this.database.query<Record<string, string>[]>(
      `SELECT (SELECT COUNT(*) FROM vehicles WHERE "ownerId" = $1 AND status <> 'DELETED') AS vehicles,
              (SELECT COUNT(*) FROM bookings WHERE "renterId" = $1) AS "bookingsAsRenter",
              (SELECT COUNT(*) FROM bookings WHERE "ownerId" = $1) AS "bookingsAsOwner",
              (SELECT COUNT(*) FROM disputes WHERE "renterId" = $1 OR "ownerId" = $1) AS disputes,
              (SELECT COUNT(*) FROM compliance_alerts WHERE "userId" = $1) AS "complianceAlerts",
              (SELECT COALESCE(-SUM(amount), 0) FROM ledger_entries
                WHERE account = 'USER_WALLET' AND "partyId" = $1) AS "walletBalance"`,
      [id],
    );
    return {
      ...summary(user),
      city: user.city,
      emailVerified: user.emailVerifiedAt !== null,
      statusReason: user.statusReason,
      suspendedUntil: user.suspendedUntil,
      lockedUntil: user.lockedUntil,
      activity: Object.fromEntries(
        Object.entries(counts).map(([key, value]) => [key, Number(value)]),
      ),
    };
  }

  async search(q: string) {
    const parameters = [contains(q), HITS];
    const [users, vehicles, bookings, disputes] = await Promise.all([
      this.list({ q, pageSize: HITS }),
      this.database.query<unknown[]>(
        `SELECT id, brand, model, "plateNumber", status FROM vehicles
          WHERE REPLACE("plateNumber", ' ', '') ILIKE REPLACE($1, ' ', '')
             OR brand || ' ' || model ILIKE $1
          ORDER BY "createdAt" DESC LIMIT $2`,
        parameters,
      ),
      this.database.query<unknown[]>(
        `SELECT id, reference, status FROM bookings WHERE reference ILIKE $1
          ORDER BY "createdAt" DESC LIMIT $2`,
        parameters,
      ),
      this.database.query<unknown[]>(
        `SELECT id, reference, status FROM disputes WHERE reference ILIKE $1
          ORDER BY "createdAt" DESC LIMIT $2`,
        parameters,
      ),
    ]);
    return { users: users.items, vehicles, bookings, disputes };
  }
}

const summary = (user: User) => ({
  id: user.id,
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone,
  roles: user.roles,
  status: user.status,
  kycStatus: user.kycStatus,
  createdAt: user.createdAt,
});
