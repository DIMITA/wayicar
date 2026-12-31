import { AdministrableSettingsService } from '../../src/settings/administrable-settings.service';
import { bearer, registerAccount } from './accounts';
import { bookableVehicle, confirmedBooking, handover, inHours, readyRenter } from './bookings';
import { kycFileId, staff, submittedDriver } from './kyc';
import { publishedReviews, RENTER_REVIEW, returnedBooking } from './reviews';
import { TestContext } from './test-app';
import { completeVehicle, submit, verifiedOwner } from './vehicles';
import { fundWallet, wallet } from './wallet';

/**
 * Un dossier de chaque sorte à traiter par l'équipe : KYC et annonce à valider, litige, avis
 * signalé, alerte de conformité, campagne, coupon et entreprise en attente. Sert aux tests des
 * routes d'administration et au back-office (`/fixtures/back-office`).
 */
export async function backOffice(ctx: TestContext) {
  await ctx.app.get(AdministrableSettingsService).reload();
  const admin = await staff(ctx, 'ADMIN');
  const support = await staff(ctx, 'SUPPORT');
  const owner = await verifiedOwner(ctx, admin);
  const renter = await readyRenter(ctx, admin);
  const parties = { renter, owner, admin };
  const as = (account: { accessToken: string }) => bearer(account.accessToken);
  const post = async (account: { accessToken: string }, path: string, body: object, status = 201) =>
    (await ctx.http().post(path).set(as(account)).send(body).expect(status)).body as { id: string };

  const driver = await submittedDriver(ctx);
  const pendingVehicleId = await completeVehicle(ctx, owner);
  await submit(ctx, owner, pendingVehicleId).expect(200);

  const vehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 100_000 });
  const reviewedBookingId = await returnedBooking(ctx, parties, vehicleId);
  const { renterReviewId } = await publishedReviews(ctx, parties, reviewedBookingId, RENTER_REVIEW);
  await post(owner, `/reviews/${renterReviewId}/reports`, {
    target: 'REVIEW',
    reason: 'FAKE_REVIEW',
    details: 'Cette location n’a pas eu lieu ainsi.',
  });

  const disputedVehicleId = await bookableVehicle(ctx, owner, admin, { depositAmount: 100_000 });
  const { id: disputedBookingId } = (await confirmedBooking(ctx, parties, {
    vehicleId: disputedVehicleId,
    startAt: inHours(ctx, 2),
    endAt: inHours(ctx, 50),
  })) as { id: string };
  const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };
  await handover(ctx, 'check-in', parties, disputedBookingId, readings);
  await handover(ctx, 'check-out', parties, disputedBookingId, readings);
  const { id: disputeId } = await post(owner, '/disputes', {
    bookingId: disputedBookingId,
    category: 'DAMAGE',
    description: 'Jante avant gauche rayée au retour.',
    claimedAmount: 60_000,
  });

  // Compte qui retire aussitôt un gros montant rechargé : retrait retenu, alerte ouverte.
  await ctx
    .http()
    .patch('/admin/settings/risk.unusualAmount')
    .set(as(admin))
    .send({ value: 50_000 })
    .expect(200);
  await fundWallet(ctx, renter, 100_000);
  await wallet(ctx, renter, 'post', '/withdrawals', { amount: 100_000, operator: 'MTN' }).expect(
    409,
  );

  const { id: campaignId } = await post(admin, '/admin/campaigns', {
    type: 'ADMINISTRATIVE',
    title: 'Nouveaux horaires du support',
    body: 'Le support répond désormais de 8 h à 20 h.',
    channels: ['PUSH'],
  });
  const { id: couponId } = await post(admin, '/admin/coupons', {
    code: 'BIENVENUE',
    label: 'Offre de bienvenue',
    amount: 2_000,
    maxRedemptions: 100,
    expiresAt: inHours(ctx, 24 * 60),
  });
  const { id: companyId } = await post(renter, '/me/companies', {
    name: 'Atlantique Conseil',
    registrationNumber: 'RB/COT/22 B 1234',
    address: 'Boulevard de la Marina, Cotonou',
    billingEmail: 'compta@exemple.test',
  });
  await registerAccount(ctx);

  return {
    admin,
    support,
    owner,
    renter,
    driver,
    kycFileId: await kycFileId(ctx, driver.id),
    vehicleId,
    pendingVehicleId,
    reviewedBookingId,
    renterReviewId,
    disputedBookingId,
    disputeId,
    campaignId,
    couponId,
    companyId,
  };
}
