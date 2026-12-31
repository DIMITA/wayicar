import { randomBytes } from 'node:crypto';
import { Response } from 'supertest';
import { bearer, registerAccount, RegisteredAccount } from './accounts';
import { decide, JPEG, PDF, uploadIdentity, uploadSelfie } from './kyc';
import { TestContext } from './test-app';

export { JPEG, PDF };

/** JPEG distinct à chaque appel : les doublons sont refusés. */
export const photo = () => Buffer.concat([JPEG, randomBytes(32)]);

export const VEHICLE = {
  brand: 'Toyota',
  model: 'Corolla',
  year: 2019,
  plateNumber: 'AB 1234 RB',
  mileageKm: 85_000,
  energy: 'PETROL',
  transmission: 'AUTOMATIC',
  seats: 5,
  doors: 4,
  color: 'Gris',
  category: 'SEDAN',
  description: 'Berline confortable et climatisée, idéale pour la ville et les longs trajets.',
  countryCode: 'BJ',
  city: 'Cotonou',
  locationLabel: 'Fidjrossè',
  address: 'Rue 12.345, maison bleue',
  latitude: 6.35,
  longitude: 2.38,
};

/** Caution exigée à la publication. */
export const DEPOSIT = 50_000;

let plateSequence = 0;
export const uniquePlate = () => {
  plateSequence += 1;
  return `AB ${String(1000 + plateSequence)} RB`;
};

const inOneYear = () => new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);

/** Propriétaire au KYC validé (identité + selfie, MFC-02). */
export async function verifiedOwner(
  ctx: TestContext,
  admin: RegisteredAccount,
): Promise<RegisteredAccount> {
  const owner = await registerAccount(ctx, { roles: ['OWNER'] });
  await uploadIdentity(ctx, owner).expect(201);
  await uploadSelfie(ctx, owner).expect(201);
  await ctx.http().post('/me/kyc/submit').set(bearer(owner.accessToken)).expect(200);
  await decide(ctx, admin, owner.id, 'approve', { comment: 'Pièces conformes' });
  return owner;
}

export const asUser = (account: RegisteredAccount) => bearer(account.accessToken);

export async function createVehicle(
  ctx: TestContext,
  owner: RegisteredAccount,
  overrides: Record<string, unknown> = {},
): Promise<{ id: string; [key: string]: unknown }> {
  const { body } = await ctx
    .http()
    .post('/me/vehicles')
    .set(asUser(owner))
    .send({ ...VEHICLE, plateNumber: uniquePlate(), ...overrides })
    .expect(201);
  return body as { id: string; [key: string]: unknown };
}

export function uploadDocument(
  ctx: TestContext,
  owner: RegisteredAccount,
  vehicleId: string,
  fields: Record<string, string>,
  file: Buffer = PDF,
) {
  let request = ctx.http().post(`/me/vehicles/${vehicleId}/documents`).set(asUser(owner));
  for (const [name, value] of Object.entries(fields)) request = request.field(name, value);
  return request.attach('front', file, 'document.pdf');
}

export const REGISTRATION = {
  type: 'REGISTRATION',
  holderName: 'Awa Koné',
  documentNumber: 'CG-778899',
};
export const insurance = () => ({
  type: 'INSURANCE',
  expiryDate: inOneYear(),
  issuingAuthority: 'NSIA',
});

export function uploadPhoto(
  ctx: TestContext,
  owner: RegisteredAccount,
  vehicleId: string,
  content: Buffer = photo(),
) {
  return ctx
    .http()
    .post(`/me/vehicles/${vehicleId}/photos`)
    .set(asUser(owner))
    .attach('file', content, 'photo.jpg');
}

export function setPricing(
  ctx: TestContext,
  owner: RegisteredAccount,
  vehicleId: string,
  pricing: Record<string, unknown> = { dailyPrice: 35_000, depositAmount: DEPOSIT },
) {
  return ctx.http().put(`/me/vehicles/${vehicleId}/pricing`).set(asUser(owner)).send(pricing);
}

/** Fiche complète : informations, prix, carte grise, assurance, 5 photos. */
export async function completeVehicle(
  ctx: TestContext,
  owner: RegisteredAccount,
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const { id } = await createVehicle(ctx, owner, overrides);
  await setPricing(ctx, owner, id).expect(200);
  await uploadDocument(ctx, owner, id, REGISTRATION).expect(201);
  await uploadDocument(ctx, owner, id, insurance()).expect(201);
  for (let i = 0; i < 5; i += 1) await uploadPhoto(ctx, owner, id).expect(201);
  return id;
}

export const submit = (ctx: TestContext, owner: RegisteredAccount, vehicleId: string) =>
  ctx.http().post(`/me/vehicles/${vehicleId}/submit`).set(asUser(owner));

export async function acceptAllDocuments(
  ctx: TestContext,
  admin: RegisteredAccount,
  vehicleId: string,
): Promise<void> {
  const { body } = await ctx
    .http()
    .get(`/admin/vehicles/${vehicleId}`)
    .set(asUser(admin))
    .expect(200);
  for (const document of body.documents as { id: string; status: string }[]) {
    if (document.status !== 'IN_REVIEW') continue;
    await ctx
      .http()
      .post(`/admin/vehicles/documents/${document.id}/accept`)
      .set(asUser(admin))
      .expect(200);
  }
}

export const approve = (ctx: TestContext, admin: RegisteredAccount, vehicleId: string) =>
  ctx.http().post(`/admin/vehicles/${vehicleId}/approve`).set(asUser(admin)).send({});

/** Annonce complète, soumise, documents validés et publiée. */
export async function publishedVehicle(
  ctx: TestContext,
  owner: RegisteredAccount,
  admin: RegisteredAccount,
  overrides: Record<string, unknown> = {},
): Promise<string> {
  const id = await completeVehicle(ctx, owner, overrides);
  await submit(ctx, owner, id).expect(200);
  await acceptAllDocuments(ctx, admin, id);
  await approve(ctx, admin, id).expect(200);
  return id;
}

export const ownerVehicle = (ctx: TestContext, owner: RegisteredAccount, vehicleId: string) =>
  ctx.http().get(`/me/vehicles/${vehicleId}`).set(asUser(owner)).expect(200);

export async function historyActions(
  ctx: TestContext,
  owner: RegisteredAccount,
  vehicleId: string,
): Promise<string[]> {
  const { body }: Response = await ctx
    .http()
    .get(`/me/vehicles/${vehicleId}/history`)
    .set(asUser(owner))
    .expect(200);
  return (body as { action: string }[]).map((entry) => entry.action);
}

export const isoIn = (days: number, hour = 9) => {
  const date = new Date(Date.now() + days * 86_400_000);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
};
