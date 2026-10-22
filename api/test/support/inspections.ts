import { randomBytes } from 'node:crypto';
import { Response } from 'supertest';
import { bearer, RegisteredAccount } from './accounts';
import { TestContext } from './test-app';

export type Phase = 'check-in' | 'check-out';

export const REQUIRED_ZONES = [
  'FRONT',
  'REAR',
  'LEFT',
  'RIGHT',
  'FRONT_RIGHT',
  'REAR_LEFT',
  'INTERIOR',
  'DASHBOARD',
];

/** JPEG réduit à son en-tête (dimensions lues sans décodage), suivi d'octets propres à chaque prise. */
export function jpegPhoto(width = 1600, height = 1200): Buffer {
  return Buffer.concat([
    Buffer.from([
      0xff,
      0xd8,
      0xff,
      0xe0,
      0x00,
      0x04,
      0x00,
      0x00,
      0xff,
      0xc0,
      0x00,
      0x11,
      0x08,
      height >> 8,
      height & 0xff,
      width >> 8,
      width & 0xff,
      0x03,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]),
    randomBytes(64),
    Buffer.from([0xff, 0xd9]),
  ]);
}

const base = (id: string, phase: Phase) => `/bookings/${id}/inspections/${phase}`;

export const openInspection = (
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
  phase: Phase,
) => ctx.http().post(base(id, phase)).set(bearer(account.accessToken)).send({});

export const getInspection = (
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
  phase: Phase,
) => ctx.http().get(base(id, phase)).set(bearer(account.accessToken));

export const uploadPhoto = (
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
  phase: Phase,
  zone: string,
  fields: Record<string, string> = {},
  file: Buffer = jpegPhoto(),
) => {
  let request = ctx
    .http()
    .post(`${base(id, phase)}/media`)
    .set(bearer(account.accessToken))
    .field('zone', zone);
  for (const [key, value] of Object.entries(fields)) request = request.field(key, value);
  return request.attach('file', file, { filename: 'photo.jpg', contentType: 'image/jpeg' });
};

export const putReadings = (
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
  phase: Phase,
  readings: Record<string, unknown>,
) =>
  ctx
    .http()
    .put(`${base(id, phase)}/readings`)
    .set(bearer(account.accessToken))
    .send(readings);

export const declareDamage = (
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
  phase: Phase,
  damage: Record<string, unknown>,
) =>
  ctx
    .http()
    .post(`${base(id, phase)}/damages`)
    .set(bearer(account.accessToken))
    .send(damage);

/** Signe la version affichée, relue juste avant. */
export async function signInspection(
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
  phase: Phase,
): Promise<Response> {
  const { body } = await getInspection(ctx, account, id, phase).expect(200);
  return ctx
    .http()
    .post(`${base(id, phase)}/sign`)
    .set(bearer(account.accessToken))
    .send({ version: body.version });
}

/** Les 8 photos obligatoires, envoyées par une partie. */
export async function photographAll(
  ctx: TestContext,
  account: RegisteredAccount,
  id: string,
  phase: Phase,
): Promise<string[]> {
  const ids: string[] = [];
  for (const zone of REQUIRED_ZONES) {
    const { body } = await uploadPhoto(ctx, account, id, phase, zone).expect(201);
    ids.push(body.id as string);
  }
  return ids;
}

const FUEL_BY_QUARTER = ['EMPTY', 'QUARTER', 'HALF', 'THREE_QUARTERS', 'FULL'];

/** Relevés des anciens tests (pourcentage) ramenés au quart le plus proche. */
export const fuelLevelOf = (percent: number) => FUEL_BY_QUARTER[Math.round(percent / 25)];

/**
 * État des lieux complet : le propriétaire l'ouvre, photographie, saisit les relevés et le valide,
 * puis le locataire le valide à son tour. `beforeSigning` : dommages ou réserves à ajouter.
 */
export async function completeInspection(
  ctx: TestContext,
  parties: { renter: RegisteredAccount; owner: RegisteredAccount },
  id: string,
  phase: Phase,
  readings: { mileageKm: number; fuelLevel: string; accessories?: string[] },
  beforeSigning?: (photoIds: string[]) => Promise<void>,
): Promise<Response['body']> {
  await openInspection(ctx, parties.owner, id, phase).expect(200);
  const photoIds = await photographAll(ctx, parties.owner, id, phase);
  await putReadings(ctx, parties.owner, id, phase, {
    accessories: ['KEYS', 'REGISTRATION'],
    ...readings,
  }).expect(200);
  await beforeSigning?.(photoIds);
  await signInspection(ctx, parties.owner, id, phase).then((res) => expectStatus(res, 200));
  const res = await signInspection(ctx, parties.renter, id, phase);
  expectStatus(res, 200);
  return res.body;
}

/** Dommage chiffré par le propriétaire au retour, contesté par le locataire : litige (MFC-05H). */
export async function damagedReturn(
  ctx: TestContext,
  parties: { renter: RegisteredAccount; owner: RegisteredAccount },
  id: string,
  readings: { mileageKm: number; fuelLevel: string },
  description: string,
  estimatedAmount = 30_000,
): Promise<void> {
  await completeInspection(ctx, parties, id, 'check-out', readings, async ([photoId]) => {
    await declareDamage(ctx, parties.owner, id, 'check-out', {
      type: 'SCRATCH_DENT',
      severity: 'MAJOR',
      zone: 'REAR',
      description,
      mediaIds: [photoId],
      estimatedAmount,
    }).expect(201);
  });
  await ctx
    .http()
    .post(`/bookings/${id}/return-claim/contest`)
    .set(bearer(parties.renter.accessToken))
    .send({ reason: description })
    .expect(200);
}

function expectStatus(res: Response, status: number): void {
  if (res.status !== status) {
    throw new Error(`Attendu ${status}, reçu ${res.status} : ${JSON.stringify(res.body)}`);
  }
}
