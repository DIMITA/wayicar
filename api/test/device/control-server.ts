import { execFile } from 'node:child_process';
import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { promisify } from 'node:util';
import { RegisteredAccount, registerAccount } from '../support/accounts';
import {
  act,
  confirmedBooking,
  handover,
  inHours,
  requestBooking,
  simulate,
} from '../support/bookings';
import { backOffice } from '../support/back-office';
import { contractParties, ContractParties } from '../support/contracts';
import { decide, staff } from '../support/kyc';
import { resetDatabase, TestContext } from '../support/test-app';
import { settleTopUp } from '../support/wallet';

type Body = Record<string, unknown>;
type Handler = (ctx: TestContext, params: string[], body: Body) => Promise<unknown>;

class NotFound extends Error {}

const run = promisify(execFile);
const ANDROID_PACKAGE = 'app.wayicar.wayicar';

/** Administrateur des fixtures, recréé après chaque remise à zéro. */
const admins = new WeakMap<TestContext, RegisteredAccount>();

async function adminOf(ctx: TestContext): Promise<RegisteredAccount> {
  if (!admins.has(ctx)) admins.set(ctx, await staff(ctx, 'ADMIN'));
  return admins.get(ctx)!;
}

async function marketplace(ctx: TestContext): Promise<ContractParties> {
  const parties = await contractParties(ctx);
  admins.set(ctx, parties.admin);
  return parties;
}

type BookingStage = 'requested' | 'accepted' | 'paid' | 'confirmed' | 'started' | 'returned';

/**
 * Réservation de 3 jours partant dans 2 h (check-in ouvert), menée jusqu'au stade demandé par les
 * mêmes étapes que les tests e2e de l'API.
 */
async function bookingAt(ctx: TestContext, stage: BookingStage) {
  const parties = await marketplace(ctx);
  const request = {
    vehicleId: parties.vehicleId,
    startAt: inHours(ctx, 2),
    endAt: inHours(ctx, 74),
  };
  const bookingId = ['requested', 'accepted'].includes(stage)
    ? await pendingBooking(ctx, parties, request, stage === 'accepted')
    : (
        (await confirmedBooking(ctx, parties, request, { signContract: stage !== 'paid' })) as {
          id: string;
        }
      ).id;
  if (stage === 'started' || stage === 'returned') {
    await handover(ctx, 'check-in', parties, bookingId, {
      mileageKm: 48_210,
      fuelLevelPercent: 100,
    });
  }
  if (stage === 'returned') {
    await handover(ctx, 'check-out', parties, bookingId, {
      mileageKm: 48_400,
      fuelLevelPercent: 100,
    });
  }
  return { ...parties, bookingId };
}

async function pendingBooking(
  ctx: TestContext,
  parties: ContractParties,
  request: { vehicleId: string; startAt: string; endAt: string },
  accept: boolean,
): Promise<string> {
  const { body } = await requestBooking(ctx, parties.renter, request).expect(201);
  if (accept) await act(ctx, parties.owner, body.id as string, 'accept').expect(200);
  return body.id as string;
}

async function pendingPaymentOf(ctx: TestContext, bookingId: string): Promise<string> {
  const [row]: { id: string }[] = await ctx.dataSource.query(
    `SELECT id FROM booking_payments WHERE "bookingId" = $1 ORDER BY "createdAt" DESC LIMIT 1`,
    [bookingId],
  );
  if (!row) throw new NotFound();
  return row.id;
}

/**
 * Pilote l'API des tests sur appareil (integration_test) : ce que l'application ne peut pas faire
 * elle-même, lire un OTP, préparer les autres acteurs, avancer l'horloge. Jamais servi par l'API :
 * ce serveur n'existe que dans `pnpm device:server`.
 */
const routes: Array<[method: string, pattern: RegExp, handler: Handler]> = [
  [
    'POST',
    /^\/reset$/,
    async (ctx) => {
      admins.delete(ctx);
      await resetDatabase(ctx.dataSource);
      ctx.messages.clear();
      ctx.clock.reset();
    },
  ],
  [
    'GET',
    /^\/otp\/([^/]+)$/,
    (ctx, [destination]) => {
      try {
        return Promise.resolve({ code: ctx.messages.lastCodeFor(destination) });
      } catch {
        return Promise.reject(new NotFound());
      }
    },
  ],
  ['POST', /^\/fixtures\/admin$/, (ctx) => adminOf(ctx)],
  ['POST', /^\/fixtures\/driver$/, (ctx) => registerAccount(ctx, { roles: ['DRIVER'] })],
  ['POST', /^\/fixtures\/owner$/, (ctx) => registerAccount(ctx, { roles: ['OWNER'] })],
  ['POST', /^\/fixtures\/marketplace$/, (ctx) => marketplace(ctx)],
  [
    'POST',
    /^\/fixtures\/back-office$/,
    async (ctx) => {
      const fixtures = await backOffice(ctx);
      admins.set(ctx, fixtures.admin);
      return fixtures;
    },
  ],
  ['POST', /^\/fixtures\/booking$/, (ctx, _, body) => bookingAt(ctx, body.stage as BookingStage)],
  [
    'POST',
    /^\/admin\/kyc\/approve$/,
    async (ctx, _, body) => {
      await decide(ctx, await adminOf(ctx), body.userId as string, 'approve', {
        comment: 'Pièces conformes',
      });
    },
  ],
  [
    'POST',
    /^\/admin\/payments\/(succeed|fail)$/,
    async (ctx, [result], body) => {
      const paymentId = await pendingPaymentOf(ctx, body.bookingId as string);
      await simulate(
        ctx,
        await adminOf(ctx),
        paymentId,
        result === 'succeed' ? 'success' : 'failure',
      ).expect(200);
    },
  ],
  [
    'POST',
    /^\/admin\/wallet\/top-up\/succeed$/,
    async (ctx, _, body) => {
      const [topUp]: { id: string }[] = await ctx.dataSource.query(
        `SELECT id FROM wallet_top_ups WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 1`,
        [body.userId],
      );
      if (!topUp) throw new NotFound();
      await settleTopUp(ctx, topUp.id);
    },
  ],
  [
    'GET',
    /^\/push-devices\/([^/]+)$/,
    (ctx, [userId]) =>
      ctx.dataSource.query(
        `SELECT platform, token FROM push_devices WHERE "userId" = $1 ORDER BY "createdAt"`,
        [userId],
      ),
  ],
  [
    'POST',
    /^\/android\/prepare$/,
    async () => {
      const adb = process.env.ADB ?? 'adb';
      // Demandées par une boîte système qu'un test Flutter ne peut toucher.
      for (const permission of ['POST_NOTIFICATIONS', 'RECORD_AUDIO']) {
        await run(adb, [
          'shell',
          'pm',
          'grant',
          ANDROID_PACKAGE,
          `android.permission.${permission}`,
        ]);
      }
      // Gboard de l'émulateur : sinon la saisie manuscrite au stylet remplace le clavier dans les
      // champs non masqués, même pour un tap au doigt (Google lui-même est touché).
      await run(adb, ['shell', 'settings', 'put', 'secure', 'stylus_handwriting_enabled', '0']);
    },
  ],
  [
    'POST',
    /^\/android\/tap$/,
    async (_, __, body) => {
      // Vrai tap tactile du système, comme un doigt : passe par l'IME et Scribe, contrairement
      // aux taps simulés dans Flutter.
      await run(process.env.ADB ?? 'adb', [
        'shell',
        'input',
        'touchscreen',
        'tap',
        String(Math.round(Number(body.x))),
        String(Math.round(Number(body.y))),
      ]);
    },
  ],
  [
    'POST',
    /^\/clock\/advance$/,
    (ctx, _, body) => {
      ctx.clock.advanceHours(Number(body.hours));
      return Promise.resolve();
    },
  ],
];

export function createControlServer(ctx: TestContext): Server {
  return createServer((request, response) => {
    void handle(ctx, request, response);
  });
}

async function handle(ctx: TestContext, request: IncomingMessage, response: ServerResponse) {
  const path = decodeURIComponent((request.url ?? '/').split('?')[0]);
  const route = routes.find(([method, pattern]) => method === request.method && pattern.test(path));
  if (!route) return reply(response, 404, { error: 'Route inconnue' });
  const [, pattern, handler] = route;
  try {
    const result = await handler(ctx, pattern.exec(path)!.slice(1), await readJson(request));
    if (result === undefined) return reply(response, 204);
    reply(response, request.method === 'POST' ? 201 : 200, result);
  } catch (error) {
    if (error instanceof NotFound) return reply(response, 404, { error: 'Introuvable' });
    reply(response, 500, { error: String(error) });
  }
}

async function readJson(request: IncomingMessage): Promise<Body> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? (JSON.parse(text) as Body) : {};
}

function reply(response: ServerResponse, status: number, body?: unknown) {
  response.writeHead(status, body === undefined ? {} : { 'content-type': 'application/json' });
  response.end(body === undefined ? undefined : JSON.stringify(body));
}
