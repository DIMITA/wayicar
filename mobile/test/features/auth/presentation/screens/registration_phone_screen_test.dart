import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/phone_number_validator.dart';
import 'package:wayicar/features/auth/data/auth_providers.dart';
import 'package:wayicar/features/auth/presentation/screens/registration_phone_screen.dart';

import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';

void main() {
  late MockAuthRepository auth;

  setUp(() => auth = MockAuthRepository());

  Future<void> pump(WidgetTester tester) => pumpScreen(
        tester,
        const RegistrationPhoneScreen(),
        overrides: [authRepositoryProvider.overrideWithValue(auth)],
        stubs: [AppRoutes.registerCode],
      );

  Finder sendButton() => find.widgetWithText(FilledButton, 'Recevoir le code par SMS');

  testWidgets('matches the Figma copy and disables the button while empty', (tester) async {
    await pump(tester);

    expect(find.text('Quel est votre numéro ?'), findsOneWidget);
    expect(find.text('Numéro béninois à 10 chiffres, commençant par 01.'), findsOneWidget);
    expect(tester.widget<FilledButton>(sendButton()).onPressed, isNull);

    await tester.enterText(find.byType(TextField), '0197123456');
    await tester.pump();
    expect(tester.widget<FilledButton>(sendButton()).onPressed, isNotNull);
  });

  testWidgets('rejects an invalid number without calling the API', (tester) async {
    await pump(tester);

    await tester.enterText(find.byType(TextField), '12');
    await tester.pump();
    await tester.tap(sendButton());
    await tester.pump();

    expect(find.text(PhoneNumberValidator.invalidMessage), findsOneWidget);
    verifyNever(() => auth.startRegistration(any()));
  });

  testWidgets('sends the code then opens the code step', (tester) async {
    when(() => auth.startRegistration(any()))
        .thenAnswer((_) async => const Success(Duration(minutes: 5)));
    await pump(tester);

    await tester.enterText(find.byType(TextField), '01 97 12 34 56');
    await tester.pump();
    await tester.tap(sendButton());
    await tester.pumpAndSettle();

    verify(() => auth.startRegistration('+2290197123456')).called(1);
    expect(find.text(stubFor(AppRoutes.registerCode)), findsOneWidget);
  });

  testWidgets('shows the API error', (tester) async {
    when(() => auth.startRegistration(any())).thenAnswer((_) async => const Failure(
          AppFailure(code: 'PHONE_ALREADY_USED', message: 'Ce numéro est déjà utilisé.'),
        ));
    await pump(tester);

    await tester.enterText(find.byType(TextField), '0197123456');
    await tester.pump();
    await tester.tap(sendButton());
    await tester.pumpAndSettle();

    expect(find.text('Ce numéro est déjà utilisé.'), findsOneWidget);
    expect(find.text(stubFor(AppRoutes.registerCode)), findsNothing);
  });

  testWidgets('explains a network failure', (tester) async {
    when(() => auth.startRegistration(any())).thenAnswer((_) async => const Failure(
          AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage),
        ));
    await pump(tester);

    await tester.enterText(find.byType(TextField), '0197123456');
    await tester.pump();
    await tester.tap(sendButton());
    await tester.pumpAndSettle();

    expect(find.text(AppFailure.networkMessage), findsOneWidget);
  });
}

