import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/payments/domain/wallet.dart';
import 'package:wayicar/features/payments/presentation/payment_window.dart';
import 'package:wayicar/features/payments/presentation/screens/wallet_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/wallet_transfer_screen.dart';

import '../../bookings/booking_fakes.dart';
import '../payment_screen_harness.dart';
import '../wallet_fakes.dart';

void main() {
  late PaymentHarness harness;
  late MockWalletRepository wallet;

  setUp(() {
    harness = PaymentHarness();
    wallet = harness.wallet;
  });

  group('Mon wallet', () {
    testWidgets('montre le solde et l’historique signé', (tester) async {
      wallet.showWallet(walletJson(), operations: [
        walletOperationJson(type: 'WALLET_PAYMENT', amount: -120000),
        walletOperationJson(),
      ]);
      await harness.pump(tester, const WalletScreen());

      expect(find.text(formatFcfa(80000)), findsOneWidget);
      expect(find.text('Paiement d’une réservation'), findsOneWidget);
      expect(find.text('−${formatFcfa(120000)}'), findsOneWidget);
      expect(find.text('+${formatFcfa(80000)}'), findsOneWidget);
      expect(find.text('Réservation WAY-1'), findsOneWidget);
    });

    testWidgets('sépare les avoirs de l’argent qui peut être retiré', (tester) async {
      wallet.showWallet(
        walletJson(withdrawable: 65000, credits: [walletCreditJson()]),
        operations: [walletOperationJson(type: 'WALLET_CREDIT', amount: 20000)],
      );
      await harness.pump(tester, const WalletScreen());
      expect(find.text('dont ${formatFcfa(15000)} d’avoirs, à dépenser dans Wayicar'), findsOneWidget);
      expect(find.text('Geste commercial'), findsOneWidget);
      expect(find.textContaining('À utiliser avant le'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('Avoir accordé par Wayicar'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('Avoir accordé par Wayicar'), findsOneWidget);
    });

    testWidgets('un solde fait uniquement d’avoirs ne se retire pas', (tester) async {
      wallet.showWallet(
        walletJson(balance: 15000, withdrawable: 0, credits: [walletCreditJson(expiresAt: null)]),
      );
      await harness.pump(tester, const WalletScreen());
      expect(tester.widget<OutlinedButton>(find.widgetWithText(OutlinedButton, 'Retirer')).onPressed, isNull);
      expect(find.text('Sans date limite'), findsOneWidget);
    });

    testWidgets('ouvre le rechargement et le retrait', (tester) async {
      wallet.showWallet(walletJson());
      final router = await harness.pump(
        tester,
        const WalletScreen(),
        stubs: [AppRoutes.walletTopUp, AppRoutes.walletWithdrawal],
      );
      await tester.tap(find.text('Recharger'));
      await tester.pumpAndSettle();
      expect(router.state.uri.path, AppRoutes.walletTopUp);
      router.pop();
      await tester.pumpAndSettle();
      await tester.tap(find.text('Retirer'));
      await tester.pumpAndSettle();
      expect(router.state.uri.path, AppRoutes.walletWithdrawal);
    });

    testWidgets('suspendu : le motif, sans opération possible', (tester) async {
      wallet.showWallet(walletJson(status: 'SUSPENDED'));
      await harness.pump(tester, const WalletScreen());
      expect(find.textContaining('Contrôle en cours'), findsOneWidget);
      expect(find.text('Recharger'), findsNothing);
      expect(find.text('Retirer'), findsNothing);
    });

    testWidgets('enregistre la destination des remboursements', (tester) async {
      wallet.showWallet(walletJson());
      when(() => wallet.choose(refundToWallet: true))
          .thenAnswer((_) async => Success(Wallet.fromJson(walletJson(refundToWallet: true))));
      await harness.pump(tester, const WalletScreen());
      await tester.tap(find.text('Recevoir mes remboursements ici'));
      await tester.pumpAndSettle();
      verify(() => wallet.choose(refundToWallet: true)).called(1);
      expect(tester.widget<SwitchListTile>(find.byType(SwitchListTile).first).value, isTrue);
    });

    testWidgets('un locataire ne voit pas l’option des versements', (tester) async {
      harness.user = verifiedUser();
      wallet.showWallet(walletJson());
      await harness.pump(tester, const WalletScreen());
      expect(find.text('Recevoir mes versements ici'), findsNothing);
    });
  });

  group('Recharger', () {
    testWidgets('refuse un montant hors limites sans appeler l’API', (tester) async {
      wallet.showWallet(walletJson());
      await harness.pump(tester, const WalletTransferScreen.topUp());
      await tester.enterText(find.byType(TextField).first, '499');
      await tester.tap(find.widgetWithText(FilledButton, 'Recharger'));
      await tester.pumpAndSettle();
      expect(find.text('Indiquez un montant entre ${formatFcfa(500)} et ${formatFcfa(500000)}.'), findsOneWidget);
      verifyNever(() => wallet.topUp(amount: any(named: 'amount'), operator: any(named: 'operator')));
    });

    testWidgets('attend la validation sur le téléphone puis annonce le crédit', (tester) async {
      wallet.showWallet(walletJson());
      when(() => wallet.topUp(amount: 10000, operator: 'MTN'))
          .thenAnswer((_) async => Success(WalletTopUp.fromJson(topUpJson())));
      when(() => wallet.topUpStatus('top-1'))
          .thenAnswer((_) async => Success(WalletTopUp.fromJson(topUpJson(status: 'SUCCEEDED'))));
      await harness.pump(tester, const WalletTransferScreen.topUp());
      await tester.enterText(find.byType(TextField).first, '10 000');
      await tester.tap(find.widgetWithText(FilledButton, 'Recharger'));
      await tester.pump();
      await tester.pump();
      expect(find.text('Validez sur votre téléphone'), findsOneWidget);
      await tester.pump(const Duration(seconds: 6));
      await tester.pumpAndSettle();
      expect(find.text('Wallet rechargé'), findsOneWidget);
    });

    testWidgets('ouvre la fenêtre KKiaPay et confirme la transaction', (tester) async {
      wallet.showWallet(walletJson());
      when(() => wallet.topUp(amount: 10000, operator: 'MTN'))
          .thenAnswer((_) async => Success(WalletTopUp.fromJson(topUpJson(sdk: true))));
      when(() => wallet.confirmTopUp('top-1', 'tx-9'))
          .thenAnswer((_) async => Success(WalletTopUp.fromJson(topUpJson(status: 'SUCCEEDED', sdk: true))));
      harness.extraOverrides = [
        paymentWindowProvider.overrideWithValue((context, checkout, {phone}) async {
          expect(checkout.chargeId, 'top-1');
          return 'tx-9';
        }),
      ];
      await harness.pump(tester, const WalletTransferScreen.topUp());
      await tester.enterText(find.byType(TextField).first, '10000');
      await tester.tap(find.widgetWithText(FilledButton, 'Recharger'));
      await tester.pumpAndSettle();
      expect(find.text('Wallet rechargé'), findsOneWidget);
    });
  });

  group('Retirer', () {
    testWidgets('envoie le montant et annonce le retrait', (tester) async {
      wallet.showWallet(walletJson());
      when(() => wallet.withdraw(amount: 30000, operator: 'MTN')).thenAnswer((_) async => const Success('+229 ** 02'));
      await harness.pump(tester, const WalletTransferScreen.withdrawal());
      await tester.enterText(find.byType(TextField).first, '30000');
      await tester.tap(find.widgetWithText(FilledButton, 'Retirer'));
      await tester.pumpAndSettle();
      expect(find.text('Retrait en route'), findsOneWidget);
      expect(find.textContaining('+229 ** 02'), findsOneWidget);
    });

    testWidgets('refuse de retirer un avoir', (tester) async {
      wallet.showWallet(walletJson(withdrawable: 65000, credits: [walletCreditJson()]));
      await harness.pump(tester, const WalletTransferScreen.withdrawal());
      expect(find.text('Montant retirable : ${formatFcfa(65000)}'), findsOneWidget);
      await tester.enterText(find.byType(TextField).first, '65001');
      await tester.tap(find.widgetWithText(FilledButton, 'Retirer'));
      await tester.pumpAndSettle();
      expect(find.text('Vous pouvez retirer ${formatFcfa(65000)} au plus.'), findsOneWidget);
      verifyNever(() => wallet.withdraw(amount: any(named: 'amount'), operator: any(named: 'operator')));
    });

    testWidgets('refuse plus que le solde, et montre un refus de l’API', (tester) async {
      wallet.showWallet(walletJson());
      when(() => wallet.withdraw(amount: 5000, operator: 'MTN')).thenAnswer(
        (_) async => const Failure(AppFailure(code: 'KYC_REQUIRED', message: 'Vérifiez votre identité.')),
      );
      final router = await harness.pump(tester, const WalletTransferScreen.withdrawal(), stubs: [AppRoutes.kyc]);
      await tester.enterText(find.byType(TextField).first, '80001');
      await tester.tap(find.widgetWithText(FilledButton, 'Retirer'));
      await tester.pumpAndSettle();
      expect(find.text('Vous pouvez retirer ${formatFcfa(80000)} au plus.'), findsOneWidget);

      await tester.enterText(find.byType(TextField).first, '5000');
      await tester.tap(find.widgetWithText(FilledButton, 'Retirer'));
      await tester.pumpAndSettle();
      expect(find.text('Vérifiez votre identité.'), findsOneWidget);
      await tester.tap(find.text('Vérifier mon identité'));
      await tester.pumpAndSettle();
      expect(router.state.uri.path, AppRoutes.kyc);
    });
  });
}
