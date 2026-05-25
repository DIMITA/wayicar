# Realtime Vehicle Status — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When an admin approves or rejects a vehicle listing, the host's mobile app receives the new status in real time (snackbar + auto-refresh of "Mes annonces") without polling, via a Socket.IO WebSocket.

**Architecture:**
NestJS `NotificationsGateway` (Socket.IO, namespace `/ws`) authenticates each connection via JWT handshake and joins the socket to a `user:<userId>` room. `NotificationsService.dispatch` is extended: on `vehicle_approved` / `vehicle_rejected`, it emits `vehicle.statusChanged` into that room — in addition to the existing FCM/WhatsApp/SMS fallback chain. The Flutter mobile app holds a singleton `RealtimeClient` (using `socket_io_client`) that connects when an auth token becomes available, joins on `connect`, listens for `vehicle.statusChanged`, invalidates `currentUserVehiclesProvider`, and shows a snackbar. The 30-second poller on `ListingPendingScreen` is removed since the socket replaces it.

**Tech Stack:**
- Backend: `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io` (v4)
- Mobile: `socket_io_client` (Dart, Socket.IO v4 client)
- Auth: reuse existing JWT (same secret as REST guard)
- Tests: NestJS unit + e2e ws client; Flutter widget tests with a fake socket stream

---

## Decisions locked in

- **Namespace**: `/ws` (single namespace for now; per-feature events keyed by name)
- **Auth**: JWT in `auth.token` handshake field; reject connection if invalid
- **Rooms**: one room per user, name `user:<userId>` — emits target a single user
- **Event name**: `vehicle.statusChanged` with payload `{ vehicleId, status, rejectReason?, summary }`
- **Heartbeat**: Socket.IO default (25s ping, 60s timeout)
- **Reconnection**: client auto-reconnect with exponential backoff (Socket.IO defaults)
- **Mobile lifecycle**: connect after `AuthAuthenticated` + token loaded; disconnect on logout
- **Fallback**: socket is **additive** — FCM/WhatsApp/SMS chain stays untouched so push still works when app is closed

---

## File Structure

**Backend (apps/api):**
- Create: `src/notifications/notifications.gateway.ts` — `@WebSocketGateway` with JWT handshake, room helper, emit helper
- Create: `src/notifications/notifications.gateway.spec.ts` — unit test (auth + emit)
- Modify: `src/notifications/notifications.module.ts` — provide + export gateway
- Modify: `src/notifications/notifications.service.ts` — inject gateway, emit on vehicle events
- Modify: `src/notifications/notifications.service.spec.ts` — assert gateway emit on vehicle_approved/rejected
- Modify: `src/main.ts` — register `IoAdapter` if not already
- Modify: `package.json` — add deps
- Create: `test/realtime.e2e-spec.ts` — full integration: connect ws → admin approve → assert event received

**Mobile (apps/mobile):**
- Modify: `pubspec.yaml` — add `socket_io_client: ^2.0.3+1`
- Create: `lib/features/realtime/realtime_client.dart` — singleton class, lifecycle, event stream
- Create: `lib/features/realtime/realtime_provider.dart` — Riverpod providers (client + event stream)
- Create: `test/features/realtime/realtime_client_test.dart` — TDD with fake IO
- Modify: `lib/features/auth/application/auth_controller.dart` — connect on authenticated, disconnect on logout
- Modify: `lib/features/home/presentation/tabs/my_listings_screen.dart` — listen to event stream, invalidate + snackbar
- Modify: `lib/features/listing/presentation/listing_pending_screen.dart` — replace 30s timer with socket listener (keep snackbar + auto-nav)
- Modify: `test/features/home/presentation/tabs/my_listings_screen_test.dart` — exercise event handling

**Out of scope (noted as TODOs, not part of this plan):**
- Twilio config fix (SK→AC)
- FCM token re-registration after Firebase init error on sim
- WebSocket for messaging (Sprint 3 feature, separate gateway namespace)

---

### Task 1: Backend deps + IO adapter bootstrap

**Files:**
- Modify: `apps/api/package.json`
- Modify: `apps/api/src/main.ts`

- [ ] **Step 1: Add deps**

```bash
cd apps/api && pnpm add @nestjs/websockets @nestjs/platform-socket.io socket.io
```

Expected: pnpm-lock updated, no compile error.

- [ ] **Step 2: Ensure `IoAdapter` is enabled in main.ts**

Inspect `apps/api/src/main.ts`. If `app.useWebSocketAdapter(new IoAdapter(app))` is absent, add it (NestJS auto-wires by default, but be explicit for CORS). Allow same origins already enabled for REST.

- [ ] **Step 3: Verify nothing breaks**

```bash
pnpm typecheck && pnpm test
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/api/package.json apps/api/src/main.ts ../../pnpm-lock.yaml
git commit -m "feat(api): add socket.io + websockets deps for realtime gateway"
```

---

### Task 2: NotificationsGateway with JWT handshake (TDD)

**Files:**
- Create: `apps/api/src/notifications/notifications.gateway.ts`
- Create: `apps/api/src/notifications/notifications.gateway.spec.ts`

- [ ] **Step 1: Write failing test**

```ts
// apps/api/src/notifications/notifications.gateway.spec.ts
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { NotificationsGateway } from './notifications.gateway';

describe('NotificationsGateway', () => {
  let gw: NotificationsGateway;
  let jwt: JwtService;
  beforeEach(async () => {
    const mod = await Test.createTestingModule({
      providers: [
        NotificationsGateway,
        { provide: JwtService, useValue: { verify: jest.fn() } },
      ],
    }).compile();
    gw = mod.get(NotificationsGateway);
    jwt = mod.get(JwtService);
  });

  it('rejects connection without auth token', async () => {
    const socket: any = { handshake: { auth: {} }, disconnect: jest.fn(), data: {} };
    await gw.handleConnection(socket);
    expect(socket.disconnect).toHaveBeenCalled();
  });

  it('joins user room when token valid', async () => {
    (jwt.verify as jest.Mock).mockReturnValue({ sub: 'user-1' });
    const join = jest.fn();
    const socket: any = {
      handshake: { auth: { token: 't' } },
      join, disconnect: jest.fn(), data: {},
    };
    await gw.handleConnection(socket);
    expect(join).toHaveBeenCalledWith('user:user-1');
    expect(socket.data.userId).toBe('user-1');
  });

  it('emitToUser writes to user room', () => {
    const server: any = { to: jest.fn().mockReturnThis(), emit: jest.fn() };
    (gw as any).server = server;
    gw.emitToUser('user-1', 'vehicle.statusChanged', { foo: 1 });
    expect(server.to).toHaveBeenCalledWith('user:user-1');
    expect(server.emit).toHaveBeenCalledWith('vehicle.statusChanged', { foo: 1 });
  });
});
```

- [ ] **Step 2: Run, expect failure**

Run: `cd apps/api && pnpm test notifications.gateway.spec`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```ts
// apps/api/src/notifications/notifications.gateway.ts
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';

@WebSocketGateway({ namespace: '/ws', cors: { origin: '*' } })
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly log = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwt: JwtService) {}

  async handleConnection(@ConnectedSocket() socket: Socket) {
    const token = socket.handshake.auth?.token;
    if (!token || typeof token !== 'string') {
      socket.disconnect(true);
      return;
    }
    try {
      const payload = this.jwt.verify(token);
      const userId: string | undefined = payload?.sub;
      if (!userId) {
        socket.disconnect(true);
        return;
      }
      socket.data.userId = userId;
      await socket.join(`user:${userId}`);
      this.log.debug(`ws connect user=${userId} sid=${socket.id}`);
    } catch (e: any) {
      this.log.warn(`ws auth fail: ${e.message}`);
      socket.disconnect(true);
    }
  }

  handleDisconnect(@ConnectedSocket() socket: Socket) {
    this.log.debug(`ws disconnect sid=${socket.id} user=${socket.data?.userId ?? 'anon'}`);
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server.to(`user:${userId}`).emit(event, payload);
  }
}
```

- [ ] **Step 4: Run, expect pass**

Run: `cd apps/api && pnpm test notifications.gateway.spec`
Expected: PASS (3/3).

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/notifications/notifications.gateway.ts apps/api/src/notifications/notifications.gateway.spec.ts
git commit -m "feat(api): NotificationsGateway with JWT handshake + per-user rooms"
```

---

### Task 3: Wire gateway into NotificationsModule + Service

**Files:**
- Modify: `apps/api/src/notifications/notifications.module.ts`
- Modify: `apps/api/src/notifications/notifications.service.ts`
- Modify: `apps/api/src/notifications/notifications.service.spec.ts`

- [ ] **Step 1: Inspect current module**

```bash
cat apps/api/src/notifications/notifications.module.ts
```

Identify how `JwtModule` is imported (must be available for gateway). If not present, import `JwtModule.registerAsync({ ... useFactory: ConfigService → secret })` mirroring how it's set up in `auth.module.ts`.

- [ ] **Step 2: Register gateway as provider + export**

```ts
// notifications.module.ts (final form, exact)
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NotificationsService } from './notifications.service';
import { NotificationsGateway } from './notifications.gateway';
import { FcmService } from './fcm.service';
import { WhatsappService } from './whatsapp.service';
import { SmsService } from './sms.service';

@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  providers: [NotificationsService, NotificationsGateway, FcmService, WhatsappService, SmsService],
  exports: [NotificationsService, NotificationsGateway],
})
export class NotificationsModule {}
```

If the existing module already provides FcmService/WhatsappService/SmsService via factories, preserve those factories.

- [ ] **Step 3: Failing test for service emit**

Add to `notifications.service.spec.ts`:

```ts
it('emits vehicle.statusChanged via gateway on vehicle_approved', async () => {
  const emitSpy = jest.spyOn(gateway, 'emitToUser');
  await service.dispatch({
    type: 'vehicle_approved',
    userId: 'host-1',
    vehicleSummary: '2018 Toyota RAV4',
    locale: 'fr',
  });
  expect(emitSpy).toHaveBeenCalledWith('host-1', 'vehicle.statusChanged', expect.objectContaining({
    status: 'approved',
    summary: '2018 Toyota RAV4',
  }));
});

it('emits vehicle.statusChanged via gateway on vehicle_rejected (with reason)', async () => {
  const emitSpy = jest.spyOn(gateway, 'emitToUser');
  await service.dispatch({
    type: 'vehicle_rejected',
    userId: 'host-1',
    vehicleSummary: '2018 Toyota RAV4',
    reason: 'Photos floues',
    locale: 'fr',
  });
  expect(emitSpy).toHaveBeenCalledWith('host-1', 'vehicle.statusChanged', expect.objectContaining({
    status: 'rejected',
    rejectReason: 'Photos floues',
  }));
});
```

Update the `Test.createTestingModule` for the spec to provide a `NotificationsGateway` mock with `emitToUser: jest.fn()` and grab it as `gateway`.

- [ ] **Step 4: Run, expect failure**

Run: `cd apps/api && pnpm test notifications.service.spec`
Expected: FAIL — emitToUser not called.

- [ ] **Step 5: Update service**

Inject `NotificationsGateway` in constructor:

```ts
constructor(
  private readonly fcm: FcmService,
  private readonly whatsapp: WhatsappService,
  private readonly sms: SmsService,
  private readonly config: ConfigService,
  private readonly gateway: NotificationsGateway,
) {}
```

In the `vehicle_approved` case (right before the existing `dispatchUserPush` call):

```ts
case 'vehicle_approved': {
  this.gateway.emitToUser(event.userId, 'vehicle.statusChanged', {
    status: 'approved',
    summary: event.vehicleSummary,
  });
  const payload = templates.vehicleApproved(event.locale, event.vehicleSummary);
  await this.dispatchUserPush(event.userId, 'vehicle_approved', payload);
  break;
}
```

Same for `vehicle_rejected` with `status: 'rejected', summary, rejectReason: event.reason`.

- [ ] **Step 6: Run, expect pass**

Run: `cd apps/api && pnpm test notifications.service.spec`
Expected: PASS for both new tests, all previously-green tests still pass.

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/notifications/notifications.module.ts apps/api/src/notifications/notifications.service.ts apps/api/src/notifications/notifications.service.spec.ts
git commit -m "feat(api): emit vehicle.statusChanged on approve/reject via gateway"
```

---

### Task 4: E2E test — admin approve triggers ws event

**Files:**
- Create: `apps/api/test/realtime.e2e-spec.ts`

- [ ] **Step 1: Write the e2e test**

```ts
// apps/api/test/realtime.e2e-spec.ts
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { AppModule } from '../src/app.module';
import { JwtService } from '@nestjs/jwt';
import * as request from 'supertest';
import { db, vehicles, users, vehiclePhotos } from '@carpool/db';

describe('Realtime e2e', () => {
  let app: INestApplication;
  let port: number;
  let hostJwt: string;
  let adminToken: string;
  let hostId: string;
  let vehicleId: string;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useWebSocketAdapter(new IoAdapter(app));
    await app.listen(0);
    port = (app.getHttpServer().address() as any).port;

    // Seed a host user + pending vehicle, mint a JWT
    const jwt = app.get(JwtService);
    // ... seed via db.insert; assign hostId, vehicleId, hostJwt
    // ... read ADMIN_SERVICE_TOKEN from env for adminToken
  });

  afterAll(async () => {
    await app.close();
  });

  it('host receives vehicle.statusChanged when admin approves', async () => {
    const client: ClientSocket = ioClient(`http://localhost:${port}/ws`, {
      auth: { token: hostJwt },
      transports: ['websocket'],
    });

    const received = new Promise<any>((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('timeout')), 3000);
      client.on('vehicle.statusChanged', (p) => { clearTimeout(t); resolve(p); });
      client.on('connect_error', reject);
    });

    await new Promise<void>((res) => client.on('connect', () => res()));

    await request(app.getHttpServer())
      .patch(`/admin/vehicles/${vehicleId}/approve`)
      .set('x-admin-service-token', adminToken)
      .set('x-admin-user-id', '00000000-0000-0000-0000-000000000000')
      .expect(200);

    const payload = await received;
    expect(payload.status).toBe('approved');
    client.disconnect();
  }, 10000);
});
```

Use the same DB seed pattern as existing e2e tests in `apps/api/test/`. Mirror their `beforeAll` setup for host/admin/vehicle. Add `socket.io-client` as a devDep.

- [ ] **Step 2: Add socket.io-client devDep**

```bash
cd apps/api && pnpm add -D socket.io-client
```

- [ ] **Step 3: Run e2e**

```bash
cd apps/api && pnpm test:e2e realtime
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/api/test/realtime.e2e-spec.ts apps/api/package.json ../../pnpm-lock.yaml
git commit -m "test(api): e2e realtime vehicle.statusChanged delivery"
```

---

### Task 5: Mobile — add socket_io_client dep

**Files:**
- Modify: `apps/mobile/pubspec.yaml`

- [ ] **Step 1: Add dep**

In `pubspec.yaml` under `dependencies:`:

```yaml
  socket_io_client: ^2.0.3+1
```

- [ ] **Step 2: Pub get**

Run: `cd apps/mobile && flutter pub get`
Expected: resolves cleanly.

- [ ] **Step 3: Verify analyze still clean (excluding pre-existing 7 trailing-comma issues in profile tests)**

Run: `flutter analyze`
Expected: no new issues introduced.

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/pubspec.yaml apps/mobile/pubspec.lock
git commit -m "feat(mobile): add socket_io_client dep"
```

---

### Task 6: Mobile RealtimeClient (TDD)

**Files:**
- Create: `apps/mobile/lib/features/realtime/realtime_client.dart`
- Create: `apps/mobile/test/features/realtime/realtime_client_test.dart`

- [ ] **Step 1: Failing test**

```dart
// apps/mobile/test/features/realtime/realtime_client_test.dart
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/realtime/realtime_client.dart';

void main() {
  group('RealtimeClient', () {
    test('starts disconnected and stream is empty', () async {
      final client = RealtimeClient(baseUrl: 'http://localhost:0');
      expect(client.isConnected, isFalse);
    });

    test('disconnect() is safe to call before connect()', () {
      final client = RealtimeClient(baseUrl: 'http://localhost:0');
      expect(() => client.disconnect(), returnsNormally);
    });

    test('events stream emits when injectForTest is called', () async {
      final client = RealtimeClient(baseUrl: 'http://localhost:0');
      final received = <RealtimeEvent>[];
      final sub = client.events.listen(received.add);
      client.injectForTest(RealtimeEvent.vehicleStatusChanged(
        vehicleId: 'v1', status: 'approved', summary: '2018 RAV4',
      ));
      await Future<void>.delayed(Duration.zero);
      expect(received, hasLength(1));
      expect(received.first.status, 'approved');
      await sub.cancel();
    });
  });
}
```

- [ ] **Step 2: Run, expect failure**

Run: `cd apps/mobile && flutter test test/features/realtime/realtime_client_test.dart`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement**

```dart
// apps/mobile/lib/features/realtime/realtime_client.dart
import 'dart:async';
import 'package:socket_io_client/socket_io_client.dart' as io;

class RealtimeEvent {
  final String type;
  final String? vehicleId;
  final String? status;
  final String? summary;
  final String? rejectReason;

  RealtimeEvent._({required this.type, this.vehicleId, this.status, this.summary, this.rejectReason});

  factory RealtimeEvent.vehicleStatusChanged({
    String? vehicleId,
    required String status,
    String? summary,
    String? rejectReason,
  }) =>
      RealtimeEvent._(
        type: 'vehicle.statusChanged',
        vehicleId: vehicleId,
        status: status,
        summary: summary,
        rejectReason: rejectReason,
      );
}

class RealtimeClient {
  final String baseUrl;
  io.Socket? _socket;
  final _controller = StreamController<RealtimeEvent>.broadcast();

  RealtimeClient({required this.baseUrl});

  Stream<RealtimeEvent> get events => _controller.stream;

  bool get isConnected => _socket?.connected ?? false;

  void connect(String jwt) {
    if (_socket?.connected ?? false) return;
    final s = io.io('$baseUrl/ws', io.OptionBuilder()
      .setTransports(['websocket'])
      .disableAutoConnect()
      .setAuth({'token': jwt})
      .build());
    s.on('vehicle.statusChanged', (data) {
      if (data is Map) {
        _controller.add(RealtimeEvent.vehicleStatusChanged(
          vehicleId: data['vehicleId'] as String?,
          status: (data['status'] as String?) ?? 'unknown',
          summary: data['summary'] as String?,
          rejectReason: data['rejectReason'] as String?,
        ));
      }
    });
    s.connect();
    _socket = s;
  }

  void disconnect() {
    _socket?.dispose();
    _socket = null;
  }

  void injectForTest(RealtimeEvent event) => _controller.add(event);

  void dispose() {
    disconnect();
    _controller.close();
  }
}
```

- [ ] **Step 4: Run, expect pass**

Run: `cd apps/mobile && flutter test test/features/realtime/realtime_client_test.dart`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/lib/features/realtime/realtime_client.dart apps/mobile/test/features/realtime/realtime_client_test.dart
git commit -m "feat(mobile): RealtimeClient socket.io wrapper + event stream"
```

---

### Task 7: Realtime provider + connect on auth change

**Files:**
- Create: `apps/mobile/lib/features/realtime/realtime_provider.dart`
- Modify: `apps/mobile/lib/features/auth/application/auth_controller.dart`

- [ ] **Step 1: Create providers**

```dart
// apps/mobile/lib/features/realtime/realtime_provider.dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/config/api_config.dart';
import 'realtime_client.dart';

final realtimeClientProvider = Provider<RealtimeClient>((ref) {
  final client = RealtimeClient(baseUrl: apiBaseUrl);
  ref.onDispose(client.dispose);
  return client;
});

final realtimeEventsProvider = StreamProvider<RealtimeEvent>((ref) {
  return ref.watch(realtimeClientProvider).events;
});
```

(Use the existing `apiBaseUrl` constant — read it from wherever Dio currently picks it up. If it lives in a different file, adapt the import.)

- [ ] **Step 2: Hook lifecycle into AuthController**

Inspect `auth_controller.dart`. In the method that transitions to `AuthAuthenticated` (after `setAuthenticated` or token storage), add:

```dart
ref.read(realtimeClientProvider).connect(jwt);
```

And in the logout/clear path, add:

```dart
ref.read(realtimeClientProvider).disconnect();
```

If the controller doesn't have access to `ref`, add a `Ref ref` param to its constructor (Riverpod 2 supports `Notifier`-style refs).

- [ ] **Step 3: Quick smoke run**

Run: `flutter analyze`
Expected: no new errors.

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/lib/features/realtime/realtime_provider.dart apps/mobile/lib/features/auth/application/auth_controller.dart
git commit -m "feat(mobile): connect realtime socket on auth, disconnect on logout"
```

---

### Task 8: Wire MyListingsScreen to react to events

**Files:**
- Modify: `apps/mobile/lib/features/home/presentation/tabs/my_listings_screen.dart`
- Modify: `apps/mobile/test/features/home/presentation/tabs/my_listings_screen_test.dart`

- [ ] **Step 1: Failing widget test**

Add to the existing test file:

```dart
testWidgets('shows snackbar and refreshes when vehicle.statusChanged received', (tester) async {
  final repo = _MockRepo();
  final controller = StreamController<RealtimeEvent>.broadcast();
  when(() => repo.getMyVehicles()).thenAnswer((_) async => [
    _vehicle(id: 'v1', status: 'pending'),
  ]);

  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        listingRepositoryProvider.overrideWithValue(repo),
        realtimeEventsProvider.overrideWith((_) => controller.stream),
      ],
      child: const MaterialApp(home: MyListingsScreen()),
    ),
  );
  await tester.pumpAndSettle();

  controller.add(RealtimeEvent.vehicleStatusChanged(
    vehicleId: 'v1', status: 'approved', summary: '2018 RAV4',
  ));
  await tester.pump(const Duration(milliseconds: 100));

  expect(find.textContaining('approuvée'), findsOneWidget);
  verify(() => repo.getMyVehicles()).called(greaterThan(1));

  await controller.close();
});
```

- [ ] **Step 2: Run, expect failure**

Run: `flutter test test/features/home/presentation/tabs/my_listings_screen_test.dart`
Expected: FAIL.

- [ ] **Step 3: Add listener to screen**

In `my_listings_screen.dart` `build()` (it's a ConsumerWidget — convert to ConsumerStatefulWidget if needed), add inside build:

```dart
ref.listen<AsyncValue<RealtimeEvent>>(realtimeEventsProvider, (prev, next) {
  next.whenData((evt) {
    if (evt.type != 'vehicle.statusChanged') return;
    ref.invalidate(currentUserVehiclesProvider);
    final approved = evt.status == 'approved';
    final messenger = ScaffoldMessenger.maybeOf(context);
    messenger?.showSnackBar(SnackBar(
      content: Text(approved
          ? 'Ton annonce ${evt.summary ?? ''} a été approuvée 🎉'
          : 'Ton annonce ${evt.summary ?? ''} a été refusée${evt.rejectReason != null ? ' — ${evt.rejectReason}' : ''}'),
      backgroundColor: approved ? Colors.green.shade700 : Colors.red.shade700,
    ));
  });
});
```

- [ ] **Step 4: Run, expect pass**

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/lib/features/home/presentation/tabs/my_listings_screen.dart apps/mobile/test/features/home/presentation/tabs/my_listings_screen_test.dart
git commit -m "feat(mobile): MyListings reacts to vehicle.statusChanged via socket"
```

---

### Task 9: Replace 30s timer on ListingPendingScreen with socket listener

**Files:**
- Modify: `apps/mobile/lib/features/listing/presentation/listing_pending_screen.dart`

- [ ] **Step 1: Remove timer**

Delete the `Timer.periodic` setup in `initState`/`dispose`. Keep the `ref.listen` block on `currentUserVehiclesProvider` for the snackbar+nav side-effect.

- [ ] **Step 2: Add socket listener**

In `build()` add:

```dart
ref.listen<AsyncValue<RealtimeEvent>>(realtimeEventsProvider, (prev, next) {
  next.whenData((evt) {
    if (evt.type == 'vehicle.statusChanged') {
      ref.invalidate(currentUserVehiclesProvider);
    }
  });
});
```

The existing `ref.listen` on `currentUserVehiclesProvider` will then fire its snackbar+nav side-effect when the refetched list arrives.

- [ ] **Step 3: Run all mobile tests**

```bash
cd apps/mobile && flutter test
```

Expected: PASS (including the pre-existing ListingPendingScreen tests; if a test mocks the timer behavior, adapt it).

- [ ] **Step 4: Commit**

```bash
git add apps/mobile/lib/features/listing/presentation/listing_pending_screen.dart
git commit -m "refactor(mobile): replace 30s pending poller with socket listener"
```

---

### Task 10: Manual smoke + final sweep

**Files:** none

- [ ] **Step 1: Restart API + mobile**

```bash
# stop existing processes via TaskStop on background tasks
# then restart api: cd apps/api && pnpm dev
# and mobile: cd apps/mobile && flutter run -d <sim-id> --dart-define=API_BASE_URL=http://localhost:4000 --dart-define=SKIP_KYC=true
```

- [ ] **Step 2: Smoke test**

1. On the mobile sim, create a vehicle listing (or use an existing pending one).
2. On admin (localhost:3001), approve it.
3. Within ~1 second the mobile shows snackbar "Ton annonce a été approuvée" and the badge flips to "Publiée".

- [ ] **Step 3: Run full suites**

```bash
# api
cd apps/api && pnpm typecheck && pnpm test && pnpm test:e2e
# admin
cd apps/admin && pnpm typecheck && pnpm test
# mobile
cd apps/mobile && flutter analyze && flutter test
```

Expected: all green (pre-existing 7 trailing-comma warnings in mobile profile tests acceptable, not introduced by this plan).

- [ ] **Step 4: Final commit if any sweep fixes**

```bash
git status
# commit only if there's something to clean up
```

---

## Self-Review

- Spec coverage: all sections of the agreed design (namespace `/ws`, JWT handshake, rooms, additive emit, mobile lifecycle, listing-pending poller replacement, e2e test) → covered by tasks 1–10.
- Placeholder scan: every step has either real code, an exact command, or a clear inspection-then-mirror instruction (e.g. JwtModule registration mirrors auth.module.ts). No TODO/TBD.
- Type consistency: `emitToUser(userId, event, payload)` signature is used the same way in tests, gateway, and service. `RealtimeEvent.vehicleStatusChanged` ctor params (vehicleId/status/summary/rejectReason) are used identically across client, providers, and consumer screens.
