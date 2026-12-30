import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/session_controller.dart';
import 'package:wayicar/features/payments/data/payments_local_store.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/payments/presentation/last_operator_controller.dart';
import 'package:wayicar/features/profile/data/photo_picker.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/profile/presentation/screens/profile_screen.dart';
import 'package:wayicar/features/profile/presentation/widgets/profile_avatar.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';
import '../../../payments/payment_fakes.dart';

const _offline = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

void main() {
  setUpAll(registerFallbacks);

  late MockProfileRepository profile;
  late MockAuthRepository auth;
  late FakePhotoPicker picker;
  late InMemoryOfflineCopyStore payments;

  setUp(() {
    profile = MockProfileRepository();
    auth = MockAuthRepository();
    picker = FakePhotoPicker();
    payments = InMemoryOfflineCopyStore();
    when(() => profile.cachedUser()).thenReturn(null);
    when(() => auth.logout()).thenAnswer((_) async {});
  });

  Future<void> pump(WidgetTester tester, {AppUser? user}) async {
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(user ?? sampleUser()));
    await pumpScreen(
      tester,
      const ProfileScreen(),
      signedIn: true,
      overrides: [
        profileRepositoryProvider.overrideWithValue(profile),
        authRepositoryProvider.overrideWithValue(auth),
        photoPickerProvider.overrideWithValue(picker),
        paymentsLocalStoreProvider.overrideWithValue(payments),
      ],
      stubs: [
        AppRoutes.profileEdit,
        AppRoutes.profileEmail,
        AppRoutes.settings,
        AppRoutes.kyc,
        AppRoutes.payments,
        AppRoutes.myReviews,
        AppRoutes.disputes,
      ],
    );
  }

  testWidgets('shows the identity, completeness and KYC status (Figma 14)', (tester) async {
    await pump(tester);

    expect(find.text('AD'), findsOneWidget);
    expect(find.text('Awa D.'), findsOneWidget);
    expect(find.text('Identité non vérifiée · membre depuis 2026'), findsOneWidget);
    await tester.scrollUntilVisible(find.textContaining('Profil complété'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('Profil complété à 60 %'), findsOneWidget);
  });

  testWidgets('shows a verified identity', (tester) async {
    await pump(tester, user: sampleUser(kycStatus: 'VERIFIED'));

    expect(find.textContaining('Identité vérifiée'), findsOneWidget);
  });

  testWidgets('lets a driver become an owner', (tester) async {
    when(() => profile.addRole(any()))
        .thenAnswer((_) async => Success(sampleUser(roles: ['DRIVER', 'OWNER'])));
    await pump(tester);

    await tester.tap(find.text('Rentabilisez votre véhicule'));
    await tester.pumpAndSettle();

    verify(() => profile.addRole(UserRole.owner)).called(1);
    expect(find.text('Rentabilisez votre véhicule'), findsNothing);
    expect(find.text('Vous êtes maintenant propriétaire.'), findsOneWidget);
  });

  testWidgets('names the operator of the last payment', (tester) async {
    await payments.write('u1', LastOperatorController.cacheKey, PaymentOperator.wave.toJson(), DateTime(2026, 10, 20));
    await pump(tester);

    expect(find.text('Wave'), findsOneWidget);
  });

  testWidgets('hides the owner card for owners', (tester) async {
    await pump(tester, user: sampleUser(roles: ['OWNER']));

    expect(find.text('Rentabilisez votre véhicule'), findsNothing);
  });

  testWidgets('shows an error with retry when the profile cannot load', (tester) async {
    when(() => profile.fetchMe()).thenAnswer((_) async => const Failure(_offline));
    await pumpScreen(
      tester,
      const ProfileScreen(),
      signedIn: true,
      overrides: [
        profileRepositoryProvider.overrideWithValue(profile),
        paymentsLocalStoreProvider.overrideWithValue(payments),
      ],
    );

    expect(find.text(AppFailure.networkMessage), findsOneWidget);
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(find.text('Awa D.'), findsOneWidget);
  });

  testWidgets('shows the cached profile offline', (tester) async {
    when(() => profile.cachedUser()).thenReturn(sampleUser());
    when(() => profile.fetchMe()).thenAnswer((_) async => const Failure(_offline));
    await pumpScreen(
      tester,
      const ProfileScreen(),
      signedIn: true,
      online: false,
      overrides: [
        profileRepositoryProvider.overrideWithValue(profile),
        paymentsLocalStoreProvider.overrideWithValue(payments),
      ],
    );

    expect(find.text('Awa D.'), findsOneWidget);
  });

  testWidgets('opens the profile sections', (tester) async {
    await pump(tester);

    await tester.scrollUntilVisible(find.text('Informations personnelles'), 200, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Informations personnelles'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.profileEdit)), findsOneWidget);
  });

  testWidgets('opens the identity verification with its status', (tester) async {
    await pump(tester, user: sampleUser(kycStatus: 'INFO_REQUIRED'));

    expect(find.text('Compléments demandés'), findsOneWidget);
    await tester.ensureVisible(find.text('Vérification d’identité'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Vérification d’identité'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.kyc)), findsOneWidget);
  });

  testWidgets('opens the email and settings sections', (tester) async {
    await pump(tester);

    await tester.scrollUntilVisible(find.text('Adresse e-mail'), 200, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Adresse e-mail'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.profileEmail)), findsOneWidget);
  });

  testWidgets('shows the profile figures and opens the reviews (Figma 14)', (tester) async {
    await pump(tester);

    expect(find.text('note moyenne'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Avis et réputation'), 200, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Avis et réputation'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.myReviews)), findsOneWidget);
  });

  testWidgets('opens the disputes (ECR-16)', (tester) async {
    await pump(tester);

    await tester.scrollUntilVisible(find.text('Litiges'), 200, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Litiges'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.disputes)), findsOneWidget);
  });

  testWidgets('opens the settings', (tester) async {
    await pump(tester);

    await tester.scrollUntilVisible(find.text('Paramètres'), 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text('Paramètres'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Paramètres'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.settings)), findsOneWidget);
  });

  testWidgets('logs out after confirmation', (tester) async {
    await pump(tester);

    await tester.scrollUntilVisible(find.text('Se déconnecter'), 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text('Se déconnecter'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Se déconnecter'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Se déconnecter'));
    await tester.pumpAndSettle();

    verify(() => auth.logout()).called(1);
    final container = ProviderScope.containerOf(tester.element(find.byType(ProfileScreen)));
    expect(container.read(sessionControllerProvider), SessionStatus.unauthenticated);
  });

  testWidgets('rejects a photo above 5 MB without uploading it', (tester) async {
    picker.photo = PickedPhoto(bytes: Uint8List(6 * 1024 * 1024), fileName: 'photo.jpg');
    await pump(tester);

    await tester.tap(find.byType(ProfileAvatar));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Choisir dans la galerie'));
    await tester.pumpAndSettle();

    expect(picker.lastSource, PhotoSource.gallery);
    expect(find.text('Cette photo dépasse 5 Mo. Choisissez une image plus légère.'), findsOneWidget);
    verifyNever(() => profile.uploadPhoto(bytes: any(named: 'bytes'), fileName: any(named: 'fileName')));
  });

  testWidgets('uploads a valid photo', (tester) async {
    picker.photo = PickedPhoto(bytes: Uint8List(1024), fileName: 'photo.png');
    when(() => profile.uploadPhoto(bytes: any(named: 'bytes'), fileName: any(named: 'fileName')))
        .thenAnswer((_) async => Success(sampleUser()));
    await pump(tester);

    await tester.tap(find.byType(ProfileAvatar));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Prendre une photo'));
    await tester.pumpAndSettle();

    verify(() => profile.uploadPhoto(bytes: any(named: 'bytes'), fileName: 'photo.png')).called(1);
    expect(find.text('Photo de profil mise à jour.'), findsOneWidget);
  });

  testWidgets('« Moyens de paiement » opens the payments (MFC-06)', (tester) async {
    await pump(tester);

    final row = find.text('Moyens de paiement');
    await tester.ensureVisible(row);
    await tester.pumpAndSettle();
    await tester.tap(row);
    await tester.pumpAndSettle();

    expect(find.text(stubFor(AppRoutes.payments)), findsOneWidget);
  });
}
