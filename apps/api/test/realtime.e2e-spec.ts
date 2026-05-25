// apps/api/test/realtime.e2e-spec.ts
//
// End-to-end test: admin approves vehicle → host socket receives vehicle.statusChanged
//
// Boot pattern mirrors vehicles.e2e-spec.ts with the addition of:
//   - app.useWebSocketAdapter(new IoAdapter(app))
//   - await app.listen(0)  so OS picks a free port
//
// Admin auth mirrors AdminAuthGuard requirements:
//   x-admin-service-token: ADMIN_SERVICE_TOKEN env value
//   x-admin-id: any non-null UUID (required by requireAdminId)

import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { signInTestUser } from './helpers/sign-in';
import { db, users, vehicles } from '@carpool/db';
import { eq } from 'drizzle-orm';

// ─── helpers ────────────────────────────────────────────────────────────────

function pendingVehicleFor(hostUserId: string) {
  return {
    hostUserId,
    make: 'Toyota',
    model: 'Corolla',
    year: 2020,
    plateNumber: 'RT4-' + Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0'),
    mileageKm: 50_000,
    fuelType: 'essence',
    transmission: 'manual',
    seats: 5,
    acAvailable: true,
    equipment: [],
    kmIncludedPerDay: 200,
    extraKmPriceFcfa: 0,
    smokingForbidden: true,
    petsForbidden: false,
    dailyPriceFcfa: 20_000,
    withDriverAvailable: false,
    pickupAddress: 'Plateau, Dakar',
    deliveryRadiusKm: 0,
    // status defaults to 'pending' in DB
  } as const;
}

// ─── suite ──────────────────────────────────────────────────────────────────

describe('Realtime e2e — vehicle.statusChanged', () => {
  let app: INestApplication;
  let port: number;

  // seeded entities — cleaned up in afterAll
  let hostToken: string;
  let hostId: string;
  let vehicleId: string;

  // admin credentials read from env (same secret that AdminAuthGuard uses)
  let adminServiceToken: string;
  const FAKE_ADMIN_ID = '00000000-0000-0000-0000-000000000001';

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    // Required: WebSocket adapter must be registered explicitly in the test bootstrap
    // (main.ts does it in prod, but the test bootstrap is independent)
    app.useWebSocketAdapter(new IoAdapter(app));

    // listen(0) → OS picks a free port; avoids collisions across parallel test runs
    await app.listen(0);
    port = (app.getHttpServer().address() as any).port;

    // Seed a host user + a pending vehicle directly via DB (bypass REST + KYC gates)
    ({ accessToken: hostToken, userId: hostId } = await signInTestUser(app));
    const [v] = await db
      .insert(vehicles)
      .values(pendingVehicleFor(hostId))
      .returning();
    vehicleId = v.id;

    adminServiceToken = process.env.ADMIN_SERVICE_TOKEN ?? '';
  });

  afterAll(async () => {
    // Clean up seeded rows — vehicles cascade-deletes on user delete,
    // but we delete the vehicle explicitly first just in case.
    await db.delete(vehicles).where(eq(vehicles.id, vehicleId)).catch(() => {/* already gone */});
    await db.delete(users).where(eq(users.id, hostId)).catch(() => {/* already gone */});
    await app.close();
  });

  it(
    'host receives vehicle.statusChanged{status:"approved"} within 3 s when admin approves',
    async () => {
      // ── 1. Connect the host socket ─────────────────────────────────────
      const client: ClientSocket = ioClient(`http://localhost:${port}/ws`, {
        auth: { token: hostToken },
        transports: ['websocket'],
        // Disable automatic reconnection to avoid stale-connection noise in tests
        reconnection: false,
      });

      // Promise that resolves with the event payload or rejects on timeout/connect_error
      const received = new Promise<Record<string, unknown>>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('timeout: vehicle.statusChanged not received within 3 s')),
          3_000,
        );
        client.on('vehicle.statusChanged', (payload: Record<string, unknown>) => {
          clearTimeout(timer);
          resolve(payload);
        });
        // connect_error fires when the gateway rejects the handshake (bad JWT, etc.)
        client.on('connect_error', (err) => {
          clearTimeout(timer);
          reject(new Error(`connect_error: ${err.message}`));
        });
      });

      // Wait for the socket to fully join its room before triggering the admin action
      await new Promise<void>((res, rej) => {
        const t = setTimeout(() => rej(new Error('connect timeout')), 3_000);
        client.on('connect', () => { clearTimeout(t); res(); });
        // If already connected (race), resolve immediately
        if (client.connected) { clearTimeout(t); res(); }
      });

      // ── 2. Admin approves the vehicle via REST ─────────────────────────
      const approveRes = await request(app.getHttpServer())
        .patch(`/admin/vehicles/${vehicleId}/approve`)
        .set('x-admin-service-token', adminServiceToken)
        .set('x-admin-id', FAKE_ADMIN_ID);

      // Confirm the HTTP round-trip succeeded before asserting the socket event
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.status).toBe('approved');

      // ── 3. Assert the socket event arrived ────────────────────────────
      const payload = await received;
      expect(payload.status).toBe('approved');
      // Optional fields present in the emitted payload
      expect(payload.summary).toBeDefined();

      client.disconnect();
    },
    10_000, // jest test-level timeout (generous; the 3 s promise rejects long before this)
  );
});
