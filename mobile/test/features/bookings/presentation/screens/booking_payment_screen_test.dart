import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/config/public_config.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/bookings/domain/booking.dart';
import 'package:wayicar/features/bookings/domain/booking_repository.dart';
import 'package:wayicar/features/bookings/presentation/screens/booking_payment_screen.dart';
import 'package:wayicar/features/payments/domain/payment_checkout.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/payments/presentation/payment_window.dart';

import '../../../payments/wallet_fakes.dart';
import '../../booking_fakes.dart';
import '../../booking_fixtures.dart';
import '../../booking_screen_harness.dart';

void main() {
  setUpAll(registerBookingFallbacks);

  late BookingHarness harness;

  setUp(() {
    harness = BookingHarness();
    when(() => harness.repository.pay(bookingId, any(), changeId: any(named: 'changeId')))
        .thenAnswer((_) async => Success(BookingPaymentItem.fromJson(paymentItemJson())));
  });

  const screen = BookingPaymentScreen(bookingId: bookingId);

  Map<String, dynamic> toPay({List<Map<String, dynamic>> payments = const []}) => bookingJson(
        status: 'PENDING_PAYMENT',
        actions: ['PAY', 'CANCEL'],
        paymentDeadline: '2026-10-20T10:45:00.000Z',
        payments: payments,
      );

  testWidgets('pays with MTN from the account number, then waits for the phone', (tester) async {
    harness.showBooking(toPay());
    await harness.pump(tester, screen);

    expect(find.text('01 97 12 34 56'), findsOneWidget);
    harness.showBooking(toPay(payments: [paymentItemJson()]));
    await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
    for (var i = 0; i < 5; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }

    final request = verify(() => harness.repository.pay(bookingId, captureAny(), changeId: null)).captured.single
        as PaymentRequest;
    expect(request.operator, PaymentOperator.mtn);
    expect(request.phone, isNull);
    expect(find.text('Validez sur votre téléphone'), findsOneWidget);
    expect(find.text('Demande envoyée à MTN Mobile Money'), findsOneWidget);
    expect(find.text('La demande expire dans 45:00'), findsOneWidget);
  });

  testWidgets('a tap on the amount shows the deadline and the price detail', (tester) async {
    harness.showBooking(toPay());
    await harness.pump(tester, screen);

    await tester.tap(find.text('Montant à payer'));
    await tester.pumpAndSettle();

    expect(find.text('Payez sous : 45 min 00 s'), findsOneWidget);
    expect(find.text('Caution (restituée après la location)'), findsOneWidget);
  });

  testWidgets('waiting: checks again on demand and explains why the method cannot change', (tester) async {
    harness.showBooking(toPay(payments: [paymentItemJson()]));
    await harness.pump(tester, screen, settle: false);
    clearInteractions(harness.repository);

    await scrollTo(tester, find.text('Je n’ai rien reçu'));
    await tester.tap(find.text('Je n’ai rien reçu'));
    await tester.pump(const Duration(milliseconds: 300));
    verify(() => harness.repository.fetch(bookingId)).called(greaterThanOrEqualTo(1));
    expect(find.textContaining('Toujours en attente'), findsOneWidget);
  });

  group('wallet (MFC-06B)', () {
    testWidgets('pays from the balance, without any number', (tester) async {
      harness.wallet.showWallet(walletJson(balance: 170000));
      harness.showBooking(toPay());
      await harness.pump(tester, screen);

      await scrollTo(tester, find.text('Mon wallet'));
      await tester.tap(find.text('Mon wallet'));
      await tester.pumpAndSettle();
      expect(find.text('Numéro Mon wallet'), findsNothing);
      harness.showBooking(toPay(payments: [paymentItemJson()]));
      await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
      for (var i = 0; i < 5; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }

      final request = verify(() => harness.repository.pay(bookingId, captureAny(), changeId: null)).captured.single
          as PaymentRequest;
      expect(request.operator, PaymentOperator.wallet);
      expect(request.phone, isNull);
      expect(find.text('Paiement en cours'), findsOneWidget);
    });

    testWidgets('is not offered when the balance is too low or the wallet suspended', (tester) async {
      harness.showBooking(toPay());
      for (final json in [walletJson(balance: 169999), walletJson(balance: 170000, status: 'SUSPENDED')]) {
        harness.wallet.showWallet(json);
        await harness.pump(tester, screen);
        expect(find.text('Moyen de paiement'), findsOneWidget);
        expect(find.text('Mon wallet'), findsNothing);
      }
    });
  });

  testWidgets('a company booking goes on the invoice of the company (D-105)', (tester) async {
    harness.showBooking({...toPay(), 'companyId': 'c1'});
    await harness.pump(tester, screen);

    expect(find.text('Facturer à l’entreprise'), findsOneWidget);
    harness.showBooking({...toPay(payments: [paymentItemJson()]), 'companyId': 'c1'});
    await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
    for (var i = 0; i < 5; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }

    final request = verify(() => harness.repository.pay(bookingId, captureAny(), changeId: null)).captured.single
        as PaymentRequest;
    expect(request.operator, PaymentOperator.company);
    expect(request.phone, isNull);
    expect(find.text('Facturation demandée'), findsOneWidget);
  });

  group('payment window of the provider (KKiaPay)', () {
    const checkout = PaymentCheckout(
      paymentId: 'pay-1',
      chargeId: 'charge-1',
      amount: 170000,
      publicKey: 'public',
      sandbox: true,
    );
    final opened = <(PaymentCheckout, String?)>[];
    String? transactionId;

    Future<void> settle(WidgetTester tester) async {
      for (var i = 0; i < 8; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
    }

    setUp(() {
      opened.clear();
      transactionId = 'tx-1';
      when(() => harness.payments.checkout(any())).thenAnswer((_) async => const Success(checkout));
      when(() => harness.payments.confirmCheckout(any(), any()))
          .thenAnswer((_) async => const Success(CheckoutOutcome.confirmed));
      harness.extraOverrides = [
        paymentWindowProvider.overrideWithValue((context, checkout, {phone}) async {
          opened.add((checkout, phone));
          return transactionId;
        }),
      ];
    });

    testWidgets('opens once by itself after « Payer », then the API checks the payment', (tester) async {
      harness.showBooking(toPay());
      await harness.pump(tester, screen);
      harness.showBooking(toPay(payments: [paymentItemJson()]));
      await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
      await settle(tester);

      expect(opened, [(checkout, '+2290197123456')]);
      verify(() => harness.payments.confirmCheckout('pay-1', 'tx-1')).called(1);
    });

    testWidgets('no card while the administration keeps it closed', (tester) async {
      harness.showBooking(toPay());
      await harness.pump(tester, screen);
      expect(find.text('Moyen de paiement'), findsOneWidget);
      expect(find.text('Carte bancaire'), findsNothing);
    });

    testWidgets('a card needs no number', (tester) async {
      harness.showBooking(toPay());
      harness.extraOverrides = [
        ...harness.extraOverrides,
        publicConfigProvider.overrideWithValue(const PublicConfig(features: {'cardPayments': true})),
      ];
      await harness.pump(tester, screen);
      await tapVisible(tester, find.text('Carte bancaire'));
      expect(find.byType(TextField), findsNothing);
      harness.showBooking(toPay(payments: [paymentItemJson()]));
      await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
      await settle(tester);

      final request = verify(() => harness.repository.pay(bookingId, captureAny(), changeId: null)).captured.single
          as PaymentRequest;
      expect([request.operator, request.phone], [PaymentOperator.card, null]);
      expect(opened, [(checkout, null)]);
    });

    testWidgets('closed before paying: nothing is sent, it can be opened again', (tester) async {
      transactionId = null;
      harness.showBooking(toPay(payments: [paymentItemJson()]));
      await harness.pump(tester, screen, settle: false);
      expect(opened, isEmpty);
      expect(find.text('Terminez votre paiement'), findsOneWidget);

      await scrollTo(tester, find.text('Ouvrir le paiement'));
      await tester.tap(find.text('Ouvrir le paiement'));
      await settle(tester);
      expect(find.textContaining('Paiement non terminé'), findsOneWidget);
      verifyNever(() => harness.payments.confirmCheckout(any(), any()));

      await tester.tap(find.text('Ouvrir le paiement'));
      await settle(tester);
      expect(opened, hasLength(2));
    });

    testWidgets('a refused attempt says so', (tester) async {
      when(() => harness.payments.confirmCheckout(any(), any()))
          .thenAnswer((_) async => const Success(CheckoutOutcome.failed));
      harness.showBooking(toPay(payments: [paymentItemJson()]));
      await harness.pump(tester, screen, settle: false);
      await scrollTo(tester, find.text('Ouvrir le paiement'));
      await tester.tap(find.text('Ouvrir le paiement'));
      await settle(tester);
      expect(find.textContaining('n’a pas abouti'), findsOneWidget);
    });
  });

  testWidgets('another number must be a valid mobile', (tester) async {
    harness.showBooking(toPay());
    await harness.pump(tester, screen);

    await tapVisible(tester, find.text('Moov Money'));
    await scrollTo(tester, find.byType(TextField));
    await tester.enterText(find.byType(TextField), '12');
    await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
    await tester.pumpAndSettle();

    await scrollTo(tester, find.text('Ce numéro de mobile n’est pas valide.'));
    expect(find.text('Ce numéro de mobile n’est pas valide.'), findsOneWidget);
    verifyNever(() => harness.repository.pay(any(), any(), changeId: any(named: 'changeId')));

    harness.showBooking(toPay(payments: [paymentItemJson()]));
    await tester.enterText(find.byType(TextField), '01 97 65 43 21');
    await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
    await tester.pump(const Duration(milliseconds: 300));

    final request = verify(() => harness.repository.pay(bookingId, captureAny(), changeId: null)).captured.single
        as PaymentRequest;
    expect(request.operator, PaymentOperator.moov);
    expect(request.phone, '+2290197654321');
  });

  testWidgets('a declined payment is explained and can be retried', (tester) async {
    harness.showBooking(toPay());
    when(() => harness.repository.pay(bookingId, any(), changeId: any(named: 'changeId'))).thenAnswer(
      (_) async => Failure(bookingFailure('PAYMENT_DECLINED', 'Paiement refusé par l’opérateur.', status: 422)),
    );
    await harness.pump(tester, screen);

    await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
    await tester.pumpAndSettle();

    await scrollTo(tester, find.text('Paiement refusé par l’opérateur.'));
    expect(find.text('Paiement refusé par l’opérateur.'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'), findsOneWidget);
  });

  testWidgets('a failed charge is shown before a new attempt', (tester) async {
    harness.showBooking(toPay(payments: [paymentItemJson(status: 'FAILED', failureReason: 'Solde insuffisant')]));
    await harness.pump(tester, screen);

    expect(find.textContaining('Solde insuffisant'), findsOneWidget);
  });

  testWidgets('a confirmed booking shows the handover address', (tester) async {
    harness.showBooking(bookingJson(status: 'CONFIRMED', actions: ['CANCEL'], address: 'Rue 12, maison bleue'));
    await harness.pump(tester, screen);

    expect(find.text('Réservation confirmée'), findsOneWidget);
    expect(find.textContaining('à Rue 12, maison bleue.'), findsOneWidget);
  });

  testWidgets('an expired booking cannot be paid', (tester) async {
    harness.showBooking(bookingJson(status: 'EXPIRED', actions: []));
    await harness.pump(tester, screen);

    expect(find.text('Paiement impossible'), findsOneWidget);
  });

  testWidgets('the extra amount of a change', (tester) async {
    harness.showBooking(bookingJson(
      status: 'CONFIRMED',
      actions: ['CANCEL'],
      changes: [changeJson(status: 'PENDING_PAYMENT', paymentDeadline: '2026-10-20T11:00:00.000Z')],
    ));
    await harness.pump(tester, const BookingPaymentScreen(bookingId: bookingId, changeId: 'c1'));

    expect(find.text('Paiement du supplément'), findsOneWidget);
    await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(35000)}'));
    await tester.pump(const Duration(milliseconds: 300));

    verify(() => harness.repository.pay(bookingId, any(), changeId: 'c1')).called(1);
  });

  testWidgets('offers the operators of the API', (tester) async {
    harness.operators = const [PaymentOperator.mtn, PaymentOperator('WAVE', 'Wave')];
    harness.showBooking(toPay());
    await harness.pump(tester, screen);

    expect(find.text('Moov Money'), findsNothing);
    harness.showBooking(toPay(payments: [paymentItemJson()]));
    await tapVisible(tester, find.text('Wave'));
    await tester.tap(find.widgetWithText(FilledButton, 'Payer ${formatFcfa(170000)}'));
    await tester.pump(const Duration(milliseconds: 300));

    final request = verify(() => harness.repository.pay(bookingId, captureAny(), changeId: null)).captured.single
        as PaymentRequest;
    expect(request.operator.code, 'WAVE');
  });
}
