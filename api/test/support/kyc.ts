import { Response } from 'supertest';
import { bearer, grantRole, registerAccount, RegisteredAccount } from './accounts';
import { TestContext } from './test-app';

export const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46]);
export const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
export const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n');

export const IDENTITY_FIELDS = {
  kind: 'NATIONAL_ID',
  documentNumber: 'BJ-1234567890',
  issuingCountry: 'BJ',
  nationality: 'BJ',
  firstName: 'Awa',
  lastName: 'Koné',
  birthDate: '1990-04-12',
  issueDate: '2022-03-01',
  expiryDate: '2032-02-28',
};

export const LICENCE_FIELDS = {
  documentNumber: 'PC-778899',
  issuingCountry: 'BJ',
  firstName: 'Awa',
  lastName: 'Koné',
  issueDate: '2015-06-01',
  expiryDate: '2030-05-31',
  categories: 'B',
};

type Fields = Record<string, string>;

export function uploadIdentity(
  ctx: TestContext,
  account: RegisteredAccount,
  overrides: Fields = {},
  files: { front?: Buffer; back?: Buffer } = { front: JPEG, back: JPEG },
) {
  return multipart(
    ctx,
    account,
    '/me/kyc/documents/identity',
    { ...IDENTITY_FIELDS, ...overrides },
    files,
  );
}

export function uploadLicence(
  ctx: TestContext,
  account: RegisteredAccount,
  overrides: Fields = {},
  files: { front?: Buffer; back?: Buffer } = { front: JPEG, back: PNG },
) {
  return multipart(
    ctx,
    account,
    '/me/kyc/documents/driving-licence',
    { ...LICENCE_FIELDS, ...overrides },
    files,
  );
}

export function uploadSelfie(ctx: TestContext, account: RegisteredAccount, content: Buffer = JPEG) {
  return ctx
    .http()
    .post('/me/kyc/documents/selfie')
    .set(bearer(account.accessToken))
    .attach('file', content, 'selfie.jpg');
}

function multipart(
  ctx: TestContext,
  account: RegisteredAccount,
  path: string,
  fields: Fields,
  files: { front?: Buffer; back?: Buffer },
) {
  let request = ctx.http().post(path).set(bearer(account.accessToken));
  for (const [name, value] of Object.entries(fields)) request = request.field(name, value);
  if (files.front) request = request.attach('front', files.front, 'recto.jpg');
  if (files.back) request = request.attach('back', files.back, 'verso.jpg');
  return request;
}

/** Conducteur avec pièce d'identité, permis et selfie déposés puis dossier transmis. */
export async function submittedDriver(ctx: TestContext): Promise<RegisteredAccount> {
  const account = await registerAccount(ctx);
  await uploadIdentity(ctx, account).expect(201);
  await uploadLicence(ctx, account).expect(201);
  await uploadSelfie(ctx, account).expect(201);
  await ctx.http().post('/me/kyc/submit').set(bearer(account.accessToken)).expect(200);
  return account;
}

export async function staff(
  ctx: TestContext,
  role: 'ADMIN' | 'SUPPORT',
): Promise<RegisteredAccount> {
  const account = await registerAccount(ctx);
  await grantRole(ctx.dataSource, account.id, role);
  return account;
}

export async function kycFileId(ctx: TestContext, userId: string): Promise<string> {
  const [row]: { id: string }[] = await ctx.dataSource.query(
    `SELECT id FROM kyc_files WHERE "userId" = $1`,
    [userId],
  );
  return row.id;
}

export async function decide(
  ctx: TestContext,
  admin: RegisteredAccount,
  userId: string,
  action: string,
  body: Record<string, unknown>,
  status = 200,
): Promise<Response> {
  const fileId = await kycFileId(ctx, userId);
  return ctx
    .http()
    .post(`/admin/kyc/files/${fileId}/${action}`)
    .set(bearer(admin.accessToken))
    .send(body)
    .expect(status);
}

export const myKyc = (ctx: TestContext, account: RegisteredAccount) =>
  ctx.http().get('/me/kyc').set(bearer(account.accessToken)).expect(200);

export const subjects = (ctx: TestContext, account: RegisteredAccount) =>
  ctx.messages.messagesTo(account.email).map((message) => message.subject);
