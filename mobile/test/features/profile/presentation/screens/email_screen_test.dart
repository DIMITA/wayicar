import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/profile/presentation/screens/email_screen.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  late MockProfileRepository profile;

  setUp(() {
    profile = MockProfileRepository();
    when(() => profile.cachedUser()).thenReturn(null);
  });

  Future<void> pump(WidgetTester tester, AppUser user) async {
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(user));
    await pumpScreen(
      tester,
      const EmailScreen(),
      signedIn: true,
      overrides: [profileRepositoryProvider.overrideWithValue(profile)],
    );
  }

  Finder newEmailField() => find.byType(TextField).last;
  Finder sendCodeButton() => find.widgetWithText(FilledButton, 'Recevoir un code');

  testWidgets('shows the verified address', (tester) async {
    await pump(tester, sampleUser());

    expect(find.text('awa@example.com'), findsOneWidget);
    expect(find.text('Vérifiée'), findsOneWidget);
  });

  testWidgets('changes the address with a code', (tester) async {
    when(() => profile.requestEmailChange(any())).thenAnswer((_) async => const Success(null));
    when(() => profile.confirmEmail(any())).thenAnswer((_) async => Success(sampleUser()));
    await pump(tester, sampleUser());

    await tester.enterText(newEmailField(), 'New@Example.com');
    await tester.pump();
    await tester.tap(sendCodeButton());
    await tester.pumpAndSettle();

    verify(() => profile.requestEmailChange('new@example.com')).called(1);
    expect(find.text('Un code a été envoyé à new@example.com. Saisissez-le ci-dessous.'), findsOneWidget);

    await tester.enterText(find.byType(TextField).first, '123456');
    await tester.pumpAndSettle();

    verify(() => profile.confirmEmail('123456')).called(1);
    expect(find.text('Adresse e-mail confirmée.'), findsOneWidget);
  });

  testWidgets('validates the new address', (tester) async {
    await pump(tester, sampleUser());

    await tester.enterText(newEmailField(), 'pas-une-adresse');
    await tester.pump();
    await tester.tap(sendCodeButton());
    await tester.pump();

    expect(find.text('Cette adresse e-mail n’est pas valide.'), findsOneWidget);
    verifyNever(() => profile.requestEmailChange(any()));
  });

  testWidgets('shows an address already in use', (tester) async {
    when(() => profile.requestEmailChange(any())).thenAnswer((_) async => const Failure(
          AppFailure(code: 'EMAIL_ALREADY_USED', message: 'Cette adresse e-mail est déjà utilisée.'),
        ));
    await pump(tester, sampleUser());

    await tester.enterText(newEmailField(), 'pris@example.com');
    await tester.pump();
    await tester.tap(sendCodeButton());
    await tester.pumpAndSettle();

    expect(find.text('Cette adresse e-mail est déjà utilisée.'), findsOneWidget);
  });

  testWidgets('verifies an unverified address', (tester) async {
    when(() => profile.sendEmailVerification()).thenAnswer((_) async => const Success(null));
    await pump(tester, sampleUser(emailVerified: false));

    expect(find.text('Non vérifiée'), findsOneWidget);
    await tester.tap(find.widgetWithText(OutlinedButton, 'Vérifier mon adresse'));
    await tester.pumpAndSettle();

    verify(() => profile.sendEmailVerification()).called(1);
    expect(find.text('Un code a été envoyé à awa@example.com. Saisissez-le ci-dessous.'), findsOneWidget);
  });

  testWidgets('resumes a pending change', (tester) async {
    await pump(tester, sampleUser(pendingEmail: 'new@example.com'));

    expect(find.text('Un code a été envoyé à new@example.com. Saisissez-le ci-dessous.'), findsOneWidget);
  });
}
