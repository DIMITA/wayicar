import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:image_picker/image_picker.dart';
import 'package:carpool_mobile/app.dart';
import 'package:carpool_mobile/features/auth/application/auth_controller.dart';
import 'package:carpool_mobile/features/profile/data/profile_photo_picker.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';

class _MockRepo extends Mock implements UsersRepository {}
class _MockPicker extends Mock implements ProfilePhotoPicker {}

UserMe _user({
  String? firstName,
  String? lastName,
  String? photoUrl,
  String? city,
  String? role,
}) {
  final complete = firstName != null &&
      lastName != null &&
      photoUrl != null &&
      city != null &&
      role != null;
  return UserMe(
    id: 'u1',
    phone: '+221700000000',
    kycStatus: 'pending',
    locale: 'fr',
    firstName: firstName,
    lastName: lastName,
    photoUrl: photoUrl,
    city: city,
    role: role,
    profileComplete: complete,
  );
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  setUpAll(() => registerFallbackValue(ImageSource.gallery));

  testWidgets(
    'Wizard happy path identity → photo → location+role → exits wizard',
    (tester) async {
      final repo = _MockRepo();
      final picker = _MockPicker();
      var current = _user();

      // Simulate server persistence: each updateProfile advances in-memory state.
      when(() => repo.getMe()).thenAnswer((_) async => current);
      when(() => repo.updateProfile(any())).thenAnswer((invocation) async {
        final patch =
            invocation.positionalArguments.first as Map<String, dynamic>;
        current = _user(
          firstName: (patch['firstName'] as String?) ?? current.firstName,
          lastName: (patch['lastName'] as String?) ?? current.lastName,
          photoUrl: (patch['photoUrl'] as String?) ?? current.photoUrl,
          city: (patch['city'] as String?) ?? current.city,
          role: (patch['role'] as String?) ?? current.role,
        );
        return current;
      });
      when(() => picker.pickAndUpload(source: any(named: 'source')))
          .thenAnswer((_) async => 'https://cdn.example/me.jpg');

      await tester.pumpWidget(ProviderScope(
        overrides: [
          usersRepositoryProvider.overrideWithValue(repo),
          profilePhotoPickerProvider.overrideWithValue(picker),
          authControllerProvider.overrideWith((ref) {
            return AuthController.fromTest()
              ..setAuthenticated(
                userId: 'u1',
                firstName: null,
                kycStatus: 'pending',
                profileComplete: false,
              );
          }),
        ],
        child: const CarpoolApp(),
      ));
      await tester.pumpAndSettle();

      // ── Step 1 — Identity ──────────────────────────────────────────────────
      expect(find.text("Comment t'appelles-tu ?"), findsOneWidget);

      await tester.enterText(
          find.byKey(const Key('first-name-field')), 'Wilfried');
      await tester.pump(); // flush onChanged → setState (updates canContinue)
      await tester.enterText(
          find.byKey(const Key('last-name-field')), 'Houedanou');
      await tester.pump(); // flush onChanged → setState

      // Continuer is now enabled — tap it.
      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      await tester.pumpAndSettle(); // extra settle for GoRouter redirect

      // ── Step 2 — Photo ────────────────────────────────────────────────────
      expect(find.text('Ajoute ta photo'), findsOneWidget);

      await tester.tap(find.byKey(const Key('avatar-placeholder')));
      await tester.pumpAndSettle(); // bottom sheet opens

      await tester.tap(find.byKey(const Key('source-gallery')));
      await tester.pumpAndSettle(); // picker mock returns URL instantly
      await tester.pumpAndSettle(); // updateProfile + ref.invalidate → router navigates to step 3
      // Note: _pick() calls ref.invalidate(currentUserProvider) after upload,
      // which triggers the router guard to advance to step 3 directly.
      // The "Continuer" button is only needed when revisiting a completed step.

      // ── Step 3 — Location + Role ──────────────────────────────────────────
      expect(find.text('Où es-tu et que cherches-tu ?'), findsOneWidget);

      // GOOGLE_PLACES_API_KEY is empty in test env → CityPicker renders plain
      // TextField with key 'city-text-field'.
      await tester.enterText(find.byKey(const Key('city-text-field')), 'Dakar');
      await tester.pump(); // onChanged fires _select → setState
      await tester.pump(); // extra frame for CityPicker GPS timeout to settle

      await tester.tap(find.byKey(const Key('role-card-guest')));
      await tester.pump();
      await tester.pump();

      final finishBtn = find.text('Terminer');
      await tester.ensureVisible(finishBtn);
      await tester.tap(finishBtn);
      await tester.pumpAndSettle();
      await tester.pumpAndSettle(); // extra settle for GoRouter redirect

      // ── Assert: wizard exited ─────────────────────────────────────────────
      // After the final PATCH the router resolves profileComplete → true and
      // kycStatus = 'pending' → navigates to KycIntroScreen (or home if
      // SKIP_KYC=true). Either way, step 3 title is gone.
      expect(find.text('Où es-tu et que cherches-tu ?'), findsNothing);
    },
  );
}
