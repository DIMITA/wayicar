---
name: flutter-dart
domain: dev
level: critique
project: WaiPark
description: Construire l'application mobile iOS/Android WaiPark avec Flutter — state management Riverpod, offline-first, caméra guidée, intégration KKiaPay, et performances optimisées pour les appareils mid-range AOF.
---

# Flutter & Dart — WaiPark

## Architecture de l'application

```
lib/
├── core/
│   ├── theme/           # AppColors, AppTextStyles, AppTheme
│   ├── router/          # GoRouter, routes, guards
│   ├── network/         # Dio, intercepteurs, connectivity
│   ├── storage/         # Hive boxes, flutter_secure_storage
│   └── utils/           # Extensions, helpers, formatters FCFA
├── features/
│   ├── auth/            # Inscription, connexion, OTP
│   ├── kyc/             # Soumission documents, statut
│   ├── vehicles/        # Listing, photos, calendrier
│   ├── search/          # Recherche, filtres, carte
│   ├── booking/         # Tunnel réservation, statuts
│   ├── payment/         # KKiaPay, machine d'état
│   ├── checkin/         # Check-in / check-out guidé
│   ├── messaging/       # Conversations WebSocket
│   ├── reviews/         # Notation post-trip
│   ├── disputes/        # Déclaration de litige
│   └── dashboard/       # Host dashboard, revenus
└── shared/
    ├── widgets/         # Composants réutilisables
    ├── models/          # DTOs, entités
    └── services/        # API client, upload, notifications
```

### Pattern par feature

```
feature/
├── data/
│   ├── datasources/     # API calls (remote) + Hive (local)
│   └── repositories/    # Implémentation + cache offline
├── domain/
│   ├── models/          # Entités métier (Vehicle, Booking...)
│   └── repositories/    # Interfaces abstraites
└── presentation/
    ├── providers/       # Riverpod providers
    ├── screens/         # Écrans Flutter
    └── widgets/         # Widgets spécifiques à la feature
```

---

## Dart — Patterns essentiels

### Null safety et gestion des erreurs

```dart
// Pattern Result — éviter les exceptions silencieuses
sealed class Result<T> {
  const Result();
}

class Success<T> extends Result<T> {
  final T data;
  const Success(this.data);
}

class Failure<T> extends Result<T> {
  final String message;
  final int? statusCode;
  const Failure(this.message, {this.statusCode});
}

// Usage dans un service
Future<Result<Vehicle>> fetchVehicle(String id) async {
  try {
    final response = await _dio.get('/vehicles/$id');
    return Success(Vehicle.fromJson(response.data));
  } on DioException catch (e) {
    if (e.type == DioExceptionType.connectionTimeout) {
      return const Failure('Connexion trop lente. Vérifiez votre réseau.');
    }
    return Failure('Erreur serveur', statusCode: e.response?.statusCode);
  }
}
```

### Extensions utiles WaiPark

```dart
// lib/core/utils/extensions.dart

extension CurrencyFormat on int {
  // Formatage FCFA : 150000 → "150 000 FCFA"
  String get toFcfa {
    final formatter = NumberFormat('#,###', 'fr_FR');
    return '${formatter.format(this)} FCFA';
  }
}

extension DateFormatAOF on DateTime {
  // Format local : "lun. 2 juin 2026"
  String get toLocalDisplay => DateFormat('EEE d MMMM yyyy', 'fr_FR').format(this);

  // Format court : "02/06/2026"
  String get toShortDisplay => DateFormat('dd/MM/yyyy').format(this);

  // Heure locale : "14h30"
  String get toTimeDisplay => DateFormat('HH\'h\'mm').format(this);
}

extension StringValidation on String {
  // Validation numéro Mobile Money AOF
  bool get isValidMobileMoneyNumber {
    // +221 (SN), +225 (CI), +229 (BJ), +228 (TG)
    return RegExp(r'^\+?(221|225|229|228)\d{8}$').hasMatch(replaceAll(' ', ''));
  }
}
```

---

## State Management — Riverpod

### Providers par domaine

```dart
// features/vehicles/presentation/providers/vehicle_provider.dart

// Provider pour le détail d'un véhicule
final vehicleDetailProvider = FutureProvider.family<Vehicle, String>((ref, vehicleId) async {
  final repo = ref.watch(vehicleRepositoryProvider);
  final result = await repo.getVehicle(vehicleId);
  return switch (result) {
    Success(data: final v) => v,
    Failure(message: final msg) => throw Exception(msg),
  };
});

// Provider pour la recherche avec cache offline
final searchResultsProvider = StateNotifierProvider<SearchNotifier, AsyncValue<List<VehicleSummary>>>(
  (ref) => SearchNotifier(ref.watch(vehicleRepositoryProvider)),
);

class SearchNotifier extends StateNotifier<AsyncValue<List<VehicleSummary>>> {
  final VehicleRepository _repository;
  SearchNotifier(this._repository) : super(const AsyncValue.loading());

  Future<void> search(SearchParams params) async {
    state = const AsyncValue.loading();
    final result = await _repository.search(params);
    state = switch (result) {
      Success(data: final vehicles) => AsyncValue.data(vehicles),
      Failure(message: final msg) => AsyncValue.error(msg, StackTrace.current),
    };
  }
}
```

### Consommation dans les widgets

```dart
class SearchScreen extends ConsumerWidget {
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final searchState = ref.watch(searchResultsProvider);

    return searchState.when(
      loading: () => const _SearchSkeleton(),   // Skeleton loader
      error: (err, _) => _ErrorView(message: err.toString()),
      data: (vehicles) => vehicles.isEmpty
          ? const _EmptyResults()
          : _VehicleList(vehicles: vehicles),
    );
  }
}
```

---

## Navigation — GoRouter

```dart
// lib/core/router/app_router.dart

final appRouter = GoRouter(
  initialLocation: '/splash',
  redirect: (context, state) {
    final authState = // récupérer depuis Riverpod
    final isAuth = authState.isAuthenticated;
    final isKycDone = authState.isKycVerified;
    final path = state.uri.path;

    // Redirect non authentifié
    if (!isAuth && !path.startsWith('/auth')) return '/auth/login';

    // Redirect KYC incomplet (sauf écrans KYC)
    if (isAuth && !isKycDone && !path.startsWith('/kyc')) return '/kyc';

    return null; // pas de redirection
  },
  routes: [
    GoRoute(path: '/splash', builder: (_, __) => const SplashScreen()),
    GoRoute(path: '/auth/login', builder: (_, __) => const LoginScreen()),
    GoRoute(path: '/auth/register', builder: (_, __) => const RegisterScreen()),
    GoRoute(path: '/kyc', builder: (_, __) => const KycScreen()),
    ShellRoute(
      builder: (_, __, child) => AppShell(child: child),
      routes: [
        GoRoute(
          path: '/search',
          builder: (_, __) => const SearchScreen(),
          routes: [
            GoRoute(
              path: 'vehicle/:id',
              builder: (_, state) => VehicleDetailScreen(id: state.pathParameters['id']!),
            ),
          ],
        ),
        GoRoute(path: '/bookings', builder: (_, __) => const BookingsScreen()),
        GoRoute(path: '/messages', builder: (_, __) => const MessagesScreen()),
        GoRoute(path: '/profile', builder: (_, __) => const ProfileScreen()),
      ],
    ),
  ],
);
```

---

## Caméra & Overlay guidé

```dart
// features/checkin/presentation/widgets/guided_camera_overlay.dart

class GuidedCameraOverlay extends StatelessWidget {
  final String instruction;
  final String stepLabel;  // ex: "2/6 — Face avant"

  const GuidedCameraOverlay({required this.instruction, required this.stepLabel});

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      // 1. Preview caméra
      const Positioned.fill(child: CameraPreviewWidget()),

      // 2. Assombrissement des zones hors cadre
      CustomPaint(
        painter: _FramePainter(),
        child: const SizedBox.expand(),
      ),

      // 3. Label étape en haut
      Positioned(
        top: 60, left: 0, right: 0,
        child: Center(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            decoration: BoxDecoration(
              color: Colors.black54,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Text(stepLabel, style: const TextStyle(color: Colors.white, fontSize: 14)),
          ),
        ),
      ),

      // 4. Instruction en bas
      Positioned(
        bottom: 120, left: 24, right: 24,
        child: Text(instruction,
          style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600),
          textAlign: TextAlign.center,
        ),
      ),

      // 5. Bouton capture
      Positioned(
        bottom: 40, left: 0, right: 0,
        child: Center(child: _CaptureButton()),
      ),
    ],
  );
}

class _FramePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = Colors.black.withOpacity(0.5);
    final frameRect = Rect.fromCenter(
      center: Offset(size.width / 2, size.height / 2),
      width: size.width * 0.85,
      height: size.height * 0.5,
    );

    // Dessiner l'assombrissement autour du cadre
    final path = Path()
      ..addRect(Rect.fromLTWH(0, 0, size.width, size.height))
      ..addRRect(RRect.fromRectAndRadius(frameRect, const Radius.circular(12)))
      ..fillType = PathFillType.evenOdd;
    canvas.drawPath(path, paint);

    // Dessiner le cadre blanc
    canvas.drawRRect(
      RRect.fromRectAndRadius(frameRect, const Radius.circular(12)),
      Paint()..color = Colors.white..style = PaintingStyle.stroke..strokeWidth = 2,
    );
  }

  @override
  bool shouldRepaint(_) => false;
}
```

---

## Offline-first avec Hive

```dart
// lib/core/storage/hive_service.dart

class HiveService {
  static const _searchCacheBox = 'search_cache';
  static const _draftListingsBox = 'draft_listings';
  static const _messagesBox = 'messages';

  static Future<void> init() async {
    await Hive.initFlutter();
    Hive.registerAdapter(VehicleSummaryAdapter());
    Hive.registerAdapter(MessageAdapter());
    Hive.registerAdapter(ListingDraftAdapter());

    await Hive.openBox<List>(_searchCacheBox);
    await Hive.openBox<Map>(_draftListingsBox);
    await Hive.openBox<List>(_messagesBox);
  }

  // Cache des résultats de recherche (TTL 30 min)
  Future<void> cacheSearchResults(String key, List<VehicleSummary> results) async {
    final box = Hive.box<List>(_searchCacheBox);
    await box.put(key, results);
    await box.put('${key}_timestamp', DateTime.now().millisecondsSinceEpoch);
  }

  List<VehicleSummary>? getCachedSearch(String key) {
    final box = Hive.box<List>(_searchCacheBox);
    final timestamp = box.get('${key}_timestamp') as int?;
    if (timestamp == null) return null;

    // TTL : 30 minutes
    final age = DateTime.now().millisecondsSinceEpoch - timestamp;
    if (age > 30 * 60 * 1000) return null;

    return box.get(key)?.cast<VehicleSummary>();
  }

  // Sauvegarde automatique du brouillon listing
  Future<void> saveDraftListing(String userId, Map<String, dynamic> draft) async {
    final box = Hive.box<Map>(_draftListingsBox);
    await box.put(userId, {
      ...draft,
      '_savedAt': DateTime.now().toIso8601String(),
    });
  }
}
```

---

## Gestion du réseau dégradé

```dart
// lib/core/network/dio_client.dart

class DioClient {
  static Dio create() {
    final dio = Dio(BaseOptions(
      baseUrl: AppConfig.apiBaseUrl,
      connectTimeout: const Duration(seconds: 10),
      receiveTimeout: const Duration(seconds: 15),
    ));

    dio.interceptors.addAll([
      _AuthInterceptor(),        // Injecte le JWT
      _RetryInterceptor(dio),    // Retry x3 sur timeout/503
      _ConnectivityInterceptor(),// Lance une erreur claire si pas de réseau
      if (kDebugMode) LogInterceptor(requestBody: true),
    ]);

    return dio;
  }
}

class _RetryInterceptor extends Interceptor {
  final Dio dio;
  int _retryCount = 0;
  static const _maxRetries = 3;

  _RetryInterceptor(this.dio);

  @override
  Future<void> onError(DioException err, ErrorInterceptorHandler handler) async {
    final shouldRetry = _retryCount < _maxRetries &&
        (err.type == DioExceptionType.connectionTimeout ||
         err.response?.statusCode == 503);

    if (shouldRetry) {
      _retryCount++;
      await Future.delayed(Duration(seconds: _retryCount * 2)); // backoff exponentiel
      final response = await dio.fetch(err.requestOptions);
      handler.resolve(response);
    } else {
      _retryCount = 0;
      handler.next(err);
    }
  }
}
```

---

## Tests Flutter

```dart
// test/features/booking/booking_provider_test.dart

void main() {
  late ProviderContainer container;
  late MockBookingRepository mockRepo;

  setUp(() {
    mockRepo = MockBookingRepository();
    container = ProviderContainer(
      overrides: [
        bookingRepositoryProvider.overrideWithValue(mockRepo),
      ],
    );
  });

  tearDown(() => container.dispose());

  test('booking creation triggers KKiaPay payment', () async {
    // Arrange
    when(mockRepo.createBooking(any)).thenAnswer(
      (_) async => Success(BookingFixtures.pendingBooking),
    );

    // Act
    final notifier = container.read(bookingNotifierProvider.notifier);
    await notifier.createBooking(BookingFixtures.params);

    // Assert
    final state = container.read(bookingNotifierProvider);
    expect(state, isA<AsyncData>());
    expect(state.value?.status, equals(BookingStatus.pendingPayment));
    verify(mockRepo.createBooking(any)).called(1);
  });
}
```

---

## Performance — appareils mid-range AOF

```dart
// Règles de performance WaiPark

// 1. Images — toujours utiliser CachedNetworkImage avec placeholder
CachedNetworkImage(
  imageUrl: vehicle.photoUrl,
  placeholder: (_, __) => const _PhotoSkeleton(),
  errorWidget: (_, __, ___) => const _PhotoError(),
  memCacheWidth: 800, // Limite la RAM utilisée
)

// 2. Listes longues — toujours ListView.builder (jamais ListView avec children)
ListView.builder(
  itemCount: vehicles.length,
  itemBuilder: (_, index) => VehicleCard(vehicle: vehicles[index]),
)

// 3. Rebuild limité — const constructors partout où possible
const WaiParkButton(label: 'Réserver') // ← const évite les rebuilds inutiles

// 4. Images vectorielles pour les icônes — pas de PNG
// Utiliser flutter_svg ou les icônes Material

// 5. Pas de setState dans des méthodes build lourdes
// Toujours isoler les zones qui se rebuilent
```

---

## Checklist avant chaque livraison

```
Performance :
- [ ] Pas de jank sur scroll liste véhicules (60fps sur Tecno Spark)
- [ ] Taille APK release < 30MB
- [ ] Aucun import inutile (dart pub deps --unused)

Réseau :
- [ ] Testé en mode avion → cache offline actif
- [ ] Testé en 3G simulé (Chrome DevTools Network Throttling)
- [ ] Retry visible à l'utilisateur sur les actions critiques

Paiement :
- [ ] Testé en mode sandbox KKiaPay (tous les statuts : success, cancel, pending)
- [ ] Aucun débit possible sans confirmation propriétaire
- [ ] Message clair pour chaque état d'erreur paiement

Sécurité :
- [ ] flutter_secure_storage utilisé pour les tokens (jamais SharedPreferences)
- [ ] Aucune clé API hardcodée dans le code
- [ ] Build --obfuscate --split-debug-info pour le release
```
