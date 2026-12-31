import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/config/public_config.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/payments/presentation/screens/earnings_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/payout_account_screen.dart';
import 'package:wayicar/shared/data/cached.dart';
import 'package:wayicar/shared/models/sms_code_ticket.dart';
import 'package:wayicar/shared/widgets/otp_input.dart';

import '../../../../helpers/pump_app.dart';
import '../../../bookings/booking_fakes.dart';
import '../../../bookings/booking_screen_harness.dart';
import '../../payment_fakes.dart';
import '../../payment_fixtures.dart';
import '../../payment_screen_harness.dart';

void main() {
  setUpAll(registerPaymentFallbacks);

  late PaymentHarness harness;

  setUp(() => harness = PaymentHarness());

  group('earnings', () {
    testWidgets('shows what is available and what each booking waits for', (tester) async {
      harness.showEarnings(
        overviewJson(available: 40000, pending: 12500, earnings: [
          {'bookingId': 'b1', 'reference': 'WC-1', 'balance': 40000, 'wait': null},
          {'bookingId': 'b2', 'reference': 'WC-2', 'balance': 12500, 'wait': 'DISPUTE_OPEN'},
        ]),
        [payoutJson()],
      );
      await harness.pump(tester, const EarningsScreen());

      expect(find.text(formatFcfa(40000)), findsWidgets);
      expect(find.textContaining('${formatFcfa(12500)} suivront'), findsOneWidget);
      expect(find.text('+${formatFcfa(12500)}'), findsOneWidget);
      expect(find.text('Litige en cours'), findsOneWidget);
      expect(find.text('Prêt à être versé'), findsOneWidget);
      expect(find.text('À venir'), findsOneWidget);
      await scrollTo(tester, find.text('Versé'));
      expect(find.textContaining('MTN Mobile Money, '), findsOneWidget);
    });

    testWidgets('a held payout explains why and leads to the fix', (tester) async {
      harness.showEarnings(
        overviewJson(
          blockers: ['PAYOUT_ACCOUNT_MISSING'],
          openPayout: payoutJson(status: 'HELD', state: 'PENDING', blockers: ['PAYOUT_ACCOUNT_MISSING']),
        ),
        [payoutJson(status: 'HELD', state: 'PENDING', blockers: ['PAYOUT_ACCOUNT_MISSING'])],
      );
      await harness.pump(tester, const EarningsScreen(), stubs: [AppRoutes.payoutAccount]);

      expect(find.textContaining('Coordonnées de versement manquantes'), findsWidgets);
      await tapVisible(tester, find.text('Renseigner mes coordonnées'));
      expect(find.text(stubFor(AppRoutes.payoutAccount)), findsOneWidget);
    });

    testWidgets('a failed payout says what to check', (tester) async {
      harness.showEarnings(overviewJson(), [
        payoutJson(status: 'FAILED', state: 'FAILED', failureReason: 'Compte Mobile Money indisponible.'),
      ]);
      await harness.pump(tester, const EarningsScreen());

      await scrollTo(tester, find.text('Échoué'));
      expect(find.textContaining('Compte Mobile Money indisponible.'), findsOneWidget);
      expect(find.textContaining('un nouvel essai part après leur modification'), findsOneWidget);
    });
  });

  group('payout account', () {
    const ticket = SmsCodeTicket(expiresIn: Duration(minutes: 10), phoneMasked: '+229 01 ** ** 99 99');

    Future<void> fill(WidgetTester tester, {String phone = '01 97 00 00 02', String name = 'Koffi Mensah'}) async {
      await tester.enterText(find.byType(TextField).at(0), phone);
      await tester.enterText(find.byType(TextField).at(1), name);
      await tester.pumpAndSettle();
    }

    void answerCode([Result<SmsCodeTicket> result = const Success(ticket)]) => when(
      () => harness.repository.requestPayoutAccountCode(operator: any(named: 'operator'), phone: any(named: 'phone')),
    ).thenAnswer((_) async => result);

    void answerSave(Result<PayoutAccount> result) =>
        when(() => harness.repository.savePayoutAccount(any())).thenAnswer((_) async => result);

    /// Fills the form, confirms the new number and waits for the code.
    Future<void> askCode(WidgetTester tester) async {
      await fill(tester);
      await tapVisible(tester, find.text('Recevoir le code de confirmation'));
      await tester.tap(find.widgetWithText(FilledButton, 'Confirmer'));
      await tester.pumpAndSettle();
    }

    Future<void> typeCode(WidgetTester tester, String code) async {
      await tester.enterText(find.descendant(of: find.byType(OtpInput), matching: find.byType(TextField)), code);
      await tester.pumpAndSettle();
    }

    AppFailure failure(String code, String message, {int status = 400, Map<String, dynamic>? details}) =>
        AppFailure(code: code, message: message, statusCode: status, details: details);

    testWidgets('a new number is confirmed, checked by a code sent to the account phone, then saved', (tester) async {
      harness.showPayoutAccount(null);
      answerCode();
      answerSave(Success(PayoutAccount.fromJson(payoutAccountJson(operator: 'MOOV'))));
      when(() => harness.repository.payoutOverview())
          .thenAnswer((_) async => Success(PayoutOverview.fromJson(overviewJson())));
      await harness.pump(tester, const PayoutAccountScreen());

      expect(find.textContaining('Aucune coordonnée de versement'), findsOneWidget);
      await tester.tap(find.text('Moov Money'));
      await fill(tester);
      await tapVisible(tester, find.text('Recevoir le code de confirmation'));

      expect(find.textContaining('+229 01 ** ** 00 02'), findsOneWidget);
      expect(find.textContaining('notification de sécurité'), findsOneWidget);
      verifyNever(() => harness.repository.requestPayoutAccountCode(operator: any(named: 'operator'), phone: any(named: 'phone')));

      await tester.tap(find.widgetWithText(FilledButton, 'Confirmer'));
      await tester.pumpAndSettle();

      verify(() => harness.repository.requestPayoutAccountCode(operator: 'MOOV', phone: '+2290197000002')).called(1);
      expect(find.textContaining('+229 01 ** ** 99 99'), findsOneWidget);
      verifyNever(() => harness.repository.savePayoutAccount(any()));

      await typeCode(tester, '123456');
      await tapVisible(tester, find.text('Enregistrer les coordonnées'));

      final input = verify(() => harness.repository.savePayoutAccount(captureAny())).captured.single as PayoutAccountInput;
      expect([input.operator, input.phone, input.holderName, input.code], ['MOOV', '+2290197000002', 'Koffi Mensah', '123456']);
      expect(find.text('Coordonnées de versement enregistrées.'), findsOneWidget);
      expect(find.text('Moov Money'), findsOneWidget);
    });

    testWidgets('offers the operators of the API', (tester) async {
      harness.showPayoutAccount(null);
      when(() => harness.repository.operators())
          .thenAnswer((_) async => const Success([PaymentOperator('WAVE', 'Wave'), PaymentOperator.mtn]));
      answerCode();
      await harness.pump(tester, const PayoutAccountScreen());

      expect(find.text('Moov Money'), findsNothing);
      await tester.tap(find.text('Wave'));
      await askCode(tester);

      verify(() => harness.repository.requestPayoutAccountCode(operator: 'WAVE', phone: '+2290197000002')).called(1);
    });

    testWidgets('a bank account is credited by its IBAN, once the administration allows it', (tester) async {
      harness
        ..showPayoutAccount(null)
        ..extraOverrides = [publicConfigProvider.overrideWithValue(const PublicConfig(features: {'bankPayouts': true}))];
      answerCode();
      await harness.pump(tester, const PayoutAccountScreen());

      await tester.tap(find.text('Virement bancaire'));
      await tester.pumpAndSettle();
      expect(find.text('Numéro Mobile Money'), findsNothing);
      await fill(tester, phone: 'FR76 3000 6000 0112 3456 7890 188');
      await tapVisible(tester, find.text('Recevoir le code de confirmation'));
      expect(find.textContaining('IBAN n’est pas valide'), findsOneWidget);

      await fill(tester, phone: 'fr76 3000 6000 0112 3456 7890 189');
      await tapVisible(tester, find.text('Recevoir le code de confirmation'));
      expect(find.textContaining('FR76 •••• 0189'), findsOneWidget);
      await tester.tap(find.widgetWithText(FilledButton, 'Confirmer'));
      await tester.pumpAndSettle();

      verify(() => harness.repository.requestPayoutAccountCode(operator: 'BANK', phone: 'FR7630006000011234567890189')).called(1);
      expect(find.text('Modifier l’IBAN'), findsOneWidget);
    });

    testWidgets('no bank account while the administration keeps it closed', (tester) async {
      harness.showPayoutAccount(null);
      await harness.pump(tester, const PayoutAccountScreen());
      expect(find.text('Virement bancaire'), findsNothing);
    });

    testWidgets('cancelling the confirmation sends nothing', (tester) async {
      harness.showPayoutAccount(null);
      await harness.pump(tester, const PayoutAccountScreen());

      await fill(tester);
      await tapVisible(tester, find.text('Recevoir le code de confirmation'));
      await tester.tap(find.text('Annuler'));
      await tester.pumpAndSettle();

      verifyNever(() => harness.repository.requestPayoutAccountCode(operator: any(named: 'operator'), phone: any(named: 'phone')));
    });

    testWidgets('an invalid number or name is refused before any dialog', (tester) async {
      harness.showPayoutAccount(null);
      await harness.pump(tester, const PayoutAccountScreen());

      await fill(tester, phone: '12', name: ' ');
      await tapVisible(tester, find.text('Recevoir le code de confirmation'));

      expect(find.byType(AlertDialog), findsNothing);
      expect(find.text('Ce numéro de mobile n’est pas valide.'), findsOneWidget);
      expect(find.text('Indiquez le nom du titulaire du compte.'), findsOneWidget);
    });

    testWidgets('the current number is shown masked, then changed', (tester) async {
      harness.showPayoutAccount(payoutAccountJson());
      await harness.pump(tester, const PayoutAccountScreen());

      expect(find.text('+229 01 ** ** 00 02'), findsOneWidget);
      expect(find.text('Koffi Mensah'), findsOneWidget);
      expect(find.text('MTN Mobile Money'), findsOneWidget);
      expect(find.text('Numéro Mobile Money'), findsNothing);

      await tapVisible(tester, find.text('Modifier les coordonnées'));
      expect(find.text('Numéro Mobile Money'), findsOneWidget);
    });

    testWidgets('a refused number is shown under the form, no code is sent', (tester) async {
      harness.showPayoutAccount(null);
      answerCode(Failure(failure('PAYMENT_OPERATOR_UNSUPPORTED', 'Cet opérateur n’est pas proposé.', status: 422)));
      await harness.pump(tester, const PayoutAccountScreen());

      await askCode(tester);

      expect(find.text('Cet opérateur n’est pas proposé.'), findsOneWidget);
      expect(find.byType(OtpInput), findsNothing);
    });

    testWidgets('an account without verified phone cannot receive the code', (tester) async {
      harness.showPayoutAccount(null);
      answerCode(Failure(failure(
        'PAYOUT_ACCOUNT_PHONE_UNVERIFIED',
        'Votre compte n’a pas de numéro vérifié pour recevoir le code.',
        status: 409,
      )));
      await harness.pump(tester, const PayoutAccountScreen());

      await askCode(tester);

      expect(find.textContaining('Votre compte n’a pas de numéro vérifié'), findsOneWidget);
      expect(find.textContaining('support'), findsWidgets);
      expect(find.byType(OtpInput), findsNothing);
    });

    testWidgets('too many codes: says how long to wait', (tester) async {
      harness.showPayoutAccount(null);
      answerCode(Failure(failure('OTP_RATE_LIMITED', 'Trop de codes demandés.', status: 429, details: {'retryAfterSeconds': 30})));
      await harness.pump(tester, const PayoutAccountScreen());

      await askCode(tester);

      expect(find.text('Trop de codes demandés. Nouvel envoi possible dans 30 s.'), findsOneWidget);
    });

    testWidgets('a wrong code is shown under the code, which stays to retype', (tester) async {
      harness.showPayoutAccount(null);
      answerCode();
      answerSave(Failure(failure('OTP_INVALID', 'Code incorrect.')));
      await harness.pump(tester, const PayoutAccountScreen());

      await askCode(tester);
      await typeCode(tester, '000000');
      await tapVisible(tester, find.text('Enregistrer les coordonnées'));

      expect(find.text('Code incorrect.'), findsOneWidget);
      expect(find.byType(OtpInput), findsOneWidget);
    });

    testWidgets('an expired code asks for a new one', (tester) async {
      harness.showPayoutAccount(null);
      answerCode();
      answerSave(Failure(failure('OTP_EXPIRED', 'Ce code a expiré. Demandez-en un nouveau.')));
      await harness.pump(tester, const PayoutAccountScreen());

      await askCode(tester);
      await typeCode(tester, '123456');
      await tapVisible(tester, find.text('Enregistrer les coordonnées'));

      expect(find.text('Ce code a expiré. Demandez-en un nouveau.'), findsOneWidget);
      expect(find.byType(OtpInput), findsNothing);
      expect(find.text('Recevoir le code de confirmation'), findsOneWidget);
    });

    testWidgets('changing the number drops the code: it only fits the number it was asked for', (tester) async {
      harness.showPayoutAccount(null);
      answerCode();
      await harness.pump(tester, const PayoutAccountScreen());

      await askCode(tester);
      expect(find.byType(OtpInput), findsOneWidget);
      await tapVisible(tester, find.text('Modifier le numéro'));

      expect(find.byType(OtpInput), findsNothing);
      expect(find.text('Recevoir le code de confirmation'), findsOneWidget);
    });

    testWidgets('offline, the change waits for the network and says so', (tester) async {
      harness.store.copies['u1:payoutAccount'] = Cached(payoutAccountJson(), DateTime.utc(2026, 10, 19, 17));
      when(() => harness.repository.payoutAccount()).thenAnswer((_) async => const Failure(offlineFailure));
      await harness.pump(tester, const PayoutAccountScreen(), online: false);

      expect(find.text('+229 01 ** ** 00 02'), findsOneWidget);
      expect(find.textContaining('connexion Internet'), findsOneWidget);
      final button = tester.widget<OutlinedButton>(find.widgetWithText(OutlinedButton, 'Modifier les coordonnées'));
      expect(button.onPressed, isNull);
    });
  });

  testWidgets('a payout of the list opens its own screen', (tester) async {
    harness.showEarnings(overviewJson(), [payoutJson()]);
    await harness.pump(tester, const EarningsScreen(), stubs: [AppRoutes.payoutPattern]);

    await tapVisible(tester, find.text('Versé'));
    expect(find.text(stubFor(AppRoutes.payoutPattern)), findsOneWidget);
  });
}
