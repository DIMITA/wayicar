# Sprint 1 Plan 4/5 — apps/mobile (Flutter Android + iOS)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Flutter mobile app (Android + iOS) covering the carPool onboarding pipeline: phone OTP login, profile edition, KYC capture (camera overlay) + Cloudinary direct upload, KYC pending screen, and FCM push reception. App connects to `apps/api` running on Hetzner (via `https://api.carpool.app`).

**Architecture:** Clean architecture light (data / domain / application / presentation) per feature. `flutter_riverpod` for state, `go_router` for navigation with guards based on auth + kyc status. `dio` HTTP client with JWT interceptor + automatic token refresh. `flutter_secure_storage` for tokens. `hive` for KYC draft persistence. `firebase_messaging` for FCM push. `camera` package for KYC document/selfie capture with custom overlay.

**Tech Stack:** Flutter 3.27+ · Dart 3.6+ · flutter_riverpod 2.6 · go_router 14 · dio 5.7 · flutter_secure_storage 9.2 · hive 2.2 · firebase_core 3.6 · firebase_messaging 15.1 · camera 0.11 · libphonenumber_plugin 0.3.

**Depends on:** Plan 1 (`@carpool/db` — only via API), Plan 2 (`apps/api` running with auth + users + kyc endpoints).

**Prerequisites you must do manually before starting:**
- Flutter SDK installed (`flutter --version` shows 3.27+)
- Android Studio or Android command-line tools with platform 35
- For iOS: Xcode 16+ on Mac + Apple Developer account (paid)
- `google-services.json` and `GoogleService-Info.plist` available at repo root (already present)

**Reference spec:** `docs/superpowers/specs/2026-05-23-sprint-01-design.md` §7

---

## Task 1: Bootstrap Flutter project + Firebase native config

**Files:**
- Create: `apps/mobile/` (full Flutter project scaffold)
- Move: `google-services.json` → `apps/mobile/android/app/google-services.json`
- Move: `GoogleService-Info.plist` → `apps/mobile/ios/Runner/GoogleService-Info.plist`
- Modify: `apps/mobile/android/build.gradle.kts` (add google-services classpath)
- Modify: `apps/mobile/android/app/build.gradle.kts` (apply plugin)
- Modify: `apps/mobile/ios/Runner/AppDelegate.swift` (FirebaseApp.configure)

- [ ] **Step 1: Create the Flutter project**

```bash
cd /Users/wilfriedhouedanou/Documents/projects/carPool/apps
flutter create --org app.carpool --project-name carpool_mobile \
  --platforms=android,ios --no-overwrite mobile
cd mobile
flutter pub get
```

Expected: project structure created. Verify `apps/mobile/lib/main.dart` exists.

- [ ] **Step 2: Update `apps/mobile/pubspec.yaml`**

Replace the generated `pubspec.yaml` with:

```yaml
name: carpool_mobile
description: carPool mobile app — Android + iOS
publish_to: 'none'
version: 1.0.0+1

environment:
  sdk: '>=3.6.0 <4.0.0'
  flutter: '>=3.27.0'

dependencies:
  flutter:
    sdk: flutter
  flutter_riverpod: ^2.6.1
  riverpod_annotation: ^2.6.1
  go_router: ^14.6.2
  dio: ^5.7.0
  flutter_secure_storage: ^9.2.2
  hive: ^2.2.3
  hive_flutter: ^1.1.0
  firebase_core: ^3.6.0
  firebase_messaging: ^15.1.3
  camera: ^0.11.0+2
  image_picker: ^1.1.2
  libphonenumber_plugin: ^0.3.4
  intl: ^0.19.0
  path_provider: ^2.1.4

dev_dependencies:
  flutter_test:
    sdk: flutter
  integration_test:
    sdk: flutter
  mocktail: ^1.0.4
  build_runner: ^2.4.13
  riverpod_generator: ^2.6.3
  hive_generator: ^2.0.1
  flutter_lints: ^5.0.0

flutter:
  uses-material-design: true
```

- [ ] **Step 3: Update `apps/mobile/analysis_options.yaml`**

```yaml
include: package:flutter_lints/flutter.yaml

linter:
  rules:
    prefer_single_quotes: true
    require_trailing_commas: true
    avoid_print: true
```

- [ ] **Step 4: Install + verify**

```bash
cd apps/mobile && flutter pub get
flutter analyze
```

Expected: no errors. Possibly warnings about unused imports in generated main.dart — fine.

- [ ] **Step 5: Move Firebase config files**

```bash
mv /Users/wilfriedhouedanou/Documents/projects/carPool/google-services.json \
   /Users/wilfriedhouedanou/Documents/projects/carPool/apps/mobile/android/app/google-services.json
mv /Users/wilfriedhouedanou/Documents/projects/carPool/GoogleService-Info.plist \
   /Users/wilfriedhouedanou/Documents/projects/carPool/apps/mobile/ios/Runner/GoogleService-Info.plist
```

- [ ] **Step 6: Modify `apps/mobile/android/build.gradle.kts`** (root project Gradle)

Find the `plugins {` block (or `buildscript { dependencies { ... } }`). Add:

```kotlin
plugins {
  // existing plugins ...
  id("com.google.gms.google-services") version "4.4.2" apply false
}
```

If `buildscript` style instead:

```kotlin
buildscript {
  dependencies {
    classpath("com.google.gms:google-services:4.4.2")
  }
}
```

- [ ] **Step 7: Modify `apps/mobile/android/app/build.gradle.kts`**

At the top of the `plugins {` block:

```kotlin
plugins {
  id("com.android.application")
  id("kotlin-android")
  id("dev.flutter.flutter-gradle-plugin")
  id("com.google.gms.google-services")  // NEW
}
```

Confirm `minSdk` is at least 23 (firebase_messaging requirement). In the `android { defaultConfig { ... } }` block, set if not already:

```kotlin
minSdk = 23
```

Application ID must match what's declared in `google-services.json` (`app.carpool.carpool_mobile` per `--org app.carpool` + `--project-name carpool_mobile`). If mismatch, regenerate google-services.json from Firebase Console with that package name.

- [ ] **Step 8: Modify `apps/mobile/ios/Runner/AppDelegate.swift`**

```swift
import UIKit
import Flutter
import FirebaseCore

@main
@objc class AppDelegate: FlutterAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    FirebaseApp.configure()
    GeneratedPluginRegistrant.register(with: self)
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
```

- [ ] **Step 9: Modify `apps/mobile/ios/Runner/Info.plist`** — add camera and notification permissions

Add these keys inside `<dict>`:

```xml
<key>NSCameraUsageDescription</key>
<string>carPool a besoin de l'accès à la caméra pour la vérification d'identité (KYC).</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>carPool peut accéder à votre galerie comme alternative pour la vérification.</string>
<key>UIBackgroundModes</key>
<array>
  <string>remote-notification</string>
</array>
```

- [ ] **Step 10: Modify `apps/mobile/android/app/src/main/AndroidManifest.xml`** — add camera permission

Inside `<manifest>`, before `<application>`:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.INTERNET" />
<uses-feature android:name="android.hardware.camera" android:required="false" />
```

- [ ] **Step 11: Build verify (Android only — iOS requires Mac)**

```bash
cd apps/mobile && flutter build apk --debug
```

Expected: APK built successfully at `build/app/outputs/flutter-apk/app-debug.apk`. Logs contain "google-services plugin applied" if Firebase config detected.

- [ ] **Step 12: Update root `.gitignore`** — add Flutter-specific entries

Append to `/Users/wilfriedhouedanou/Documents/projects/carPool/.gitignore`:

```
# Flutter / Dart
apps/mobile/.dart_tool/
apps/mobile/build/
apps/mobile/.flutter-plugins
apps/mobile/.flutter-plugins-dependencies
apps/mobile/ios/Pods/
apps/mobile/ios/Podfile.lock
apps/mobile/android/.gradle/
apps/mobile/android/local.properties
apps/mobile/android/key.properties
apps/mobile/*.iml
```

- [ ] **Step 13: Commit**

```bash
git add apps/mobile .gitignore
git commit -m "feat(mobile): Flutter project bootstrap + Firebase native config (Android + iOS)"
```

---

## Task 2: Design tokens port + theme + main.dart

**Files:**
- Create: `apps/mobile/lib/core/theme/colors.dart`
- Create: `apps/mobile/lib/core/theme/typography.dart`
- Create: `apps/mobile/lib/core/theme/app_theme.dart`
- Replace: `apps/mobile/lib/main.dart`
- Create: `apps/mobile/lib/app.dart` (placeholder, real routing in Task 4)

- [ ] **Step 1: Create `apps/mobile/lib/core/theme/colors.dart`**

```dart
// MIRROR of packages/design-tokens/src/colors.ts — keep in sync manually
import 'package:flutter/material.dart';

class CpColors {
  static const cocoa     = Color(0xFF241712);
  static const cocoa2    = Color(0xFF3A2620);
  static const cocoa3    = Color(0xFF5A3C32);
  static const cream     = Color(0xFFF4EBDD);
  static const cream2    = Color(0xFFEADFCB);
  static const cream3    = Color(0xFFDCCDB1);
  static const paper     = Color(0xFFFBF6EC);
  static const terra     = Color(0xFFC5532E);
  static const terraDeep = Color(0xFF9A3D1F);
  static const ochre     = Color(0xFFD9923A);
  static const mustard   = Color(0xFFE8B43A);
  static const sage      = Color(0xFF5F7355);
  static const sage2     = Color(0xFF3F4F38);
  static const ink       = Color(0xFF1A1410);

  // Semantic aliases (= palette values)
  static const ok   = sage;
  static const warn = ochre;
  static const bad  = Color(0xFFB0411F);
}
```

- [ ] **Step 2: Create `apps/mobile/lib/core/theme/typography.dart`**

```dart
import 'package:flutter/material.dart';

class CpTypography {
  // System sans-serif for now (Bricolage Grotesque to be added via fonts/ later if needed)
  static const fontFamily = 'sans-serif';
  static const fontFamilyMono = 'monospace';

  static const display1 = TextStyle(fontSize: 40, fontWeight: FontWeight.w700, height: 1.05, letterSpacing: -0.8);
  static const display2 = TextStyle(fontSize: 32, fontWeight: FontWeight.w600, height: 1.1, letterSpacing: -0.6);
  static const h1       = TextStyle(fontSize: 24, fontWeight: FontWeight.w600);
  static const h2       = TextStyle(fontSize: 20, fontWeight: FontWeight.w600);
  static const body     = TextStyle(fontSize: 15, fontWeight: FontWeight.w400, height: 1.5);
  static const small    = TextStyle(fontSize: 13, fontWeight: FontWeight.w400, height: 1.45);
  static const mono     = TextStyle(fontSize: 13, fontFamily: 'monospace');
}
```

- [ ] **Step 3: Create `apps/mobile/lib/core/theme/app_theme.dart`**

```dart
import 'package:flutter/material.dart';
import 'colors.dart';
import 'typography.dart';

ThemeData buildAppTheme() {
  return ThemeData(
    useMaterial3: true,
    colorScheme: const ColorScheme.light(
      primary: CpColors.cocoa,
      secondary: CpColors.terra,
      surface: CpColors.paper,
      error: CpColors.bad,
    ),
    scaffoldBackgroundColor: CpColors.paper,
    textTheme: const TextTheme(
      displayLarge: CpTypography.display1,
      displayMedium: CpTypography.display2,
      headlineMedium: CpTypography.h1,
      headlineSmall: CpTypography.h2,
      bodyLarge: CpTypography.body,
      bodySmall: CpTypography.small,
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      border: OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(14)), borderSide: BorderSide.none),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        backgroundColor: CpColors.cocoa,
        foregroundColor: CpColors.cream,
        shape: const StadiumBorder(),
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
      ),
    ),
  );
}
```

- [ ] **Step 4: Replace `apps/mobile/lib/main.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'app.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  await Hive.initFlutter();
  runApp(const ProviderScope(child: CarpoolApp()));
}
```

- [ ] **Step 5: Create placeholder `apps/mobile/lib/app.dart`**

```dart
import 'package:flutter/material.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/colors.dart';

class CarpoolApp extends StatelessWidget {
  const CarpoolApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'carPool',
      theme: buildAppTheme(),
      home: const Scaffold(
        body: Center(
          child: Text('carPool', style: TextStyle(fontSize: 36, color: CpColors.cocoa, fontWeight: FontWeight.w700)),
        ),
      ),
    );
  }
}
```

- [ ] **Step 6: Smoke test on Android emulator or device**

```bash
cd apps/mobile && flutter run
```

Expected: app launches, shows "carPool" centered on the cream background. Stop with `q`.

- [ ] **Step 7: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): theme + main + placeholder app shell"
```

---

## Task 3: Secure storage + Dio HTTP client + JWT interceptor

**Files:**
- Create: `apps/mobile/lib/core/storage/secure_storage.dart`
- Create: `apps/mobile/lib/core/network/api_endpoints.dart`
- Create: `apps/mobile/lib/core/network/dio_client.dart`
- Create: `apps/mobile/test/core/network/dio_client_test.dart`

- [ ] **Step 1: Create `apps/mobile/lib/core/storage/secure_storage.dart`**

```dart
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class SecureStorage {
  static const _kAccess = 'auth.access';
  static const _kRefresh = 'auth.refresh';

  final FlutterSecureStorage _storage = const FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
  );

  Future<void> saveTokens({required String access, required String refresh}) async {
    await _storage.write(key: _kAccess, value: access);
    await _storage.write(key: _kRefresh, value: refresh);
  }

  Future<String?> readAccessToken() => _storage.read(key: _kAccess);
  Future<String?> readRefreshToken() => _storage.read(key: _kRefresh);

  Future<void> clear() async {
    await _storage.delete(key: _kAccess);
    await _storage.delete(key: _kRefresh);
  }
}
```

- [ ] **Step 2: Create `apps/mobile/lib/core/network/api_endpoints.dart`**

```dart
class ApiEndpoints {
  // For local dev: http://10.0.2.2:4000 (Android emulator) or http://localhost:4000 (iOS sim)
  // For prod: https://api.carpool.app
  static const baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://10.0.2.2:4000');

  static const requestOtp = '/auth/otp/request';
  static const verifyOtp  = '/auth/otp/verify';
  static const refresh    = '/auth/refresh';
  static const logout     = '/auth/logout';
  static const me         = '/users/me';
  static const deviceToken= '/users/me/device-token';
  static const kycSign    = '/kyc/upload-signature';
  static const kycSubmit  = '/kyc/submit';
  static const kycMe      = '/kyc/me';
}
```

- [ ] **Step 3: Create `apps/mobile/lib/core/network/dio_client.dart`**

```dart
import 'package:dio/dio.dart';
import '../storage/secure_storage.dart';
import 'api_endpoints.dart';

class DioClient {
  final Dio _dio;
  final SecureStorage _storage;
  bool _isRefreshing = false;

  DioClient(this._storage) : _dio = Dio(BaseOptions(
    baseUrl: ApiEndpoints.baseUrl,
    connectTimeout: const Duration(seconds: 10),
    receiveTimeout: const Duration(seconds: 20),
    headers: {'Content-Type': 'application/json'},
  )) {
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: _onRequest,
      onError: _onError,
    ));
  }

  Dio get raw => _dio;

  Future<void> _onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    final access = await _storage.readAccessToken();
    if (access != null) {
      options.headers['Authorization'] = 'Bearer $access';
    }
    handler.next(options);
  }

  Future<void> _onError(DioException err, ErrorInterceptorHandler handler) async {
    final response = err.response;
    if (response?.statusCode == 401 && !_isRefreshing) {
      _isRefreshing = true;
      try {
        final refresh = await _storage.readRefreshToken();
        if (refresh == null) throw err;
        final res = await Dio(BaseOptions(baseUrl: ApiEndpoints.baseUrl))
            .post(ApiEndpoints.refresh, data: {'refreshToken': refresh});
        await _storage.saveTokens(
          access: res.data['accessToken'] as String,
          refresh: res.data['refreshToken'] as String,
        );
        // Retry original request with new token
        final req = err.requestOptions;
        req.headers['Authorization'] = 'Bearer ${res.data['accessToken']}';
        final retry = await _dio.fetch(req);
        return handler.resolve(retry);
      } catch (_) {
        await _storage.clear();
        // surface to caller; routing layer will redirect to /auth/phone
      } finally {
        _isRefreshing = false;
      }
    }
    handler.next(err);
  }
}
```

- [ ] **Step 4: Write failing test `apps/mobile/test/core/network/dio_client_test.dart`**

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/core/storage/secure_storage.dart';
import 'package:carpool_mobile/core/network/dio_client.dart';

void main() {
  test('DioClient instantiates with the secure storage', () {
    final storage = SecureStorage();
    final client = DioClient(storage);
    expect(client.raw.options.baseUrl, isNotEmpty);
    expect(client.raw.options.headers['Content-Type'], 'application/json');
  });
}
```

- [ ] **Step 5: Run test, expect PASS**

```bash
cd apps/mobile && flutter test test/core/network/dio_client_test.dart
```

- [ ] **Step 6: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): secure storage + Dio client with JWT interceptor + auto refresh"
```

---

## Task 4: GoRouter + auth state notifier + guards

**Files:**
- Create: `apps/mobile/lib/core/router/routes.dart`
- Create: `apps/mobile/lib/features/auth/domain/auth_state.dart`
- Create: `apps/mobile/lib/features/auth/application/auth_controller.dart`
- Create: `apps/mobile/lib/core/router/app_router.dart`
- Modify: `apps/mobile/lib/app.dart` (replace placeholder Scaffold with MaterialApp.router)

- [ ] **Step 1: Create `apps/mobile/lib/core/router/routes.dart`**

```dart
class Routes {
  static const splash = '/';
  static const authPhone = '/auth/phone';
  static const authOtp = '/auth/otp';
  static const onboardingProfile = '/onboarding/profile';
  static const onboardingKycIntro = '/onboarding/kyc';
  static const onboardingKycDocFront = '/onboarding/kyc/doc-front';
  static const onboardingKycDocBack = '/onboarding/kyc/doc-back';
  static const onboardingKycSelfie = '/onboarding/kyc/selfie';
  static const onboardingKycReview = '/onboarding/kyc/review';
  static const onboardingKycPending = '/onboarding/kyc/pending';
  static const home = '/home';
}
```

- [ ] **Step 2: Create `apps/mobile/lib/features/auth/domain/auth_state.dart`**

```dart
sealed class AuthState {
  const AuthState();
}

class AuthLoading extends AuthState { const AuthLoading(); }
class AuthUnauthenticated extends AuthState { const AuthUnauthenticated(); }
class AuthOtpSent extends AuthState {
  final String phone;
  final int expiresIn;
  const AuthOtpSent({required this.phone, required this.expiresIn});
}
class AuthAuthenticated extends AuthState {
  final String userId;
  final String? firstName;
  final String kycStatus; // pending | submitted | approved | rejected
  final bool profileComplete;
  const AuthAuthenticated({
    required this.userId,
    required this.firstName,
    required this.kycStatus,
    required this.profileComplete,
  });
}
```

- [ ] **Step 3: Create `apps/mobile/lib/features/auth/application/auth_controller.dart`**

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/storage/secure_storage.dart';
import '../domain/auth_state.dart';

final secureStorageProvider = Provider((ref) => SecureStorage());

final authControllerProvider = StateNotifierProvider<AuthController, AuthState>((ref) {
  return AuthController(ref.watch(secureStorageProvider));
});

class AuthController extends StateNotifier<AuthState> {
  final SecureStorage _storage;

  AuthController(this._storage) : super(const AuthLoading()) {
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    final access = await _storage.readAccessToken();
    if (access == null) {
      state = const AuthUnauthenticated();
      return;
    }
    // Optimistic — full /users/me hydration happens in Task 5
    state = const AuthAuthenticated(
      userId: 'unknown', firstName: null, kycStatus: 'pending', profileComplete: false,
    );
  }

  void setOtpSent(String phone, int expiresIn) {
    state = AuthOtpSent(phone: phone, expiresIn: expiresIn);
  }

  void setAuthenticated({
    required String userId, required String? firstName, required String kycStatus, required bool profileComplete,
  }) {
    state = AuthAuthenticated(
      userId: userId, firstName: firstName, kycStatus: kycStatus, profileComplete: profileComplete,
    );
  }

  Future<void> logout() async {
    await _storage.clear();
    state = const AuthUnauthenticated();
  }
}
```

- [ ] **Step 4: Create `apps/mobile/lib/core/router/app_router.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/auth/application/auth_controller.dart';
import '../../features/auth/domain/auth_state.dart';
import 'routes.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final auth = ref.watch(authControllerProvider);

  String? guard(BuildContext ctx, GoRouterState state) {
    final loc = state.matchedLocation;
    final isAuthRoute = loc.startsWith('/auth');
    final isOnboarding = loc.startsWith('/onboarding');

    switch (auth) {
      case AuthLoading():
        return loc == Routes.splash ? null : Routes.splash;
      case AuthUnauthenticated():
        return isAuthRoute ? null : Routes.authPhone;
      case AuthOtpSent():
        return loc == Routes.authOtp ? null : Routes.authOtp;
      case AuthAuthenticated(profileComplete: final pc, kycStatus: final k):
        if (!pc) return loc == Routes.onboardingProfile ? null : Routes.onboardingProfile;
        if (k == 'approved') return loc == Routes.home ? null : Routes.home;
        if (k == 'submitted') return loc == Routes.onboardingKycPending ? null : Routes.onboardingKycPending;
        return isOnboarding && !loc.startsWith('/onboarding/profile') ? null : Routes.onboardingKycIntro;
    }
  }

  return GoRouter(
    initialLocation: Routes.splash,
    redirect: guard,
    routes: [
      GoRoute(path: Routes.splash, builder: (_, __) => const _Splash()),
      // Routes added in following tasks 5-10
      GoRoute(path: Routes.authPhone, builder: (_, __) => const _Placeholder(label: 'Phone input')),
      GoRoute(path: Routes.authOtp, builder: (_, __) => const _Placeholder(label: 'OTP input')),
      GoRoute(path: Routes.onboardingProfile, builder: (_, __) => const _Placeholder(label: 'Profile')),
      GoRoute(path: Routes.onboardingKycIntro, builder: (_, __) => const _Placeholder(label: 'KYC intro')),
      GoRoute(path: Routes.onboardingKycDocFront, builder: (_, __) => const _Placeholder(label: 'Doc front')),
      GoRoute(path: Routes.onboardingKycDocBack, builder: (_, __) => const _Placeholder(label: 'Doc back')),
      GoRoute(path: Routes.onboardingKycSelfie, builder: (_, __) => const _Placeholder(label: 'Selfie')),
      GoRoute(path: Routes.onboardingKycReview, builder: (_, __) => const _Placeholder(label: 'Review')),
      GoRoute(path: Routes.onboardingKycPending, builder: (_, __) => const _Placeholder(label: 'Pending')),
      GoRoute(path: Routes.home, builder: (_, __) => const _Placeholder(label: 'Home')),
    ],
  );
});

class _Splash extends StatelessWidget {
  const _Splash();
  @override
  Widget build(BuildContext context) => const Scaffold(body: Center(child: CircularProgressIndicator()));
}

class _Placeholder extends StatelessWidget {
  final String label;
  const _Placeholder({required this.label});
  @override
  Widget build(BuildContext context) => Scaffold(appBar: AppBar(title: Text(label)), body: Center(child: Text(label)));
}
```

- [ ] **Step 5: Update `apps/mobile/lib/app.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';

class CarpoolApp extends ConsumerWidget {
  const CarpoolApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    return MaterialApp.router(
      title: 'carPool',
      theme: buildAppTheme(),
      routerConfig: router,
    );
  }
}
```

- [ ] **Step 6: Smoke test**

```bash
cd apps/mobile && flutter run
```

Expected: app boots, briefly shows splash, then redirects to "Phone input" placeholder (since no token saved).

- [ ] **Step 7: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): GoRouter + auth state notifier + guards + placeholders"
```

---

## Task 5: Auth screens — phone input + OTP verification

**Files:**
- Create: `apps/mobile/lib/features/auth/data/auth_repository.dart`
- Create: `apps/mobile/lib/features/auth/presentation/phone_input_screen.dart`
- Create: `apps/mobile/lib/features/auth/presentation/otp_input_screen.dart`
- Modify: `apps/mobile/lib/core/router/app_router.dart` (wire real screens)
- Create: `apps/mobile/lib/core/network/providers.dart` (DioClient provider)

- [ ] **Step 1: Create `apps/mobile/lib/core/network/providers.dart`**

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'dio_client.dart';
import '../storage/secure_storage.dart';

final secureStorageProvider = Provider((ref) => SecureStorage());
final dioClientProvider = Provider((ref) => DioClient(ref.watch(secureStorageProvider)));
```

(Note: this duplicates `secureStorageProvider` from auth_controller — REMOVE it from auth_controller.dart and import from here instead. Re-export to avoid breaking the import: change `auth_controller.dart` top to `import '../../../core/network/providers.dart';` and delete its local `secureStorageProvider`.)

- [ ] **Step 2: Create `apps/mobile/lib/features/auth/data/auth_repository.dart`**

```dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';
import '../../../core/storage/secure_storage.dart';

class AuthRepository {
  final DioClient _dio;
  final SecureStorage _storage;
  AuthRepository(this._dio, this._storage);

  Future<int> requestOtp(String phone) async {
    final res = await _dio.raw.post(ApiEndpoints.requestOtp, data: {'phone': phone});
    return (res.data['expiresIn'] as num).toInt();
  }

  Future<({String userId, String? firstName, String kycStatus, bool profileComplete})> verifyOtp(String phone, String code) async {
    final res = await _dio.raw.post(ApiEndpoints.verifyOtp, data: {'phone': phone, 'code': code});
    await _storage.saveTokens(
      access: res.data['accessToken'] as String,
      refresh: res.data['refreshToken'] as String,
    );
    final user = res.data['user'] as Map<String, dynamic>;
    final firstName = user['firstName'] as String?;
    return (
      userId: user['id'] as String,
      firstName: firstName,
      kycStatus: (user['kycStatus'] as String?) ?? 'pending',
      profileComplete: firstName != null && firstName.isNotEmpty,
    );
  }
}

final authRepositoryProvider = Provider((ref) => AuthRepository(
  ref.watch(dioClientProvider),
  ref.watch(secureStorageProvider),
));
```

- [ ] **Step 3: Create `apps/mobile/lib/features/auth/presentation/phone_input_screen.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/auth_controller.dart';
import '../data/auth_repository.dart';

class PhoneInputScreen extends ConsumerStatefulWidget {
  const PhoneInputScreen({super.key});
  @override
  ConsumerState<PhoneInputScreen> createState() => _State();
}

class _State extends ConsumerState<PhoneInputScreen> {
  final _ctl = TextEditingController(text: '+229 ');
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() { _busy = true; _error = null; });
    final phone = _ctl.text.trim().replaceAll(' ', '');
    try {
      final expires = await ref.read(authRepositoryProvider).requestOtp(phone);
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setOtpSent(phone, expires);
    } catch (e) {
      setState(() { _error = e.toString(); _busy = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 40),
              Text('Bienvenue sur carPool', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 8),
              Text('Saisis ton numéro de téléphone pour recevoir un code par SMS.',
                  style: Theme.of(context).textTheme.bodyLarge),
              const SizedBox(height: 24),
              TextField(controller: _ctl, keyboardType: TextInputType.phone, decoration: const InputDecoration(labelText: 'Numéro')),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: Colors.red))),
              const Spacer(),
              ElevatedButton(onPressed: _busy ? null : _submit, child: Text(_busy ? 'Envoi…' : 'Recevoir le code')),
            ],
          ),
        ),
      ),
    );
  }
}
```

- [ ] **Step 4: Create `apps/mobile/lib/features/auth/presentation/otp_input_screen.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/auth_controller.dart';
import '../data/auth_repository.dart';
import '../domain/auth_state.dart';

class OtpInputScreen extends ConsumerStatefulWidget {
  const OtpInputScreen({super.key});
  @override
  ConsumerState<OtpInputScreen> createState() => _State();
}

class _State extends ConsumerState<OtpInputScreen> {
  final _ctl = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    final auth = ref.read(authControllerProvider);
    if (auth is! AuthOtpSent) return;
    setState(() { _busy = true; _error = null; });
    try {
      final r = await ref.read(authRepositoryProvider).verifyOtp(auth.phone, _ctl.text.trim());
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setAuthenticated(
        userId: r.userId, firstName: r.firstName, kycStatus: r.kycStatus, profileComplete: r.profileComplete,
      );
    } catch (e) {
      setState(() { _error = 'Code invalide ou expiré'; _busy = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    final phone = auth is AuthOtpSent ? auth.phone : '';
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 40),
              Text('Vérification', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 8),
              Text('Saisis le code à 6 chiffres envoyé au $phone.', style: Theme.of(context).textTheme.bodyLarge),
              const SizedBox(height: 24),
              TextField(controller: _ctl, keyboardType: TextInputType.number, maxLength: 6,
                  decoration: const InputDecoration(labelText: 'Code', counterText: '')),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: Colors.red))),
              const Spacer(),
              ElevatedButton(onPressed: _busy ? null : _submit, child: Text(_busy ? 'Vérification…' : 'Valider')),
            ],
          ),
        ),
      ),
    );
  }
}
```

- [ ] **Step 5: Update `app_router.dart`** to use real screens

Replace the `_Placeholder(label: 'Phone input')` and `_Placeholder(label: 'OTP input')` with `const PhoneInputScreen()` and `const OtpInputScreen()` respectively. Add the imports at the top of the file.

- [ ] **Step 6: Smoke test (requires apps/api running)**

```bash
# Terminal 1: postgres + apps/api
docker compose -f infra/docker-compose.dev.yml up -d postgres
cd apps/api && pnpm dev

# Terminal 2: mobile
cd apps/mobile && flutter run
# In the running app:
# - Enter a test phone (e.g. +22995123456)
# - Tap "Recevoir le code"
# - Check apps/api console for the [DEV OTP] log line
# - Enter that code in the OTP screen
# - Tap "Valider" → should land on Profile placeholder
```

- [ ] **Step 7: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): phone input + OTP screens wired to AuthRepository"
```

---

## Task 6: ProfileEditScreen

**Files:**
- Create: `apps/mobile/lib/features/profile/data/profile_repository.dart`
- Create: `apps/mobile/lib/features/profile/presentation/profile_edit_screen.dart`
- Modify: `apps/mobile/lib/core/router/app_router.dart` (wire screen)

- [ ] **Step 1: Create `apps/mobile/lib/features/profile/data/profile_repository.dart`**

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';

class ProfileRepository {
  final DioClient _dio;
  ProfileRepository(this._dio);

  Future<void> updateProfile({String? firstName, String? lastName, String? city, String? role}) async {
    await _dio.raw.patch(ApiEndpoints.me, data: {
      if (firstName != null) 'firstName': firstName,
      if (lastName != null) 'lastName': lastName,
      if (city != null) 'city': city,
      if (role != null) 'role': role,
    });
  }
}

final profileRepositoryProvider = Provider((ref) => ProfileRepository(ref.watch(dioClientProvider)));
```

- [ ] **Step 2: Create `apps/mobile/lib/features/profile/presentation/profile_edit_screen.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../auth/application/auth_controller.dart';
import '../../auth/domain/auth_state.dart';
import '../data/profile_repository.dart';

class ProfileEditScreen extends ConsumerStatefulWidget {
  const ProfileEditScreen({super.key});
  @override
  ConsumerState<ProfileEditScreen> createState() => _State();
}

class _State extends ConsumerState<ProfileEditScreen> {
  final _firstName = TextEditingController();
  final _lastName = TextEditingController();
  String? _role;
  String _city = 'cotonou';
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    if (_firstName.text.trim().isEmpty || _role == null) {
      setState(() => _error = 'Tous les champs sont obligatoires');
      return;
    }
    setState(() { _busy = true; _error = null; });
    try {
      await ref.read(profileRepositoryProvider).updateProfile(
        firstName: _firstName.text.trim(),
        lastName: _lastName.text.trim(),
        city: _city,
        role: _role,
      );
      if (!mounted) return;
      final auth = ref.read(authControllerProvider);
      if (auth is AuthAuthenticated) {
        ref.read(authControllerProvider.notifier).setAuthenticated(
          userId: auth.userId,
          firstName: _firstName.text.trim(),
          kycStatus: auth.kycStatus,
          profileComplete: true,
        );
      }
    } catch (e) {
      setState(() { _error = 'Erreur. Réessaie.'; _busy = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            const SizedBox(height: 24),
            Text('Profil', style: Theme.of(context).textTheme.displayMedium),
            const SizedBox(height: 24),
            TextField(controller: _firstName, decoration: const InputDecoration(labelText: 'Prénom')),
            const SizedBox(height: 12),
            TextField(controller: _lastName, decoration: const InputDecoration(labelText: 'Nom')),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              value: _city,
              items: const [DropdownMenuItem(value: 'cotonou', child: Text('Cotonou'))],
              decoration: const InputDecoration(labelText: 'Ville'),
              onChanged: (v) => setState(() => _city = v ?? 'cotonou'),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              value: _role,
              items: const [
                DropdownMenuItem(value: 'host', child: Text('Je propose ma voiture')),
                DropdownMenuItem(value: 'guest', child: Text('Je veux louer')),
                DropdownMenuItem(value: 'both', child: Text('Les deux')),
              ],
              decoration: const InputDecoration(labelText: 'Je suis'),
              onChanged: (v) => setState(() => _role = v),
            ),
            if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_error!, style: const TextStyle(color: Colors.red))),
            const Spacer(),
            ElevatedButton(onPressed: _busy ? null : _submit, child: Text(_busy ? 'Enregistrement…' : 'Continuer')),
          ]),
        ),
      ),
    );
  }
}
```

- [ ] **Step 3: Update `app_router.dart`** — wire `ProfileEditScreen()`.

- [ ] **Step 4: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): ProfileEditScreen wired to PATCH /users/me"
```

---

## Task 7: KYC intro + Hive draft setup

**Files:**
- Create: `apps/mobile/lib/features/kyc/domain/kyc_draft.dart` (Hive model)
- Create: `apps/mobile/lib/features/kyc/domain/kyc_draft.g.dart` (will be generated)
- Create: `apps/mobile/lib/features/kyc/presentation/kyc_intro_screen.dart`
- Modify: `apps/mobile/lib/main.dart` (register Hive adapter)
- Modify: `apps/mobile/lib/core/router/app_router.dart`

- [ ] **Step 1: Create `apps/mobile/lib/features/kyc/domain/kyc_draft.dart`**

```dart
import 'package:hive/hive.dart';

part 'kyc_draft.g.dart';

@HiveType(typeId: 0)
class KycDraft {
  @HiveField(0) String docType; // permis | cni | passport
  @HiveField(1) String? docFrontLocalPath;
  @HiveField(2) String? docBackLocalPath;
  @HiveField(3) String? selfieLocalPath;
  @HiveField(4) String? docFrontUploadedUrl;
  @HiveField(5) String? docBackUploadedUrl;
  @HiveField(6) String? selfieUploadedUrl;

  KycDraft({required this.docType});
}
```

- [ ] **Step 2: Generate Hive adapter**

```bash
cd apps/mobile && flutter pub run build_runner build --delete-conflicting-outputs
```

Expected: `kyc_draft.g.dart` generated next to `kyc_draft.dart`.

- [ ] **Step 3: Update `apps/mobile/lib/main.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'app.dart';
import 'features/kyc/domain/kyc_draft.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp();
  await Hive.initFlutter();
  Hive.registerAdapter(KycDraftAdapter());
  await Hive.openBox<KycDraft>('kyc_draft');
  runApp(const ProviderScope(child: CarpoolApp()));
}
```

- [ ] **Step 4: Create `apps/mobile/lib/features/kyc/presentation/kyc_intro_screen.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive/hive.dart';
import '../../../core/router/routes.dart';
import '../domain/kyc_draft.dart';

class KycIntroScreen extends ConsumerWidget {
  const KycIntroScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            const SizedBox(height: 24),
            Text('Vérification d\'identité', style: Theme.of(context).textTheme.displayMedium),
            const SizedBox(height: 8),
            const Text('Choisis le type de document. Le KYC est validé sous 24h par un agent carPool.'),
            const SizedBox(height: 24),
            _DocOption(label: 'Permis de conduire', docType: 'permis'),
            const SizedBox(height: 12),
            _DocOption(label: 'CNI (carte d\'identité)', docType: 'cni'),
            const SizedBox(height: 12),
            _DocOption(label: 'Passeport', docType: 'passport'),
          ]),
        ),
      ),
    );
  }
}

class _DocOption extends StatelessWidget {
  final String label;
  final String docType;
  const _DocOption({required this.label, required this.docType});

  @override
  Widget build(BuildContext context) {
    return ElevatedButton(
      onPressed: () async {
        final box = Hive.box<KycDraft>('kyc_draft');
        await box.put('current', KycDraft(docType: docType));
        if (!context.mounted) return;
        context.go(Routes.onboardingKycDocFront);
      },
      child: Text(label),
    );
  }
}
```

- [ ] **Step 5: Update `app_router.dart`** — wire `KycIntroScreen()`.

- [ ] **Step 6: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): KYC intro screen + Hive draft persistence"
```

---

## Task 8: KYC document capture (camera overlay)

**Files:**
- Create: `apps/mobile/lib/features/kyc/presentation/kyc_doc_capture_screen.dart`
- Create: `apps/mobile/lib/features/kyc/presentation/widgets/doc_overlay.dart`
- Modify: `app_router.dart`

- [ ] **Step 1: Create `apps/mobile/lib/features/kyc/presentation/widgets/doc_overlay.dart`**

```dart
import 'package:flutter/material.dart';

class DocOverlay extends StatelessWidget {
  const DocOverlay({super.key});

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(builder: (ctx, c) {
      final w = c.maxWidth * 0.85;
      final h = w * 0.63; // ID card aspect
      return Stack(children: [
        Container(color: Colors.black.withOpacity(0.5)),
        Center(
          child: Container(
            width: w,
            height: h,
            decoration: BoxDecoration(
              border: Border.all(color: Colors.white, width: 3),
              borderRadius: BorderRadius.circular(12),
              color: Colors.transparent,
            ),
          ),
        ),
        const Positioned(
          bottom: 60,
          left: 0,
          right: 0,
          child: Center(
            child: Text('Cadre ton document dans le rectangle', style: TextStyle(color: Colors.white, fontSize: 16)),
          ),
        ),
      ]);
    });
  }
}
```

- [ ] **Step 2: Create `apps/mobile/lib/features/kyc/presentation/kyc_doc_capture_screen.dart`**

```dart
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive/hive.dart';
import '../../../core/router/routes.dart';
import '../domain/kyc_draft.dart';
import 'widgets/doc_overlay.dart';

class KycDocCaptureScreen extends ConsumerStatefulWidget {
  final bool isBack;
  const KycDocCaptureScreen({super.key, required this.isBack});
  @override
  ConsumerState<KycDocCaptureScreen> createState() => _State();
}

class _State extends ConsumerState<KycDocCaptureScreen> {
  CameraController? _ctl;
  bool _ready = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  Future<void> _init() async {
    final cams = await availableCameras();
    final back = cams.firstWhere((c) => c.lensDirection == CameraLensDirection.back, orElse: () => cams.first);
    _ctl = CameraController(back, ResolutionPreset.high, enableAudio: false);
    await _ctl!.initialize();
    if (!mounted) return;
    setState(() => _ready = true);
  }

  @override
  void dispose() {
    _ctl?.dispose();
    super.dispose();
  }

  Future<void> _capture() async {
    if (!_ready || _ctl == null) return;
    final pic = await _ctl!.takePicture();
    final box = Hive.box<KycDraft>('kyc_draft');
    final draft = box.get('current')!;
    if (widget.isBack) {
      draft.docBackLocalPath = pic.path;
    } else {
      draft.docFrontLocalPath = pic.path;
    }
    await box.put('current', draft);
    if (!mounted) return;

    // Routing: if doc back is needed (permis/cni) and we just captured front, go to back. Otherwise selfie.
    if (!widget.isBack && draft.docType != 'passport') {
      context.go(Routes.onboardingKycDocBack);
    } else {
      context.go(Routes.onboardingKycSelfie);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(
        child: Stack(children: [
          if (_ready) Positioned.fill(child: CameraPreview(_ctl!)) else const Center(child: CircularProgressIndicator()),
          const Positioned.fill(child: IgnorePointer(child: DocOverlay())),
          Positioned(
            bottom: 30, left: 0, right: 0,
            child: Center(
              child: ElevatedButton(
                onPressed: _ready ? _capture : null,
                style: ElevatedButton.styleFrom(shape: const CircleBorder(), padding: const EdgeInsets.all(20)),
                child: const Icon(Icons.camera, size: 32),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}
```

- [ ] **Step 3: Update `app_router.dart`** — wire `KycDocCaptureScreen(isBack: false)` and `KycDocCaptureScreen(isBack: true)` to the respective routes.

- [ ] **Step 4: Manual smoke test on Android device**

(Camera doesn't work on Android emulator without virtual camera setup — test on physical device or accept that this step needs a real device check later.)

```bash
cd apps/mobile && flutter run
```

Navigate: phone → OTP → profile → kyc intro → choose doc → see camera preview with overlay → capture → next.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): KYC document capture with camera overlay"
```

---

## Task 9: KYC selfie + review + Cloudinary upload + submit

**Files:**
- Create: `apps/mobile/lib/features/kyc/presentation/kyc_selfie_screen.dart`
- Create: `apps/mobile/lib/features/kyc/data/cloudinary_uploader.dart`
- Create: `apps/mobile/lib/features/kyc/data/kyc_repository.dart`
- Create: `apps/mobile/lib/features/kyc/presentation/kyc_review_screen.dart`
- Modify: `app_router.dart`

- [ ] **Step 1: Create `apps/mobile/lib/features/kyc/presentation/kyc_selfie_screen.dart`**

Identical pattern to doc capture but uses front camera and oval overlay. For brevity, create the file with the same structure as `kyc_doc_capture_screen.dart` substituting `CameraLensDirection.front` and writing to `draft.selfieLocalPath`. After capture, navigate to `Routes.onboardingKycReview`.

```dart
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive/hive.dart';
import '../../../core/router/routes.dart';
import '../domain/kyc_draft.dart';

class KycSelfieScreen extends ConsumerStatefulWidget {
  const KycSelfieScreen({super.key});
  @override
  ConsumerState<KycSelfieScreen> createState() => _State();
}

class _State extends ConsumerState<KycSelfieScreen> {
  CameraController? _ctl;
  bool _ready = false;

  @override
  void initState() { super.initState(); _init(); }
  Future<void> _init() async {
    final cams = await availableCameras();
    final front = cams.firstWhere((c) => c.lensDirection == CameraLensDirection.front, orElse: () => cams.first);
    _ctl = CameraController(front, ResolutionPreset.high, enableAudio: false);
    await _ctl!.initialize();
    if (!mounted) return; setState(() => _ready = true);
  }
  @override void dispose() { _ctl?.dispose(); super.dispose(); }

  Future<void> _capture() async {
    if (!_ready || _ctl == null) return;
    final pic = await _ctl!.takePicture();
    final box = Hive.box<KycDraft>('kyc_draft');
    final draft = box.get('current')!;
    draft.selfieLocalPath = pic.path;
    await box.put('current', draft);
    if (!mounted) return;
    context.go(Routes.onboardingKycReview);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(
        child: Stack(children: [
          if (_ready) Positioned.fill(child: CameraPreview(_ctl!)) else const Center(child: CircularProgressIndicator()),
          Positioned(
            bottom: 30, left: 0, right: 0,
            child: Center(child: ElevatedButton(
              onPressed: _ready ? _capture : null,
              style: ElevatedButton.styleFrom(shape: const CircleBorder(), padding: const EdgeInsets.all(20)),
              child: const Icon(Icons.camera, size: 32),
            )),
          ),
        ]),
      ),
    );
  }
}
```

- [ ] **Step 2: Create `apps/mobile/lib/features/kyc/data/cloudinary_uploader.dart`**

```dart
import 'package:dio/dio.dart';

class CloudinaryUploader {
  final Dio _dio = Dio();

  Future<String> upload({
    required String filePath,
    required String cloudName,
    required String apiKey,
    required String folder,
    required String publicId,
    required int timestamp,
    required String signature,
  }) async {
    final form = FormData.fromMap({
      'file': await MultipartFile.fromFile(filePath),
      'api_key': apiKey,
      'folder': folder,
      'public_id': publicId,
      'timestamp': timestamp,
      'signature': signature,
    });
    final res = await _dio.post(
      'https://api.cloudinary.com/v1_1/$cloudName/image/upload',
      data: form,
    );
    return res.data['secure_url'] as String;
  }
}
```

- [ ] **Step 3: Create `apps/mobile/lib/features/kyc/data/kyc_repository.dart`**

```dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';
import 'cloudinary_uploader.dart';

class KycRepository {
  final DioClient _dio;
  final CloudinaryUploader _uploader = CloudinaryUploader();
  KycRepository(this._dio);

  Future<String> uploadSlot({required String slot, required String publicId, required String filePath}) async {
    final sigRes = await _dio.raw.post(ApiEndpoints.kycSign, data: {'publicId': publicId, 'slot': slot});
    final d = sigRes.data;
    final url = await _uploader.upload(
      filePath: filePath,
      cloudName: d['cloudName'], apiKey: d['apiKey'],
      folder: d['folder'], publicId: d['publicId'],
      timestamp: d['timestamp'], signature: d['signature'],
    );
    return url;
  }

  Future<void> submit({
    required String docType,
    required String docFrontUrl,
    String? docBackUrl,
    required String selfieUrl,
  }) async {
    await _dio.raw.post(ApiEndpoints.kycSubmit, data: {
      'docType': docType,
      'docFrontUrl': docFrontUrl,
      if (docBackUrl != null) 'docBackUrl': docBackUrl,
      'selfieUrl': selfieUrl,
    });
  }
}

final kycRepositoryProvider = Provider((ref) => KycRepository(ref.watch(dioClientProvider)));
```

- [ ] **Step 4: Create `apps/mobile/lib/features/kyc/presentation/kyc_review_screen.dart`**

```dart
import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive/hive.dart';
import '../../../core/router/routes.dart';
import '../../auth/application/auth_controller.dart';
import '../../auth/domain/auth_state.dart';
import '../data/kyc_repository.dart';
import '../domain/kyc_draft.dart';

class KycReviewScreen extends ConsumerStatefulWidget {
  const KycReviewScreen({super.key});
  @override
  ConsumerState<KycReviewScreen> createState() => _State();
}

class _State extends ConsumerState<KycReviewScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() { _busy = true; _error = null; });
    final box = Hive.box<KycDraft>('kyc_draft');
    final draft = box.get('current');
    if (draft == null || draft.docFrontLocalPath == null || draft.selfieLocalPath == null) {
      setState(() { _error = 'Documents manquants'; _busy = false; });
      return;
    }
    try {
      final repo = ref.read(kycRepositoryProvider);
      final ts = DateTime.now().millisecondsSinceEpoch;
      final frontUrl = await repo.uploadSlot(slot: 'doc-front', publicId: 'doc-front-$ts', filePath: draft.docFrontLocalPath!);
      String? backUrl;
      if (draft.docBackLocalPath != null) {
        backUrl = await repo.uploadSlot(slot: 'doc-back', publicId: 'doc-back-$ts', filePath: draft.docBackLocalPath!);
      }
      final selfieUrl = await repo.uploadSlot(slot: 'selfie', publicId: 'selfie-$ts', filePath: draft.selfieLocalPath!);
      await repo.submit(
        docType: draft.docType,
        docFrontUrl: frontUrl, docBackUrl: backUrl, selfieUrl: selfieUrl,
      );
      await box.delete('current');
      if (!mounted) return;
      // Update auth state to submitted
      final auth = ref.read(authControllerProvider);
      if (auth is AuthAuthenticated) {
        ref.read(authControllerProvider.notifier).setAuthenticated(
          userId: auth.userId, firstName: auth.firstName, kycStatus: 'submitted', profileComplete: true,
        );
      }
      context.go(Routes.onboardingKycPending);
    } catch (e) {
      setState(() { _error = e.toString(); _busy = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final box = Hive.box<KycDraft>('kyc_draft');
    final draft = box.get('current');
    return Scaffold(
      appBar: AppBar(title: const Text('Vérifier les photos')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (draft?.docFrontLocalPath != null) ...[
              const Text('Document recto'), const SizedBox(height: 4),
              Image.file(File(draft!.docFrontLocalPath!), height: 180, fit: BoxFit.contain),
              const SizedBox(height: 12),
            ],
            if (draft?.docBackLocalPath != null) ...[
              const Text('Document verso'), const SizedBox(height: 4),
              Image.file(File(draft!.docBackLocalPath!), height: 180, fit: BoxFit.contain),
              const SizedBox(height: 12),
            ],
            if (draft?.selfieLocalPath != null) ...[
              const Text('Selfie'), const SizedBox(height: 4),
              Image.file(File(draft!.selfieLocalPath!), height: 200, fit: BoxFit.cover),
            ],
            if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_error!, style: const TextStyle(color: Colors.red))),
            const Spacer(),
            ElevatedButton(onPressed: _busy ? null : _submit, child: Text(_busy ? 'Envoi…' : 'Soumettre')),
          ]),
        ),
      ),
    );
  }
}
```

- [ ] **Step 5: Update `app_router.dart`** — wire `KycSelfieScreen()` and `KycReviewScreen()`.

- [ ] **Step 6: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): KYC selfie + review + Cloudinary upload + submit to backend"
```

---

## Task 10: KYC pending screen + status polling

**Files:**
- Create: `apps/mobile/lib/features/kyc/presentation/kyc_pending_screen.dart`
- Modify: `app_router.dart`

- [ ] **Step 1: Create `apps/mobile/lib/features/kyc/presentation/kyc_pending_screen.dart`**

```dart
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';
import '../../auth/application/auth_controller.dart';
import '../../auth/domain/auth_state.dart';

class KycPendingScreen extends ConsumerStatefulWidget {
  const KycPendingScreen({super.key});
  @override
  ConsumerState<KycPendingScreen> createState() => _State();
}

class _State extends ConsumerState<KycPendingScreen> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => _check());
  }

  @override
  void dispose() { _timer?.cancel(); super.dispose(); }

  Future<void> _check() async {
    try {
      final dio = ref.read(dioClientProvider);
      final res = await dio.raw.get(ApiEndpoints.me);
      final status = res.data['kycStatus'] as String?;
      if (status == 'approved' || status == 'rejected') {
        final auth = ref.read(authControllerProvider);
        if (auth is AuthAuthenticated) {
          ref.read(authControllerProvider.notifier).setAuthenticated(
            userId: auth.userId, firstName: auth.firstName, kycStatus: status!, profileComplete: true,
          );
        }
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
            const Icon(Icons.hourglass_top, size: 80),
            const SizedBox(height: 24),
            Text('Vérification en cours', style: Theme.of(context).textTheme.displayMedium),
            const SizedBox(height: 8),
            const Text('Un agent carPool examine ton dossier. Validation sous 24h. On t\'envoie une notification dès que c\'est validé.', textAlign: TextAlign.center),
          ]),
        ),
      ),
    );
  }
}
```

- [ ] **Step 2: Wire in `app_router.dart`** — `KycPendingScreen()`.

- [ ] **Step 3: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): KYC pending screen with status polling"
```

---

## Task 11: FCM integration + device token registration

**Files:**
- Create: `apps/mobile/lib/features/notifications/data/fcm_repository.dart`
- Create: `apps/mobile/lib/features/notifications/application/fcm_controller.dart`
- Modify: `apps/mobile/lib/app.dart` (initialize FCM on auth state change)

- [ ] **Step 1: Create `apps/mobile/lib/features/notifications/data/fcm_repository.dart`**

```dart
import 'dart:io' show Platform;
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';

class FcmRepository {
  final DioClient _dio;
  FcmRepository(this._dio);

  Future<String?> getToken() async {
    final fm = FirebaseMessaging.instance;
    if (Platform.isIOS) {
      await fm.requestPermission(alert: true, badge: true, sound: true);
    }
    return fm.getToken();
  }

  Future<void> registerWithBackend(String fcmToken) async {
    final platform = Platform.isAndroid ? 'android' : 'ios';
    await _dio.raw.post(ApiEndpoints.deviceToken, data: {'fcmToken': fcmToken, 'platform': platform});
  }
}

final fcmRepositoryProvider = Provider((ref) => FcmRepository(ref.watch(dioClientProvider)));
```

- [ ] **Step 2: Create `apps/mobile/lib/features/notifications/application/fcm_controller.dart`**

```dart
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../data/fcm_repository.dart';

final fcmInitProvider = FutureProvider<void>((ref) async {
  final repo = ref.watch(fcmRepositoryProvider);
  final token = await repo.getToken();
  if (token != null) {
    await repo.registerWithBackend(token);
  }
  FirebaseMessaging.instance.onTokenRefresh.listen((t) async {
    await repo.registerWithBackend(t);
  });
  FirebaseMessaging.onMessage.listen((msg) {
    // foreground notification handling — could show a snackbar via a global Scaffold key
    // Sprint 1 keeps this minimal; visible UX is the native push from background
  });
});
```

- [ ] **Step 3: Update `apps/mobile/lib/app.dart`** — trigger FCM init after authenticated

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/router/app_router.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/application/auth_controller.dart';
import 'features/auth/domain/auth_state.dart';
import 'features/notifications/application/fcm_controller.dart';

class CarpoolApp extends ConsumerWidget {
  const CarpoolApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    // Side-effect: when authenticated, ensure FCM token is registered
    ref.listen<AuthState>(authControllerProvider, (prev, next) {
      if (next is AuthAuthenticated) {
        ref.read(fcmInitProvider);
      }
    });
    return MaterialApp.router(
      title: 'carPool',
      theme: buildAppTheme(),
      routerConfig: router,
    );
  }
}
```

- [ ] **Step 4: Commit**

```bash
git add apps/mobile
git commit -m "feat(mobile): FCM token registration + foreground listener"
```

---

## Task 12: Flutter tests (widget + provider + integration)

**Files:**
- Create: `apps/mobile/test/widget/phone_input_screen_test.dart`
- Create: `apps/mobile/test/widget/otp_input_screen_test.dart`
- Create: `apps/mobile/test/providers/auth_controller_test.dart`
- Create: `apps/mobile/integration_test/auth_flow_test.dart`

- [ ] **Step 1: `phone_input_screen_test.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/auth/presentation/phone_input_screen.dart';

void main() {
  testWidgets('PhoneInputScreen renders label + button', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: MaterialApp(home: PhoneInputScreen())));
    expect(find.text('Bienvenue sur carPool'), findsOneWidget);
    expect(find.text('Recevoir le code'), findsOneWidget);
  });
}
```

- [ ] **Step 2: `otp_input_screen_test.dart`**

```dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/auth/application/auth_controller.dart';
import 'package:carpool_mobile/features/auth/domain/auth_state.dart';
import 'package:carpool_mobile/features/auth/presentation/otp_input_screen.dart';

void main() {
  testWidgets('OtpInputScreen displays the phone from AuthOtpSent state', (tester) async {
    final container = ProviderContainer(overrides: [
      authControllerProvider.overrideWith((ref) {
        final c = AuthController.fromTest();
        c.state = const AuthOtpSent(phone: '+22995123456', expiresIn: 300);
        return c;
      }),
    ]);
    await tester.pumpWidget(UncontrolledProviderScope(container: container, child: const MaterialApp(home: OtpInputScreen())));
    expect(find.textContaining('+22995123456'), findsOneWidget);
  });
}
```

Note: this requires an `AuthController.fromTest()` constructor (one that skips `_bootstrap()`). Add it:

```dart
// in auth_controller.dart
AuthController.fromTest() : _storage = _NullStorage(), super(const AuthUnauthenticated());

class _NullStorage extends SecureStorage {
  @override Future<String?> readAccessToken() async => null;
}
```

(Quick test helper.)

- [ ] **Step 3: `auth_controller_test.dart`**

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/auth/application/auth_controller.dart';
import 'package:carpool_mobile/features/auth/domain/auth_state.dart';

void main() {
  test('AuthController transitions Unauth → OtpSent → Authenticated', () {
    final c = AuthController.fromTest();
    expect(c.state, isA<AuthUnauthenticated>());
    c.setOtpSent('+22995123456', 300);
    expect(c.state, isA<AuthOtpSent>());
    c.setAuthenticated(userId: 'u', firstName: 'Wilfried', kycStatus: 'pending', profileComplete: true);
    expect(c.state, isA<AuthAuthenticated>());
  });
}
```

- [ ] **Step 4: `integration_test/auth_flow_test.dart`** (minimal — full E2E with mock backend is out of scope for Sprint 1; this stub verifies the launch flow renders)

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:carpool_mobile/main.dart' as app;

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets('App launches and shows phone input', (tester) async {
    app.main();
    await tester.pumpAndSettle(const Duration(seconds: 3));
    expect(find.text('Recevoir le code'), findsOneWidget);
  });
}
```

- [ ] **Step 5: Run tests**

```bash
cd apps/mobile && flutter test
```

Expected: 3 widget/provider tests pass. The integration test requires a connected device (`flutter test integration_test/`); run only on physical device or simulator.

- [ ] **Step 6: Commit**

```bash
git add apps/mobile
git commit -m "test(mobile): widget + provider tests + integration launch smoke"
```

---

## Acceptance criteria summary

- Flutter project bootstraps with Android + iOS configs and Firebase setup
- Theme tokens mirror `@carpool/design-tokens`
- GoRouter guards correctly redirect based on auth state + kycStatus
- Phone OTP flow works against apps/api (manual smoke test)
- Profile edit PATCH /users/me works
- KYC capture (front, optional back, selfie) saves to Hive draft, survives app restart
- Cloudinary signed direct upload from Flutter → returns URLs
- KYC submit posts to /kyc/submit and routes to pending screen
- Pending screen polls /users/me every 30s and reacts to status change
- FCM token registered with backend on auth and on refresh
- 3 unit/widget tests pass + 1 integration smoke test
- Android APK builds successfully via `flutter build apk --debug`

---

*Plan 4/5 — peut être exécuté en parallèle du Plan 3 (admin). Le Plan 5 (infra) vient en dernier pour orchestrer le déploiement complet.*
