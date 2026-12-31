import { HttpStatus, Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { DomainError, forbidden } from '../../common/errors/domain-error';
import { CompanyRefusal, companyRefusal, CompanyRequest } from './domain/company-policy';
import {
  Company,
  CompanyMember,
  CompanyMemberStatus,
  CompanyStatus,
} from './entities/company.entity';

const REFUSALS: Record<CompanyRefusal, string> = {
  MAX_DAYS: 'La durée dépasse celle que permet votre entreprise.',
  MAX_DAILY_PRICE: 'Le prix par jour dépasse celui que permet votre entreprise.',
  CATEGORY: 'Votre entreprise n’autorise pas cette catégorie de véhicule.',
  MEMBER_BUDGET: 'Votre budget du mois ne suffit pas pour cette location.',
  COMPANY_BUDGET: 'Le budget du mois de votre entreprise ne suffit pas pour cette location.',
};

/** Dépense du mois de réservation, hors caution, sans les demandes qui n'ont pas abouti. */
const SPENT_SQL = `
  SELECT COALESCE(SUM("totalAmount" - "depositAmount"), 0)::int AS company,
         COALESCE(SUM("totalAmount" - "depositAmount") FILTER (WHERE "renterId" = $2), 0)::int AS member
    FROM bookings
   WHERE "companyId" = $1 AND id IS DISTINCT FROM $4::uuid
     AND status NOT IN ('REFUSED', 'EXPIRED', 'CANCELLED')
     AND date_trunc('month', "createdAt") = date_trunc('month', $3::timestamptz)`;

/** Politique et budgets appliqués à une réservation au nom d'une entreprise (WF-40). */
@Injectable()
export class CompanyBookings {
  /** L'entreprise reste verrouillée jusqu'à l'enregistrement : deux demandes ne partagent pas un budget. */
  async assertAllowed(
    manager: EntityManager,
    input: {
      companyId: string;
      userId: string;
      request: CompanyRequest;
      at: Date;
      /** Modification : la réservation d'origine n'est pas comptée deux fois. */
      bookingId?: string;
    },
  ): Promise<void> {
    const { companyId, userId, request, at } = input;
    const company = await manager.findOne(Company, {
      where: { id: companyId, status: CompanyStatus.Active },
      lock: { mode: 'pessimistic_write' },
    });
    const member = await manager.findOneBy(CompanyMember, {
      companyId,
      userId,
      status: CompanyMemberStatus.Active,
    });
    if (!company || !member) {
      throw forbidden('COMPANY_FORBIDDEN', 'Vous ne pouvez pas réserver pour cette entreprise.');
    }
    const [spent] = await manager.query<{ company: number; member: number }[]>(SPENT_SQL, [
      companyId,
      userId,
      at,
      input.bookingId ?? null,
    ]);
    const reason = companyRefusal(company.policy, member.monthlyBudget, request, spent);
    if (reason) {
      throw new DomainError(
        'COMPANY_POLICY_REFUSED',
        REFUSALS[reason],
        HttpStatus.UNPROCESSABLE_ENTITY,
        { reason },
      );
    }
  }
}
