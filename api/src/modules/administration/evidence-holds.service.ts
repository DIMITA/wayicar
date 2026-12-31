import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { conflict, notFound } from '../../common/errors/domain-error';
import { isUniqueViolation } from '../../common/errors/unique-violation';
import { ApprovalsService } from './approvals.service';
import { ApprovalType } from './entities/approval.entity';
import { EvidenceHold, HeldObject } from './entities/evidence-hold.entity';

/** Gel de preuves (MFC-13E) : posé par un administrateur, levé avec l'accord d'un second. */
@Injectable()
export class EvidenceHoldsService implements OnModuleInit {
  constructor(
    @InjectRepository(EvidenceHold) private readonly holds: Repository<EvidenceHold>,
    private readonly approvals: ApprovalsService,
  ) {}

  onModuleInit(): void {
    this.approvals.register(ApprovalType.LiftHold, async (payload, { decidedBy, reason }) => {
      const { affected } = await this.holds.update(
        { id: String(payload.holdId), liftedAt: IsNull() },
        { liftedAt: new Date(), liftedBy: decidedBy, liftReason: reason },
      );
      if (!affected) throw holdNotFound();
    });
  }

  list(active?: boolean): Promise<EvidenceHold[]> {
    return this.holds.find({
      where: active === undefined ? {} : { liftedAt: active ? IsNull() : Not(IsNull()) },
      order: { createdAt: 'DESC' },
      take: 200,
    });
  }

  async place(actorId: string, objectType: HeldObject, objectId: string, reason: string) {
    try {
      return await this.holds.save(
        this.holds.create({ objectType, objectId, reason, placedBy: actorId }),
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw conflict('HOLD_EXISTS', 'Les preuves de ce dossier sont déjà gelées.');
    }
  }

  async requestLift(actorId: string, holdId: string, reason: string, client: ClientContext) {
    if (!(await this.holds.existsBy({ id: holdId, liftedAt: IsNull() }))) throw holdNotFound();
    return this.approvals.request(ApprovalType.LiftHold, { holdId }, { actorId, reason, client });
  }

  /** À appeler avant toute suppression définitive. */
  async assertNotHeld(...objectIds: string[]): Promise<void> {
    if (await this.holds.existsBy({ objectId: In(objectIds), liftedAt: IsNull() })) {
      throw conflict(
        'EVIDENCE_HOLD',
        'Suppression impossible : les preuves de ce dossier sont gelées.',
      );
    }
  }
}

const holdNotFound = () => notFound('HOLD_NOT_FOUND', 'Gel introuvable ou déjà levé.');
