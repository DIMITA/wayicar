import { Response } from 'supertest';
import { bearer, RegisteredAccount } from './accounts';
import { bookableVehicle, confirmedBooking, inHours, readyRenter } from './bookings';
import { staff } from './kyc';
import { verifiedOwner } from './vehicles';
import { TestContext } from './test-app';

/**
 * Le code de signature est limité par numéro (otp.resendCooldownSeconds, otp.maxPerHourPerDestination).
 * Les tests vieillissent les codes déjà émis plutôt que d'avancer l'horloge, qui décalerait les dates.
 */
async function ageSignatureCodes(ctx: TestContext, account: RegisteredAccount): Promise<void> {
  await ctx.dataSource.query(
    `UPDATE otp_codes SET "issuedAt" = "issuedAt" - interval '61 minutes'
     WHERE destination = $1 AND purpose = 'CONTRACT_SIGNATURE'`,
    [account.phone],
  );
}

export const getContract = (ctx: TestContext, account: RegisteredAccount, bookingId: string) =>
  ctx.http().get(`/bookings/${bookingId}/contract`).set(bearer(account.accessToken));

export const getDocument = (ctx: TestContext, account: RegisteredAccount, documentId: string) =>
  ctx.http().get(`/contracts/documents/${documentId}`).set(bearer(account.accessToken));

export const documentAction = (
  ctx: TestContext,
  account: RegisteredAccount,
  documentId: string,
  action: string,
  body: Record<string, unknown> = {},
) =>
  ctx
    .http()
    .post(`/contracts/documents/${documentId}/${action}`)
    .set(bearer(account.accessToken))
    .send(body);

export const adminAction = (
  ctx: TestContext,
  admin: RegisteredAccount,
  path: string,
  body: Record<string, unknown> = {},
) => ctx.http().post(`/admin/contracts/${path}`).set(bearer(admin.accessToken)).send(body);

/** Code de signature envoyé par SMS au numéro du signataire. */
export async function requestSignatureCode(
  ctx: TestContext,
  account: RegisteredAccount,
  documentId: string,
): Promise<string> {
  await ageSignatureCodes(ctx, account);
  await documentAction(ctx, account, documentId, 'signature-code').expect(200);
  return ctx.messages.lastCodeFor(account.phone);
}

/**
 * Parcours complet : consultation, code SMS, consentement et empreinte de la version lue. Un refus
 * dès la demande de code (document clos, version obsolète) est renvoyé tel quel.
 */
export async function signDocument(
  ctx: TestContext,
  account: RegisteredAccount,
  documentId: string,
  expectedStatus = 200,
): Promise<Response> {
  const { body: document } = await getDocument(ctx, account, documentId).expect(200);
  await ageSignatureCodes(ctx, account);
  const codeRequest = await documentAction(ctx, account, documentId, 'signature-code');
  if (codeRequest.status !== 200) {
    expect(codeRequest.status).toBe(expectedStatus);
    return codeRequest;
  }
  return documentAction(ctx, account, documentId, 'sign', {
    documentSha256: document.sha256,
    consent: true,
    code: ctx.messages.lastCodeFor(account.phone),
  }).expect(expectedStatus);
}

/** Les deux parties signent chaque document en attente de leur signature. */
export async function signPendingDocuments(
  ctx: TestContext,
  parties: { renter: RegisteredAccount; owner: RegisteredAccount },
  bookingId: string,
): Promise<void> {
  for (const account of [parties.renter, parties.owner]) {
    const { body: contract } = await getContract(ctx, account, bookingId).expect(200);
    for (const document of contract.documents as { id: string; actions: string[] }[]) {
      if (document.actions.includes('SIGN')) {
        await signDocument(ctx, account, document.id);
      }
    }
  }
}

export interface ContractParties {
  admin: RegisteredAccount;
  owner: RegisteredAccount;
  renter: RegisteredAccount;
  vehicleId: string;
}

/** Locataire, propriétaire et annonce prêts à réserver (KYC validés). */
export async function contractParties(ctx: TestContext): Promise<ContractParties> {
  const admin = await staff(ctx, 'ADMIN');
  const owner = await verifiedOwner(ctx, admin);
  const renter = await readyRenter(ctx, admin);
  const vehicleId = await bookableVehicle(ctx, owner, admin);
  return { admin, owner, renter, vehicleId };
}

/** Réservation confirmée (payée), contrat généré mais pas encore signé. */
export async function unsignedBooking(
  ctx: TestContext,
  parties: ContractParties,
  startInHours = 30,
  durationHours = 48,
): Promise<{ id: string; contract: ContractBody }> {
  const booking = (await confirmedBooking(
    ctx,
    parties,
    {
      vehicleId: parties.vehicleId,
      startAt: inHours(ctx, startInHours),
      endAt: inHours(ctx, startInHours + durationHours),
    },
    { signContract: false },
  )) as { id: string };
  const { body } = await getContract(ctx, parties.renter, booking.id).expect(200);
  return { id: booking.id, contract: body as ContractBody };
}

export interface DocumentBody {
  id: string;
  number: string;
  kind: string;
  sequence: number;
  version: number;
  status: string;
  sha256: string;
  actions: string[];
  [key: string]: unknown;
}

export interface ContractBody {
  id: string;
  number: string;
  status: string;
  fullySigned: boolean;
  documents: DocumentBody[];
}

/** Téléchargement du PDF en tampon binaire (signé par défaut s'il existe). */
export function downloadPdf(
  ctx: TestContext,
  account: RegisteredAccount,
  documentId: string,
  variant?: 'ORIGINAL' | 'SIGNED',
) {
  return ctx
    .http()
    .get(`/contracts/documents/${documentId}/pdf${variant ? `?variant=${variant}` : ''}`)
    .set(bearer(account.accessToken))
    .buffer(true)
    .parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    });
}
