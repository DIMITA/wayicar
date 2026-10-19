---
name: smile-identity-kyc
domain: dev
level: avance
project: WayiCar
description: Automatiser la vérification KYC en Phase 2 via Smile Identity — OCR documentaire, liveness check, matching biométrique, avec fallback sur validation manuelle pour les cas ambigus.
---

# Smile Identity — KYC Automatisé (Phase 2)

## Couverture pays

| Pays | Code | Documents supportés |
|---|---|---|
| Sénégal | SN | CNI, Passeport, Permis |
| Côte d'Ivoire | CI | CNI, Passeport, Permis |
| Ghana | GH | Ghana Card, Passeport, Permis |
| Nigeria | NG | NIN, BVN, Passeport, Permis |
| Bénin | BJ | CNI, Passeport |
| Togo | TG | CNI, Passeport |

---

## Architecture

```
Flutter App
    │
    │ Photos (base64) + metadata
    ▼
NestJS Backend
    │
    │ POST /kyc/submit
    ▼
KycService
    │
    │ Smile Identity Web API v2
    ▼
Smile Identity
    │
    │ Webhook : décision + score
    ▼
KycService.handleWebhook()
    │
    ├─ score > 80% → kyc_verified (auto)
    ├─ score 60-80% → kyc_manual_review (agent)
    └─ score < 60% → kyc_rejected (motif)
    │
    ▼
Notification WhatsApp → utilisateur
```

---

## Intégration NestJS

### Installation

```bash
npm install smile-identity-core
# ou utiliser l'API REST directement (plus de contrôle)
```

### Service KYC

```typescript
// src/modules/kyc/kyc.service.ts

import axios from 'axios';
import * as crypto from 'crypto';

@Injectable()
export class KycService {
  private readonly smileBaseUrl = 'https://testapi.smileidentity.com/v1'; // sandbox
  // production: 'https://api.smileidentity.com/v1'

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(KycSubmission)
    private readonly kycRepo: Repository<KycSubmission>,
    private readonly notificationsService: NotificationsService,
  ) {}

  async submitKyc(userId: string, dto: SubmitKycDto): Promise<KycSubmission> {
    // 1. Créer la soumission en base
    const submission = await this.kycRepo.save({
      userId,
      documentType: dto.documentType,
      countryCode: dto.countryCode,
      status: KycStatus.PENDING,
    });

    // 2. Préparer le payload Smile Identity
    const timestamp = Date.now();
    const signature = this.generateSignature(timestamp);

    const payload = {
      smile_client_id: this.config.get('SMILE_PARTNER_ID'),
      signature,
      timestamp,
      partner_id: this.config.get('SMILE_PARTNER_ID'),
      job_type: 6, // Document Verification + Selfie
      enrollment_reference_id: submission.id,
      job_id: submission.id,
      user_id: userId,

      // Document
      id_type: dto.documentType, // 'NATIONAL_ID', 'PASSPORT', 'DRIVERS_LICENSE'
      country: dto.countryCode,
      id_number: dto.idNumber,

      // Images encodées en base64
      images: [
        { image_type_id: 0, image: dto.selfieBase64 },         // Selfie
        { image_type_id: 1, image: dto.documentFrontBase64 },  // Recto document
        { image_type_id: 3, image: dto.documentBackBase64 },   // Verso document
      ],

      // Callback URL pour la décision asynchrone
      callback_url: `${this.config.get('API_BASE_URL')}/kyc/webhook/smile`,
    };

    // 3. Envoyer à Smile Identity
    try {
      await axios.post(`${this.smileBaseUrl}/upload`, payload, {
        headers: { 'Content-Type': 'application/json' },
        timeout: 30_000,
      });
    } catch (error) {
      // En cas d'erreur API → fallback validation manuelle
      await this.kycRepo.update(submission.id, {
        status: KycStatus.MANUAL_REVIEW,
        notes: 'Smile Identity unavailable — fallback to manual review',
      });

      return submission;
    }

    return submission;
  }

  async handleWebhook(payload: SmileWebhookPayload): Promise<void> {
    const { EnrollmentReference, ResultCode, ResultText, Actions } = payload;
    const submissionId = EnrollmentReference;

    const submission = await this.kycRepo.findOne({
      where: { id: submissionId },
      relations: ['user'],
    });

    if (!submission || submission.status !== KycStatus.PENDING) {
      return; // Idempotence — déjà traité
    }

    // Analyse du score et des actions Smile Identity
    const selfieToIdMatch = Actions?.Selfie_To_ID_Face_Compare === 'Passed';
    const documentVerified = Actions?.Verify_ID_Number === 'Verified';
    const livenessCheck = Actions?.Liveness_Check === 'Passed';

    let newStatus: KycStatus;
    let notes: string;

    if (selfieToIdMatch && documentVerified && livenessCheck) {
      // Score > 80% → validation automatique
      newStatus = KycStatus.VERIFIED;
      notes = 'Auto-validated by Smile Identity';
    } else if (documentVerified && !selfieToIdMatch) {
      // Document OK mais selfie douteux → validation manuelle
      newStatus = KycStatus.MANUAL_REVIEW;
      notes = `Selfie mismatch (score: ${ResultCode}). Manual review required.`;
    } else {
      // Échec → rejet
      newStatus = KycStatus.REJECTED;
      notes = ResultText;
    }

    await this.kycRepo.update(submissionId, { status: newStatus, notes });

    // Mettre à jour le profil utilisateur si validé
    if (newStatus === KycStatus.VERIFIED) {
      await this.updateUserKycStatus(submission.userId, true);
    }

    // Notifier l'utilisateur
    await this.notificationsService.sendKycResult(submission.userId, newStatus, notes);
  }

  private generateSignature(timestamp: number): string {
    const text = `${timestamp}${this.config.get('SMILE_PARTNER_ID')}smile_id_public_key`;
    return crypto
      .createHmac('sha256', this.config.get('SMILE_API_KEY'))
      .update(text)
      .digest('base64');
  }
}
```

### Controller webhook

```typescript
// src/modules/kyc/kyc.controller.ts

@Controller('kyc')
export class KycController {
  @Post('webhook/smile')
  @Public() // Pas de JWT sur le webhook
  async handleSmileWebhook(@Body() payload: SmileWebhookPayload) {
    // Vérification de la signature Smile Identity
    const isValid = this.kycService.verifyWebhookSignature(payload);
    if (!isValid) throw new UnauthorizedException('Invalid webhook signature');

    await this.kycService.handleWebhook(payload);
    return { received: true };
  }
}
```

---

## Gestion de la file de validation manuelle

```typescript
// src/modules/kyc/kyc-manual-review.service.ts

@Injectable()
export class KycManualReviewService {
  // File des soumissions en attente de review manuelle
  async getPendingReviews(): Promise<KycSubmission[]> {
    return this.kycRepo.find({
      where: { status: KycStatus.MANUAL_REVIEW },
      order: { createdAt: 'ASC' },
      take: 20,
    });
  }

  // Action de l'agent KYC
  async agentDecision(
    submissionId: string,
    agentId: string,
    decision: 'approve' | 'reject',
    reason?: string,
  ): Promise<void> {
    const newStatus = decision === 'approve' ? KycStatus.VERIFIED : KycStatus.REJECTED;

    await this.kycRepo.update(submissionId, {
      status: newStatus,
      reviewedBy: agentId,
      reviewedAt: new Date(),
      notes: reason,
    });

    const submission = await this.kycRepo.findOne({ where: { id: submissionId } });

    if (newStatus === KycStatus.VERIFIED) {
      await this.updateUserKycStatus(submission.userId, true);
    }

    await this.notificationsService.sendKycResult(submission.userId, newStatus, reason);
  }

  // Métriques pour le PM
  async getMetrics(): Promise<KycMetrics> {
    const [total, verified, rejected, pending, manualReview] = await Promise.all([
      this.kycRepo.count(),
      this.kycRepo.count({ where: { status: KycStatus.VERIFIED } }),
      this.kycRepo.count({ where: { status: KycStatus.REJECTED } }),
      this.kycRepo.count({ where: { status: KycStatus.PENDING } }),
      this.kycRepo.count({ where: { status: KycStatus.MANUAL_REVIEW } }),
    ]);

    return { total, verified, rejected, pending, manualReview,
      autoApprovalRate: verified / (total || 1) };
  }
}
```

---

## Variables d'environnement

```bash
SMILE_PARTNER_ID=your_partner_id
SMILE_API_KEY=your_api_key
SMILE_SANDBOX=true  # false en production
```

---

## Checklist avant activation Phase 2

```
Tests :
- [ ] Soumission testée avec CNI sénégalaise → score attendu > 80%
- [ ] Soumission testée avec selfie non conforme → score < 60% → rejet
- [ ] Webhook reçu et traité correctement (signature vérifiée)
- [ ] Fallback manuel déclenché si l'API Smile est down (timeout simulé)
- [ ] Utilisateurs Phase 1 (KYC manuel validé) non impactés

Migration :
- [ ] Migration de base pour ajouter les colonnes smile_score, reviewed_by
- [ ] Les utilisateurs existants avec kyc_verified restent vérifiés
- [ ] File de review manuelle vide avant activation (backlog traité)

Monitoring :
- [ ] Alerte si taux d'auto-validation < 50% (problème de couverture)
- [ ] Alerte si API Smile > 5% d'erreurs
- [ ] Dashboard métriques KYC visible pour le PM
```
