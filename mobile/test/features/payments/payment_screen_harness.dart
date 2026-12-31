import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/shared/models/app_user.dart';
import 'package:wayicar/shared/models/paged_result.dart';

import '../../helpers/pump_app.dart';
import 'payment_fakes.dart';
import 'payment_fixtures.dart';
import 'wallet_fakes.dart';

/// Everything a payment screen needs: the API, the offline store and a
/// verified owner `u1` (or the [user] set before pumping).
class PaymentHarness {
  PaymentHarness() {
    when(() => repository.operators()).thenAnswer((_) async => const Success(PaymentOperator.fallback));
  }

  final repository = MockPaymentsRepository();
  final wallet = unavailableWallet();
  List<Override> extraOverrides = const [];
  final store = InMemoryOfflineCopyStore();
  AppUser user = verifiedOwner();

  void showTransactions(List<Map<String, dynamic>> items, {int? total}) =>
      when(() => repository.transactions(any(), page: any(named: 'page'), pageSize: any(named: 'pageSize')))
          .thenAnswer((_) async => Success(PagedResult.fromJson(pageJson(items, total: total), PaymentTransaction.fromJson)));

  void showFinancials(Map<String, dynamic> json) => when(() => repository.bookingFinancials(json['bookingId'] as String))
      .thenAnswer((_) async => Success(BookingFinancials.fromJson(json)));

  void showReceipts(List<Map<String, dynamic>> items) =>
      when(() => repository.receipts(page: any(named: 'page'), pageSize: any(named: 'pageSize')))
          .thenAnswer((_) async => Success(PagedResult.fromJson(pageJson(items), Receipt.fromJson)));

  void showReceipt(Map<String, dynamic> json) =>
      when(() => repository.receipt(json['id'] as String)).thenAnswer((_) async => Success(Receipt.fromJson(json)));

  void showPayoutAccount(Map<String, dynamic>? json) => when(() => repository.payoutAccount())
      .thenAnswer((_) async => Success(json == null ? null : PayoutAccount.fromJson(json)));

  void showEarnings(Map<String, dynamic> overview, List<Map<String, dynamic>> payouts) {
    when(() => repository.payoutOverview()).thenAnswer((_) async => Success(PayoutOverview.fromJson(overview)));
    when(() => repository.payouts(page: any(named: 'page'), pageSize: any(named: 'pageSize')))
        .thenAnswer((_) async => Success(PagedResult.fromJson(pageJson(payouts), Payout.fromJson)));
  }

  /// Connectivity comes from `pumpScreen`.
  List<Override> get overrides => [
        ...paymentOverrides(repository: repository, store: store, user: user),
        wallet.override,
        ...extraOverrides,
      ];

  Future<GoRouter> pump(WidgetTester tester, Widget screen, {List<String> stubs = const [], bool online = true}) =>
      pumpScreen(tester, screen, signedIn: true, online: online, stubs: stubs, overrides: overrides);
}
