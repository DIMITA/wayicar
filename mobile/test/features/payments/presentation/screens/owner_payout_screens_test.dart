import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/data/booking_local_store.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/presentation/screens/earnings_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/payout_account_screen.dart';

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
      expect(find.text(formatFcfa(12500)), findsWidgets);
      expect(find.text('Litige en cours'), findsOneWidget);
      expect(find.text('Prêt à être versé'), findsOneWidget);
      await scrollTo(tester, find.text('Versé'));
      expect(find.text('MTN Mobile Money, +229 01 ** ** 00 02'), findsOneWidget);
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
    Future<void> fill(WidgetTester tester, {String phone = '01 97 00 00 02', String name = 'Koffi Mensah'}) async {
      await tester.enterText(find.byType(TextField).at(0), phone);
      await tester.enterText(find.byType(TextField).at(1), name);
      await tester.pumpAndSettle();
    }

    testWidgets('a first number is confirmed then saved', (tester) async {
      harness.showPayoutAccount(null);
      when(() => harness.repository.savePayoutAccount(any()))
          .thenAnswer((_) async => Success(PayoutAccount.fromJson(payoutAccountJson(operator: 'MOOV'))));
      when(() => harness.repository.payoutOverview())
          .thenAnswer((_) async => Success(PayoutOverview.fromJson(overviewJson())));
      await harness.pump(tester, const PayoutAccountScreen());

      expect(find.textContaining('Aucune coordonnée de versement'), findsOneWidget);
      await tester.tap(find.text('Moov Money'));
      await fill(tester);
      await tapVisible(tester, find.text('Enregistrer les coordonnées'));

      expect(find.textContaining('+229 01 ** ** 00 02'), findsOneWidget);
      expect(find.textContaining('notification de sécurité'), findsOneWidget);
      verifyNever(() => harness.repository.savePayoutAccount(any()));

      await tester.tap(find.widgetWithText(FilledButton, 'Confirmer'));
      await tester.pumpAndSettle();

      final input = verify(() => harness.repository.savePayoutAccount(captureAny())).captured.single as PayoutAccountInput;
      expect([input.operator, input.phone, input.holderName], ['MOOV', '+2290197000002', 'Koffi Mensah']);
      expect(find.text('Coordonnées de versement enregistrées.'), findsOneWidget);
      expect(find.text('Moov Money'), findsOneWidget);
    });

    testWidgets('cancelling the confirmation sends nothing', (tester) async {
      harness.showPayoutAccount(null);
      await harness.pump(tester, const PayoutAccountScreen());

      await fill(tester);
      await tapVisible(tester, find.text('Enregistrer les coordonnées'));
      await tester.tap(find.text('Annuler'));
      await tester.pumpAndSettle();

      verifyNever(() => harness.repository.savePayoutAccount(any()));
    });

    testWidgets('an invalid number or name is refused before any dialog', (tester) async {
      harness.showPayoutAccount(null);
      await harness.pump(tester, const PayoutAccountScreen());

      await fill(tester, phone: '12', name: ' ');
      await tapVisible(tester, find.text('Enregistrer les coordonnées'));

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

    testWidgets('an API refusal is shown under the form', (tester) async {
      harness.showPayoutAccount(null);
      when(() => harness.repository.savePayoutAccount(any())).thenAnswer((_) async => const Failure(AppFailure(
            code: 'PAYMENT_OPERATOR_UNSUPPORTED',
            message: 'Cet opérateur n’est pas proposé.',
            statusCode: 422,
          )));
      await harness.pump(tester, const PayoutAccountScreen());

      await fill(tester);
      await tapVisible(tester, find.text('Enregistrer les coordonnées'));
      await tester.tap(find.widgetWithText(FilledButton, 'Confirmer'));
      await tester.pumpAndSettle();

      expect(find.text('Cet opérateur n’est pas proposé.'), findsOneWidget);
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
}
