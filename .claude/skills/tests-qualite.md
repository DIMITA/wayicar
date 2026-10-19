---
name: tests-qualite
domain: dev
level: avance
project: WayiCar
description: Stratégie de tests complète pour WayiCar — tests unitaires Flutter et NestJS, tests d'intégration E2E, tests de concurrence sur les réservations, et tests de charge k6 sur les endpoints critiques.
---

# Tests & Qualité — WayiCar

## Pyramide de tests WayiCar

```
        ┌──────────────┐
        │   E2E / k6   │  ← Peu nombreux, lents, critiques
        │  (charge,    │     (réservation concurrente, paiement)
        │   smoke)     │
        └──────┬───────┘
        ┌──────┴───────────┐
        │  Intégration     │  ← API routes + base de données réelle
        │  (Supertest,     │     (endpoints auth, booking, webhook KKiaPay)
        │  integration_test│
        │   Flutter)       │
        └──────┬───────────┘
        ┌──────┴───────────────────┐
        │      Unitaires           │  ← Nombreux, rapides, isolés
        │  (Jest, flutter_test)    │     (services, providers, utils)
        └──────────────────────────┘
```

**Couverture cible :**
- Unitaires : > 80% sur les services NestJS et les providers Riverpod
- Intégration : 100% des endpoints critiques (auth, booking, payment webhook)
- E2E : flux complet inscription → réservation → paiement → check-out

---

## Tests NestJS

### Configuration Jest

```typescript
// jest.config.ts
export default {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.(t|j)s$': 'ts-jest' },
  collectCoverageFrom: [
    '**/*.(t|j)s',
    '!**/*.module.ts',
    '!**/main.ts',
    '!**/*.dto.ts',
    '!**/*.entity.ts',
  ],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
};
```

### Tests unitaires — Service Booking

```typescript
// src/modules/bookings/bookings.service.spec.ts

describe('BookingsService', () => {
  let service: BookingsService;
  let mockBookingRepo: jest.Mocked<Repository<Booking>>;
  let mockKkiapayService: jest.Mocked<KkiapayService>;
  let mockDataSource: jest.Mocked<DataSource>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: getRepositoryToken(Booking),
          useValue: createMock<Repository<Booking>>(),
        },
        {
          provide: KkiapayService,
          useValue: createMock<KkiapayService>(),
        },
        {
          provide: DataSource,
          useValue: createMock<DataSource>(),
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
    mockBookingRepo = module.get(getRepositoryToken(Booking));
    mockKkiapayService = module.get(KkiapayService);
    mockDataSource = module.get(DataSource);
  });

  describe('createBooking', () => {
    it('should create a booking when vehicle is available', async () => {
      // Arrange
      const dto: CreateBookingDto = {
        vehicleId: 'vehicle-123',
        startDate: new Date('2026-07-01'),
        endDate: new Date('2026-07-03'),
        totalAmount: 90000,
        depositAmount: 150000,
      };

      mockDataSource.transaction.mockImplementation(async (fn) => fn({
        findOne: jest.fn().mockResolvedValue(null), // Pas de conflit
        create: jest.fn().mockReturnValue({ id: 'booking-456', ...dto }),
        save: jest.fn().mockResolvedValue({ id: 'booking-456', status: BookingStatus.PENDING_PAYMENT }),
      } as any));

      // Act
      const result = await service.createBooking(dto, 'guest-789');

      // Assert
      expect(result.status).toBe(BookingStatus.PENDING_PAYMENT);
      expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
    });

    it('should throw ConflictException when vehicle is not available', async () => {
      const dto: CreateBookingDto = {
        vehicleId: 'vehicle-123',
        startDate: new Date('2026-07-01'),
        endDate: new Date('2026-07-03'),
        totalAmount: 90000,
        depositAmount: 150000,
      };

      mockDataSource.transaction.mockImplementation(async (fn) => fn({
        // Retourne un conflit existant
        createQueryBuilder: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          setLock: jest.fn().mockReturnThis(),
          getCount: jest.fn().mockResolvedValue(1), // Conflit !
        }),
      } as any));

      // Assert
      await expect(service.createBooking(dto, 'guest-789'))
        .rejects.toThrow(ConflictException);
    });
  });

  describe('confirmBooking', () => {
    it('should schedule auto-cancel job after 4h', async () => {
      const mockQueue = { add: jest.fn() };
      (service as any).bullQueue = mockQueue;

      await service.confirmBooking('booking-456');

      expect(mockQueue.add).toHaveBeenCalledWith(
        'host-response-timeout',
        { bookingId: 'booking-456' },
        expect.objectContaining({
          delay: 4 * 60 * 60 * 1000,
          jobId: 'timeout:booking-456',
        }),
      );
    });
  });
});
```

### Tests d'intégration — Endpoint paiement webhook

```typescript
// src/modules/payments/payments.controller.e2e-spec.ts

describe('POST /payments/webhook (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();

    dataSource = module.get(DataSource);
  });

  afterAll(async () => {
    await dataSource.dropDatabase();
    await app.close();
  });

  it('should process valid payment webhook and confirm booking', async () => {
    // Setup : créer une réservation en attente
    const booking = await createTestBooking(dataSource, { status: BookingStatus.PENDING_PAYMENT });
    const payment = await createTestPayment(dataSource, {
      bookingId: booking.id,
      transactionId: 'txn_test_123',
      status: PaymentDbStatus.PENDING,
    });

    // Mock KKiaPay verify
    jest.spyOn(KkiapayService.prototype, 'verify').mockResolvedValue({
      status: 'SUCCESS',
      amount: payment.amount,
    });

    // Act
    const response = await request(app.getHttpServer())
      .post('/payments/webhook')
      .send({ transactionId: 'txn_test_123' })
      .expect(200);

    expect(response.body.received).toBe(true);

    // Vérifier en base
    const updatedBooking = await dataSource.getRepository(Booking).findOneBy({ id: booking.id });
    expect(updatedBooking.status).toBe(BookingStatus.CONFIRMED);
  });

  it('should be idempotent (ignore duplicate webhook)', async () => {
    const payment = await createTestPayment(dataSource, {
      transactionId: 'txn_duplicate_456',
      status: PaymentDbStatus.SUCCESS,
    });

    const verifySpy = jest.spyOn(KkiapayService.prototype, 'verify');

    await request(app.getHttpServer())
      .post('/payments/webhook')
      .send({ transactionId: 'txn_duplicate_456' })
      .expect(200);

    // verify() ne doit PAS être appelé (déjà traité)
    expect(verifySpy).not.toHaveBeenCalled();
  });
});
```

### Test de concurrence — Double réservation

```typescript
// src/modules/bookings/bookings-concurrency.spec.ts

describe('Booking concurrency — no double booking', () => {
  it('should only allow one booking for the same slot under concurrent requests', async () => {
    const vehicleId = 'vehicle-concurrent-test';
    const startDate = new Date('2026-08-01');
    const endDate = new Date('2026-08-03');

    // Lancer 10 réservations simultanées pour le même créneau
    const requests = Array(10).fill(null).map((_, i) =>
      service.createBooking({
        vehicleId,
        startDate,
        endDate,
        totalAmount: 90000,
        depositAmount: 150000,
      }, `guest-${i}`)
    );

    const results = await Promise.allSettled(requests);

    const successes = results.filter((r) => r.status === 'fulfilled');
    const conflicts = results.filter((r) =>
      r.status === 'rejected' &&
      (r.reason as Error).message.includes('disponible')
    );

    // Une seule doit réussir
    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(9);
  });
});
```

---

## Tests Flutter

### Tests unitaires — PaymentNotifier

```dart
// test/features/payment/payment_notifier_test.dart

void main() {
  group('PaymentNotifier', () {
    late ProviderContainer container;
    late MockPaymentService mockService;

    setUp(() {
      mockService = MockPaymentService();
      container = ProviderContainer(
        overrides: [paymentServiceProvider.overrideWithValue(mockService)],
      );
    });

    tearDown(() => container.dispose());

    test('PAYMENT_SUCCESS → status = success, transactionId populated', () {
      final notifier = container.read(paymentProvider.notifier);

      notifier.handleKkiapayCallback({
        'status': 'Success',
        'transactionId': 'txn_flutter_test',
      }, MockBuildContext());

      final state = container.read(paymentProvider);
      expect(state.status, PaymentStatus.success);
      expect(state.transactionId, 'txn_flutter_test');
    });

    test('PAYMENT_CANCELLED → status = cancelled', () {
      container.read(paymentProvider.notifier)
          .handleKkiapayCallback({'status': 'Cancelled'}, MockBuildContext());

      expect(container.read(paymentProvider).status, PaymentStatus.cancelled);
    });

    test('Unknown status → status = failed', () {
      container.read(paymentProvider.notifier)
          .handleKkiapayCallback({'status': 'UNKNOWN_XYZ'}, MockBuildContext());

      expect(container.read(paymentProvider).status, PaymentStatus.failed);
    });
  });
}
```

### Tests widget — Écran de paiement

```dart
// test/features/payment/payment_screen_test.dart

void main() {
  testWidgets('shows spinner when payment is pending', (tester) async {
    final container = ProviderContainer(
      overrides: [
        paymentProvider.overrideWith((ref) => PaymentNotifier(MockPaymentService())
          ..setStatus(PaymentStatus.pending)),
      ],
    );

    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: MaterialApp(home: PaymentScreen(bookingId: 'b1', amount: 90000, depositAmount: 150000, userPhone: '+221700000000')),
      ),
    );

    // Le spinner doit être visible
    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    // Le bouton de confirmation ne doit pas être visible
    expect(find.text('Confirmer le paiement'), findsNothing);
  });

  testWidgets('shows success screen after PAYMENT_SUCCESS', (tester) async {
    // ...
    expect(find.text('Paiement confirmé !'), findsOneWidget);
  });
}
```

### Tests d'intégration Flutter (device)

```dart
// integration_test/full_booking_flow_test.dart

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('Complete booking flow — search to reservation', (tester) async {
    app.main();
    await tester.pumpAndSettle();

    // 1. Login
    await tester.tap(find.byKey(const Key('phone_field')));
    await tester.enterText(find.byKey(const Key('phone_field')), '+221700000001');
    await tester.tap(find.byKey(const Key('send_otp_button')));
    await tester.pumpAndSettle();

    // Saisir l'OTP (en test, on utilise un OTP fixe : 123456)
    await tester.enterText(find.byKey(const Key('otp_field')), '123456');
    await tester.tap(find.byKey(const Key('verify_otp_button')));
    await tester.pumpAndSettle();

    // 2. Recherche
    await tester.tap(find.byKey(const Key('search_field')));
    await tester.enterText(find.byKey(const Key('search_field')), 'Dakar');
    await tester.tap(find.byKey(const Key('search_button')));
    await tester.pumpAndSettle();

    // 3. Clic sur le premier résultat
    expect(find.byType(VehicleCard), findsWidgets);
    await tester.tap(find.byType(VehicleCard).first);
    await tester.pumpAndSettle();

    // 4. Bouton réserver
    expect(find.text('Réserver'), findsOneWidget);
    await tester.tap(find.text('Réserver'));
    await tester.pumpAndSettle();

    // Vérifier qu'on arrive sur l'écran récapitulatif
    expect(find.byType(BookingSummaryScreen), findsOneWidget);
  });
}
```

---

## Tests de charge — k6

```javascript
// k6/search-load-test.js

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 20 },   // Montée progressive
    { duration: '1m', target: 50 },    // Charge nominale
    { duration: '30s', target: 100 },  // Pic de charge
    { duration: '30s', target: 0 },    // Descente
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],  // 95% des requêtes < 2s
    http_req_failed: ['rate<0.01'],     // < 1% d'erreurs
  },
};

export default function () {
  // Test de recherche de véhicules
  const searchResponse = http.get(
    'https://api.WayiCar.com/vehicles/search?city=Dakar&startDate=2026-09-01&endDate=2026-09-03',
    { headers: { Authorization: `Bearer ${__ENV.TEST_JWT}` } }
  );

  check(searchResponse, {
    'status is 200': (r) => r.status === 200,
    'results not empty': (r) => JSON.parse(r.body).data?.length > 0,
    'response time < 2s': (r) => r.timings.duration < 2000,
  });

  sleep(1);
}
```

```javascript
// k6/booking-concurrency-test.js

import http from 'k6/http';
import { check } from 'k6';

export const options = {
  vus: 10,           // 10 utilisateurs simultanés
  iterations: 10,    // Chacun fait une seule réservation
};

// Test critique : 10 réservations simultanées sur le même créneau
// 1 seule doit réussir, 9 doivent recevoir un 409 Conflict
export default function () {
  const response = http.post(
    'https://api.WayiCar.com/bookings',
    JSON.stringify({
      vehicleId: 'vehicle-load-test',
      startDate: '2026-09-15',
      endDate: '2026-09-17',
      totalAmount: 90000,
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${__ENV.TEST_JWT_${__VU}}`,
      },
    }
  );

  check(response, {
    'either 201 or 409': (r) => [201, 409].includes(r.status),
  });
}
```

---

## Métriques qualité

| Métrique | Cible | Outil |
|---|---|---|
| Couverture unitaire NestJS | > 80% | Jest --coverage |
| Couverture unitaire Flutter | > 70% | flutter test --coverage |
| Temps de réponse API (p95) | < 2s | k6 |
| Taux d'erreur sous charge | < 1% | k6 |
| Zéro double réservation | 100% | Test concurrence |
| Idempotence webhook | 100% | Test intégration |
| Build time CI/CD | < 10 min | GitHub Actions |
