import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, MoreThan, Repository } from 'typeorm';
import { DomainError, tooManyRequests } from '../../common/errors/domain-error';
import { MessageSender } from '../../messaging/message-sender';
import { SettingsService } from '../../settings/settings.service';
import { OtpChallenge, OtpVerification } from './domain/otp-challenge';
import { OtpChannel, OtpCode, OtpPurpose } from './entities/otp-code.entity';

export interface IssueOtp {
  destination: string;
  purpose: OtpPurpose;
  channel: OtpChannel;
  userId?: string | null;
  /** Objet auquel le code est lié (ex. document à signer) : il ne vaut que pour lui. */
  subject?: string | null;
}

export interface VerifyOtp {
  destination: string;
  purpose: OtpPurpose;
  code: string;
  subject?: string | null;
}

const VERIFICATION_ERRORS: Record<Exclude<OtpVerification, OtpVerification.Valid>, DomainError> = {
  [OtpVerification.Invalid]: new DomainError(
    'OTP_INVALID',
    'Code incorrect. Vérifiez le code reçu.',
  ),
  [OtpVerification.Used]: new DomainError(
    'OTP_INVALID',
    'Ce code a déjà été utilisé. Veuillez demander un nouveau code.',
  ),
  [OtpVerification.Expired]: new DomainError(
    'OTP_EXPIRED',
    'Ce code a expiré. Veuillez demander un nouveau code.',
  ),
  [OtpVerification.TooManyAttempts]: new DomainError(
    'OTP_TOO_MANY_ATTEMPTS',
    'Trop de tentatives. Veuillez demander un nouveau code.',
  ),
};

const PURPOSE_LABELS: Record<OtpPurpose, string> = {
  [OtpPurpose.Registration]: 'de création de compte',
  [OtpPurpose.Login]: 'de connexion',
  [OtpPurpose.PasswordReset]: 'de réinitialisation du mot de passe',
  [OtpPurpose.EmailVerification]: 'de vérification de votre e-mail',
  [OtpPurpose.ContractSignature]: 'de signature électronique',
};

@Injectable()
export class OtpService {
  constructor(
    @InjectRepository(OtpCode) private readonly otps: Repository<OtpCode>,
    private readonly settings: SettingsService,
    private readonly sender: MessageSender,
  ) {}

  async issue(request: IssueOtp, now = new Date()): Promise<{ expiresInSeconds: number }> {
    const ttlMinutes = this.settings.get('otp.ttlMinutes');
    const code = OtpChallenge.generateCode();
    const challenge = OtpChallenge.issue({
      code,
      issuedAt: now,
      ttlMinutes,
      maxAttempts: this.settings.get('otp.maxAttempts'),
    });
    await this.otps.manager.transaction(async (manager) => {
      await lockDestination(manager, request.destination);
      const otps = manager.getRepository(OtpCode);
      await this.assertNotAbusive(otps, request.destination, request.purpose, now);
      await otps.update(
        { destination: request.destination, purpose: request.purpose, status: 'PENDING' },
        { status: 'INVALIDATED' },
      );
      await otps.insert({
        ...request,
        userId: request.userId ?? null,
        subject: request.subject ?? null,
        ...challenge.snapshot(),
      });
    });
    await this.deliver(request, code, ttlMinutes);
    return { expiresInSeconds: ttlMinutes * 60 };
  }

  /** Lève une DomainError si le code n'est pas accepté ; le code est consommé en cas de succès. */
  async verify(request: VerifyOtp, now = new Date()): Promise<void> {
    const outcome = await this.otps.manager.transaction(async (manager) => {
      const otps = manager.getRepository(OtpCode);
      const record = await otps.findOne({
        where: { destination: request.destination, purpose: request.purpose },
        order: { issuedAt: 'DESC' },
        lock: { mode: 'pessimistic_write' },
      });
      if (!record || record.subject !== (request.subject ?? null)) return OtpVerification.Invalid;

      const challenge = OtpChallenge.restore(record);
      const result = challenge.verify(request.code, now);
      const { attempts, status } = challenge.snapshot();
      await otps.update(record.id, { attempts, status });
      return result;
    });
    if (outcome !== OtpVerification.Valid) throw VERIFICATION_ERRORS[outcome];
  }

  /** Le plafond horaire est compté par usage : épuiser les codes de connexion ne bloque pas la réinitialisation. */
  private async assertNotAbusive(
    otps: Repository<OtpCode>,
    destination: string,
    purpose: OtpPurpose,
    now: Date,
  ): Promise<void> {
    const cooldownStart = new Date(
      now.getTime() - this.settings.get('otp.resendCooldownSeconds') * 1000,
    );
    const recent = await otps.count({
      where: { destination, purpose, issuedAt: MoreThan(cooldownStart) },
    });
    if (recent > 0) {
      throw tooManyRequests(
        'OTP_RATE_LIMITED',
        'Un code vient de vous être envoyé. Patientez avant d’en demander un nouveau.',
      );
    }
    const hourStart = new Date(now.getTime() - 3_600_000);
    const lastHour = await otps.count({
      where: { destination, purpose, issuedAt: MoreThan(hourStart) },
    });
    if (lastHour >= this.settings.get('otp.maxPerHourPerDestination')) {
      throw tooManyRequests(
        'OTP_RATE_LIMITED',
        'Trop de codes demandés. Veuillez réessayer dans une heure.',
      );
    }
  }

  private async deliver(request: IssueOtp, code: string, ttlMinutes: number): Promise<void> {
    const text = `Votre code ${PURPOSE_LABELS[request.purpose]} Wayicar : ${code}. Valable ${ttlMinutes} minutes. Ne le communiquez à personne.`;
    await this.sender.send({
      channel: request.channel,
      to: request.destination,
      subject: request.channel === OtpChannel.Email ? 'Votre code Wayicar' : undefined,
      text,
    });
  }
}

/** Sérialise les émissions vers une même destination (citext : insensible à la casse). */
async function lockDestination(manager: EntityManager, destination: string): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtext(lower($1)))', [destination]);
}
