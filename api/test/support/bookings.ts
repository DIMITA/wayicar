import { Response } from 'supertest';
import { BookingJobRunner } from '../../src/modules/bookings/booking-jobs';
import { BookingJob } from '../../src/modules/bookings/ports/booking-scheduler';
import { bearer, RegisteredAccount, registerAccount } from './accounts';
import { signPendingDocuments } from './contracts';
import { completeInspection, damagedReturn, fuelLevelOf } from './inspections';
import { decide, uploadIdentity, uploadLicence, uploadSelfie } from './kyc';
import { TestContext } from './test-app';
import { publishedVehicle, setPricing } from './vehicles';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

/** Instant ISO à `hours` heures de l'horloge des tests, à la minute près. */
export function inHours(ctx: TestContext, hours: number): string {
  const date = new Date(ctx.clock.now().getTime() + hours * HOUR);
  date.setUTCSeconds(0, 0);
  return date.toISOString();
}

/** Décale un instant déjà réservé : insensible à la minute qui passe pendant le test. */
export const hoursAfter = (instant: string, hours: number) =>
  new Date(Date.parse(instant) + hours * HOUR).toISOString();

/** Profil prêt pour une première réservation (RM-PROF-004) : e-mail vérifié, identité, adresse. */
export async function completeProfile(ctx: TestContext, account: RegisteredAccount): Promise<void> {
  await ctx
    .http()
    .post('/me/email/verification/confirm')
    .set(bearer(account.accessToken))
    .send({ code: ctx.messages.lastCodeFor(account.email) })
    .expect(200);
  await ctx
    .http()
    .patch('/me')
    .set(bearer(account.accessToken))
    .send({ birthDate: '1990-04-12', address: 'Rue 12, Akpakpa', city: 'Cotonou' })
    .expect(200);
}

/**
 * Conducteur au profil complet puis au KYC validé (identité, permis, selfie). Le profil est rempli
 * avant le dépôt : la date de naissance est verrouillée dès la transmission du dossier (MFC-02A §6).
 */
export async function readyRenter(
  ctx: TestContext,
  admin: RegisteredAccount,
): Promise<RegisteredAccount> {
  const renter = await registerAccount(ctx);
  await completeProfile(ctx, renter);
  await uploadIdentity(ctx, renter).expect(201);
  await uploadLicence(ctx, renter).expect(201);
  await uploadSelfie(ctx, renter).expect(201);
  await ctx.http().post('/me/kyc/submit').set(bearer(renter.accessToken)).expect(200);
  await decide(ctx, admin, renter.id, 'approve', { comment: 'Pièces conformes' });
  return renter;
}

/** Annonce publiée, 35 000 FCFA par jour, réglages tarifaires et de caution facultatifs. */
export async function bookableVehicle(
  ctx: TestContext,
  owner: RegisteredAccount,
  admin: RegisteredAccount,
  pricing: Record<string, unknown> = {},
  details: Record<string, unknown> = {},
): Promise<string> {
  const id = await publishedVehicle(ctx, owner, admin, details);
  if (Object.keys(pricing).length) {
    await setPricing(ctx, owner, id, { dailyPrice: 35_000, ...pricing }).expect(200);
  }
  if (pricing.depositAmount === undefined) {
    // Annonce publiée avant que la caution soit obligatoire : elle reste réservable sans caution.
    await ctx.dataSource.query(`UPDATE vehicles SET "depositAmount" = 0 WHERE id = $1`, [id]);
  }
  return id;
}

export interface BookingRequest {
  vehicleId: string;
  startAt: string;
  endAt: string;
  options?: string[];
  message?: string;
  expectedTotalAmount?: number;
  acceptRentalTerms?: boolean;
  promoCode?: string;
  trackerConsent?: boolean;
  companyId?: string;
}

export const requestBooking = (ctx: TestContext, renter: RegisteredAccount, body: BookingRequest) =>
  ctx
    .http()
    .post('/bookings')
    .set(bearer(renter.accessToken))
    .send({ acceptRentalTerms: true, ...body });

export const getBooking = (ctx: TestContext, account: RegisteredAccount, id: string) =>
  ctx.http().get(`/bookings/${id}`).set(bearer(account.accessToken));

export const act = (
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
  action: string,
  body: Record<string, unknown> = {},
) => ctx.http().post(`/bookings/${id}/${action}`).set(bearer(account.accessToken)).send(body);

/** Moyen de paiement par défaut des tests : Mobile Money MTN, numéro du compte (WF-13). */
export const MOBILE_MONEY = { operator: 'MTN' };

/** Paiement lancé par le locataire puis confirmé par le prestataire simulé (MFC-06). */
export async function payBooking(
  ctx: TestContext,
  renter: RegisteredAccount,
  admin: RegisteredAccount,
  id: string,
): Promise<{ paymentId: string }> {
  const { body: payment } = await act(ctx, renter, id, 'payment', MOBILE_MONEY).expect(200);
  await simulate(ctx, admin, payment.id as string, 'success').expect(200);
  return { paymentId: payment.id as string };
}

export const simulate = (
  ctx: TestContext,
  admin: RegisteredAccount,
  paymentId: string,
  result: 'success' | 'failure' | 'settlement',
) =>
  ctx
    .http()
    .post(`/admin/bookings/payments/${paymentId}/simulate-${result}`)
    .set(bearer(admin.accessToken))
    .send({});

/**
 * Demande, accord du propriétaire et paiement : réservation confirmée. Par défaut, les deux parties
 * signent aussi le contrat (MFC-07), exigé au check-in.
 */
export async function confirmedBooking(
  ctx: TestContext,
  parties: { renter: RegisteredAccount; owner: RegisteredAccount; admin: RegisteredAccount },
  request: BookingRequest,
  options: { signContract?: boolean } = {},
): Promise<Response['body']> {
  const { body } = await requestBooking(ctx, parties.renter, request).expect(201);
  if (body.status === 'PENDING_OWNER') {
    await act(ctx, parties.owner, body.id as string, 'accept').expect(200);
  }
  await payBooking(ctx, parties.renter, parties.admin, body.id as string);
  if (options.signContract ?? true) await signPendingDocuments(ctx, parties, body.id as string);
  const { body: confirmed } = await getBooking(ctx, parties.renter, body.id as string).expect(200);
  return confirmed;
}

/**
 * Remise ou restitution par l'état des lieux validé des deux parties (MFC-08). Avant le départ, les
 * documents contractuels encore en attente (avenant d'une modification) sont signés. `damage` :
 * dommage chiffré au retour puis contesté par le locataire, ce qui ouvre un litige.
 */
export async function handover(
  ctx: TestContext,
  step: 'check-in' | 'check-out',
  parties: { renter: RegisteredAccount; owner: RegisteredAccount },
  id: string,
  readings: { mileageKm: number; fuelLevelPercent: number },
  options: { damage?: string } = {},
): Promise<Response['body']> {
  if (step === 'check-in') await signPendingDocuments(ctx, parties, id);
  const levels = {
    mileageKm: readings.mileageKm,
    fuelLevel: fuelLevelOf(readings.fuelLevelPercent),
  };
  if (options.damage) await damagedReturn(ctx, parties, id, levels, options.damage);
  else await completeInspection(ctx, parties, id, step, levels);
  const { body } = await getBooking(ctx, parties.renter, id).expect(200);
  return body;
}

export const runJob = (ctx: TestContext, job: BookingJob, targetId: string) =>
  ctx.app.get(BookingJobRunner).run(job, targetId);

export async function eventTypes(
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
): Promise<string[]> {
  const { body } = await ctx
    .http()
    .get(`/bookings/${id}/events`)
    .set(bearer(account.accessToken))
    .expect(200);
  return (body as { type: string }[]).map((event) => event.type);
}

export const subjectsOf = (ctx: TestContext, account: RegisteredAccount) =>
  ctx.messages.messagesTo(account.email).map((message) => message.subject);
