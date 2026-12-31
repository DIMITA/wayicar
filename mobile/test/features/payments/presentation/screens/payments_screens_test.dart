import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/payments/domain/payment_codes.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/domain/payments_repository.dart';
import 'package:wayicar/features/payments/presentation/screens/booking_financials_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/payments_hub_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/payout_detail_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/receipt_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/receipts_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/transaction_detail_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/transactions_screen.dart';
import 'package:wayicar/shared/data/cached.dart';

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

  group('hub', () {
    testWidgets('a renter finds his history and receipts', (tester) async {
      harness.user = verifiedUser();
      await harness.pump(tester, const PaymentsHubScreen(), stubs: [AppRoutes.transactions]);

      expect(find.text('Historique des transactions'), findsOneWidget);
      expect(find.text('Reçus et justificatifs'), findsOneWidget);
      expect(find.text('Revenus et versements'), findsNothing);
      expect(find.text('Coordonnées de versement'), findsNothing);

      await tester.tap(find.text('Historique des transactions'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.transactions)), findsOneWidget);
    });

    testWidgets('an owner also reaches his payouts', (tester) async {
      await harness.pump(tester, const PaymentsHubScreen(), stubs: [AppRoutes.earnings]);

      expect(find.text('Coordonnées de versement'), findsOneWidget);
      await tester.tap(find.text('Revenus et versements'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.earnings)), findsOneWidget);
    });
  });

  group('history', () {
    testWidgets('lists the operations, newest first, with their status', (tester) async {
      harness.showTransactions([
        transactionJson(type: 'REFUND', status: 'IN_PROGRESS', state: 'PENDING', amount: 35000, id: 't2'),
        transactionJson(),
      ]);
      await harness.pump(tester, const TransactionsScreen());

      expect(find.text('Remboursement'), findsWidgets);
      expect(find.text('+${formatFcfa(35000)}'), findsOneWidget);
      expect(find.text('En cours'), findsOneWidget);
      expect(find.text('−${formatFcfa(120000)}'), findsOneWidget);
      expect(find.text('Payé'), findsOneWidget);
      expect(find.text('Réservation WC-7K3M9QXA'), findsNWidgets(2));
    });

    testWidgets('an operation opens its own screen', (tester) async {
      harness.showTransactions([transactionJson()]);
      await harness.pump(tester, const TransactionsScreen(), stubs: [AppRoutes.transactionPattern]);

      await tester.tap(find.text('Payé'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.transactionPattern)), findsOneWidget);
    });

    testWidgets('filters by type', (tester) async {
      harness.showTransactions([transactionJson()]);
      await harness.pump(tester, const TransactionsScreen());

      final chip = find.widgetWithText(InkWell, 'Remboursements');
      await tester.ensureVisible(chip);
      await tester.pumpAndSettle();
      await tester.tap(chip);
      await tester.pumpAndSettle();

      final query = verify(() => harness.repository.transactions(captureAny(), page: 1, pageSize: any(named: 'pageSize')))
          .captured
          .last as TransactionQuery;
      expect(query.type, TransactionType.refund);
    });

    testWidgets('a renter has no payout filter', (tester) async {
      harness.user = verifiedUser();
      harness.showTransactions(const []);
      await harness.pump(tester, const TransactionsScreen());

      expect(find.text('Versements'), findsNothing);
      expect(find.textContaining('Aucune opération'), findsOneWidget);
    });

    testWidgets('offline, the saved copy is read with its date', (tester) async {
      harness.store.copies['u1:transactions:ALL:all'] = Cached([transactionJson()], DateTime.utc(2026, 10, 19, 17));
      when(() => harness.repository.transactions(any(), page: any(named: 'page'), pageSize: any(named: 'pageSize')))
          .thenAnswer((_) async => const Failure(offlineFailure));
      await harness.pump(tester, const TransactionsScreen(), online: false);

      expect(find.textContaining('Hors connexion - données du 19 oct. 2026'), findsOneWidget);
      expect(find.text('Payé'), findsOneWidget);
    });
  });

  group('booking financials', () {
    testWidgets('the renter sees what he paid, got back, and his deposit', (tester) async {
      harness.user = verifiedUser();
      harness.showFinancials(renterFinancialsJson(
        refunds: [refundJson(), refundJson(id: 'r2', kind: 'DEPOSIT_SETTLEMENT', status: 'FAILED', state: 'FAILED',
            amount: 50000, completedAt: null, failureReason: 'Compte indisponible')],
      ));
      await harness.pump(tester, const BookingFinancialsScreen(bookingId: paymentBookingId));

      expect(find.text('Payé'), findsWidgets);
      expect(find.text(formatFcfa(120000)), findsWidgets);
      expect(find.text('Remboursé'), findsWidgets);
      expect(find.text(formatFcfa(85000)), findsWidgets);
      expect(find.text('Restituée'), findsOneWidget);
      await scrollTo(tester, find.text('Retardé'));
      expect(find.text('Effectué'), findsOneWidget);
      expect(find.textContaining('Compte indisponible'), findsOneWidget);
      expect(find.textContaining('Commission'), findsNothing);
    });

    testWidgets('the owner sees his share, never the renter payment', (tester) async {
      harness.showFinancials(ownerFinancialsJson());
      await harness.pump(tester, const BookingFinancialsScreen(bookingId: paymentBookingId));

      await scrollTo(tester, find.text('Reste à vous verser'));
      expect(find.text('Commission Wayicar'), findsOneWidget);
      expect(find.text('Frais Mobile Money'), findsOneWidget);
      expect(find.text('-${formatFcfa(1330)}'), findsOneWidget);
      expect(find.text('-${formatFcfa(8750)}'), findsOneWidget);
      expect(find.text(formatFcfa(26250)), findsWidgets);
      expect(find.text('+229 01 ** ** 00 01'), findsNothing);
    });
  });

  group('receipts', () {
    testWidgets('are listed by number and open', (tester) async {
      harness.showReceipts([
        receiptJson(),
        receiptJson(id: 'rc2', number: 'RR-2026-000003', type: 'REFUND_RECEIPT', amount: 35000),
      ]);
      await harness.pump(tester, const ReceiptsScreen(), stubs: [AppRoutes.receiptPattern]);

      expect(find.text('Reçu de paiement'), findsOneWidget);
      expect(find.text('Reçu de remboursement'), findsOneWidget);
      expect(find.text('RR-2026-000003'), findsOneWidget);

      await tester.tap(find.text('RP-2026-000001'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.receiptPattern)), findsOneWidget);
    });

    testWidgets('a receipt is readable and copied as text', (tester) async {
      String? copied;
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
        if (call.method == 'Clipboard.setData') copied = (call.arguments as Map)['text'] as String;
        return null;
      });
      addTearDown(() => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null));
      harness.showReceipt(receiptJson());
      await harness.pump(tester, const ReceiptScreen(receiptId: 'rc1'));

      expect(find.text('Reçu de paiement'), findsOneWidget);
      expect(find.text('n° RP-2026-000001'), findsOneWidget);
      expect(find.text('Location'), findsOneWidget);
      expect(find.text('Caution'), findsOneWidget);
      expect(find.text(formatFcfa(120000)), findsOneWidget);

      await tapVisible(tester, find.text('Copier le reçu'));
      expect(copied, contains('RP-2026-000001'));
      expect(find.text('Reçu copié : collez-le dans un message.'), findsOneWidget);
    });
  });

  group('operation detail', () {
    testWidgets('opens from its id: amount, lines, operator, and the booking', (tester) async {
      when(() => harness.repository.transaction('t1'))
          .thenAnswer((_) async => Success(PaymentTransactionDetail.fromJson(transactionDetailJson())));
      await harness.pump(tester, const TransactionDetailScreen(transactionId: 't1'), stubs: [AppRoutes.bookingPattern]);

      expect(find.text('Paiement'), findsOneWidget);
      expect(find.text('Location'), findsOneWidget);
      expect(find.text('Référence de l’opération'), findsOneWidget);
      expect(find.text('+229 01 ** ** 00 01'), findsOneWidget);

      await tapVisible(tester, find.text('Voir la réservation'));
      expect(find.text(stubFor(AppRoutes.bookingPattern)), findsOneWidget);
    });

    testWidgets('a refund shows its reason', (tester) async {
      when(() => harness.repository.transaction('t2')).thenAnswer((_) async => Success(PaymentTransactionDetail.fromJson(
        transactionDetailJson(id: 't2', type: 'REFUND', status: 'REFUNDED', details: {'reason': 'CANCELLATION_RENTER'}),
      )));
      await harness.pump(tester, const TransactionDetailScreen(transactionId: 't2'));

      expect(find.text('Annulation par le locataire'), findsOneWidget);
    });

    testWidgets('offline, the copy read earlier is shown', (tester) async {
      harness.store.copies['u1:transaction:t1'] = Cached(transactionDetailJson(), DateTime.utc(2026, 10, 19, 18));
      when(() => harness.repository.transaction('t1')).thenAnswer((_) async => const Failure(offlineFailure));
      await harness.pump(tester, const TransactionDetailScreen(transactionId: 't1'), online: false);

      expect(find.textContaining('Hors connexion - données du'), findsOneWidget);
      expect(find.text('Paiement'), findsOneWidget);
    });
  });

  group('payout detail', () {
    testWidgets('opens from its id and lists each booking by reference', (tester) async {
      when(() => harness.repository.payout('po1')).thenAnswer((_) async => Success(Payout.fromJson(payoutJson())));
      await harness.pump(tester, const PayoutDetailScreen(payoutId: 'po1'), stubs: [AppRoutes.bookingPattern]);

      expect(find.text('Versé'), findsOneWidget);
      expect(find.text('Réservation WC-7K3M9QXA'), findsOneWidget);

      await tapVisible(tester, find.text('Réservation WC-7K3M9QXA'));
      expect(find.text(stubFor(AppRoutes.bookingPattern)), findsOneWidget);
    });
  });

  testWidgets('a payout statement names the bookings it covers', (tester) async {
    harness.showReceipt(receiptJson(
      id: 'rc2',
      number: 'JV-2026-000001',
      type: 'PAYOUT_STATEMENT',
      lines: const [],
      bookingReference: null,
      items: [
        {'bookingId': 'b1', 'bookingReference': 'WC-AAA', 'amount': 52500},
        {'bookingId': 'b2', 'amount': -5000},
      ],
    ));
    await harness.pump(tester, const ReceiptScreen(receiptId: 'rc2'));

    expect(find.text('Réservation WC-AAA'), findsOneWidget);
    expect(find.text('Réservation sans référence'), findsOneWidget);
  });
}
