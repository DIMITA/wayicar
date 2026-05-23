import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { db, kycSubmissions, kycAuditLog, users } from '@carpool/db';
import { CloudinaryService } from './cloudinary.service';
import { SubmitKycDto } from './dto/submit-kyc.dto';

@Injectable()
export class KycService {
  constructor(private readonly cloudinary: CloudinaryService) {}

  signUploadForUser(userId: string, publicId: string) {
    const folder = `kyc/${userId}/`;
    return this.cloudinary.signUpload({ folder, publicId });
  }

  async submit(userId: string, dto: SubmitKycDto) {
    // Validate all URLs belong to this user's folder
    const folderPrefix = `kyc/${userId}/`;
    const allUrls = [dto.docFrontUrl, dto.docBackUrl, dto.selfieUrl].filter(Boolean) as string[];
    for (const url of allUrls) {
      if (!url.includes(folderPrefix)) {
        throw new BadRequestException(`url_outside_user_folder: ${url}`);
      }
    }

    // Validate doc type / back URL coherence
    if (dto.docType === 'passport' && dto.docBackUrl) {
      throw new BadRequestException('passport_has_no_back');
    }
    if (dto.docType !== 'passport' && !dto.docBackUrl) {
      throw new BadRequestException('back_url_required');
    }

    // Reject if a pending submission already exists
    const [existingPending] = await db.select().from(kycSubmissions)
      .where(and(eq(kycSubmissions.userId, userId), eq(kycSubmissions.status, 'pending'))).limit(1);
    if (existingPending) throw new ConflictException('pending_submission_exists');

    const [submission] = await db.insert(kycSubmissions).values({
      userId,
      docType: dto.docType,
      docFrontUrl: dto.docFrontUrl,
      docBackUrl: dto.docBackUrl,
      selfieUrl: dto.selfieUrl,
    }).returning();

    await db.update(users).set({ kycStatus: 'submitted', updatedAt: new Date() }).where(eq(users.id, userId));

    // TODO Task 12: dispatch notification to agents (we wire this when NotificationsService is ready)
    return { kycId: submission.id, status: submission.status };
  }

  async getMyLatest(userId: string) {
    const [latest] = await db.select().from(kycSubmissions)
      .where(eq(kycSubmissions.userId, userId))
      .orderBy(kycSubmissions.createdAt).limit(1);
    return latest ?? null;
  }

  async adminListPending(page = 1, pageSize = 25) {
    const offset = (page - 1) * pageSize;
    return db.select().from(kycSubmissions)
      .where(eq(kycSubmissions.status, 'pending'))
      .orderBy(desc(kycSubmissions.createdAt))
      .limit(pageSize).offset(offset);
  }

  async adminGetById(id: string) {
    const [k] = await db.select().from(kycSubmissions).where(eq(kycSubmissions.id, id)).limit(1);
    return k ?? null;
  }

  async adminApprove(kycId: string, adminId: string | null) {
    const now = new Date();
    const [updated] = await db.update(kycSubmissions)
      .set({ status: 'approved', agentId: adminId, reviewedAt: now })
      .where(and(eq(kycSubmissions.id, kycId), eq(kycSubmissions.status, 'pending')))
      .returning();
    if (!updated) throw new ConflictException('not_pending');
    await db.update(users).set({ kycStatus: 'approved', updatedAt: now }).where(eq(users.id, updated.userId));
    if (adminId) await db.insert(kycAuditLog).values({ kycId, adminId, action: 'approved' });
    // TODO Task 12: dispatch kyc_approved notification
    return updated;
  }

  async adminReject(kycId: string, adminId: string | null, reason: string) {
    const now = new Date();
    const [updated] = await db.update(kycSubmissions)
      .set({ status: 'rejected', rejectReason: reason, agentId: adminId, reviewedAt: now })
      .where(and(eq(kycSubmissions.id, kycId), eq(kycSubmissions.status, 'pending')))
      .returning();
    if (!updated) throw new ConflictException('not_pending');
    await db.update(users).set({ kycStatus: 'rejected', updatedAt: now }).where(eq(users.id, updated.userId));
    if (adminId) await db.insert(kycAuditLog).values({ kycId, adminId, action: 'rejected', reason });
    // TODO Task 12: dispatch kyc_rejected notification
    return updated;
  }
}
