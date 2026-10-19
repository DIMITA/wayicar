import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/profile/domain/profile_update.dart';
import 'package:wayicar/features/profile/presentation/screens/edit_profile_screen.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  setUpAll(registerFallbacks);

  late MockProfileRepository profile;

  setUp(() {
    profile = MockProfileRepository();
    when(() => profile.cachedUser()).thenReturn(null);
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
  });

  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const EditProfileScreen(),
        signedIn: true,
        overrides: [profileRepositoryProvider.overrideWithValue(profile)],
      );

  Finder field(String label) => find.descendant(
        of: find.ancestor(of: find.text(label), matching: find.byType(Column)).first,
        matching: find.byType(TextField),
      );

  Finder saveButton() => find.widgetWithText(FilledButton, 'Enregistrer');

  testWidgets('is prefilled with the current profile', (tester) async {
    await pump(tester);

    expect(find.text('Awa'), findsOneWidget);
    expect(find.text('Diallo'), findsOneWidget);
    expect(find.text('12/03/1994'), findsOneWidget);
    expect(find.text('Cotonou'), findsOneWidget);
  });

  testWidgets('sends only the changed fields', (tester) async {
    when(() => profile.updateMe(any())).thenAnswer((_) async => Success(sampleUser()));
    await pump(tester);

    await tester.enterText(field('Ville'), 'Porto-Novo');
    await tester.pump();
    await tester.ensureVisible(saveButton());
    await tester.tap(saveButton());
    await tester.pumpAndSettle();

    final update = verify(() => profile.updateMe(captureAny())).captured.single as ProfileUpdate;
    expect(update.toJson(), {'city': 'Porto-Novo'});
    expect(find.text('Profil mis à jour.'), findsOneWidget);
  });

  testWidgets('rejects an invalid secondary phone', (tester) async {
    await pump(tester);

    await tester.enterText(field('Téléphone secondaire (facultatif)'), '12');
    await tester.pump();
    await tester.ensureVisible(saveButton());
    await tester.tap(saveButton());
    await tester.pump();

    expect(find.text(PhoneNumberValidator.invalidMessage), findsOneWidget);
    verifyNever(() => profile.updateMe(any()));
  });

  testWidgets('shows the API error', (tester) async {
    when(() => profile.updateMe(any())).thenAnswer((_) async => const Failure(
          AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage),
        ));
    await pump(tester);

    await tester.enterText(field('Adresse'), 'Rue 14');
    await tester.pump();
    await tester.ensureVisible(saveButton());
    await tester.tap(saveButton());
    await tester.pumpAndSettle();

    expect(find.text(AppFailure.networkMessage), findsOneWidget);
  });

  testWidgets('picks the birth date in a French calendar', (tester) async {
    await pump(tester);

    await tester.tap(find.text('12/03/1994'));
    await tester.pumpAndSettle();

    expect(find.byType(DatePickerDialog), findsOneWidget);
    expect(find.text('mars 1994'), findsOneWidget);
  });
}
