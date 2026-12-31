import 'package:flutter_riverpod/misc.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/payments/data/payments_providers.dart';
import 'package:wayicar/features/payments/domain/wallet.dart';
import 'package:wayicar/features/payments/domain/wallet_repository.dart';
import 'package:wayicar/shared/models/paged_result.dart';

class MockWalletRepository extends Mock implements WalletRepository {}

Map<String, dynamic> walletJson({
  int balance = 80000,
  int? withdrawable,
  List<Map<String, dynamic>> credits = const [],
  String status = 'ACTIVE',
  bool refundToWallet = false,
  bool payoutToWallet = false,
}) =>
    {
      'status': status,
      'statusReason': status == 'ACTIVE' ? null : 'Contrôle en cours',
      'balance': balance,
      'withdrawable': withdrawable ?? balance,
      'credits': credits,
      'currency': 'XOF',
      'refundToWallet': refundToWallet,
      'payoutToWallet': payoutToWallet,
      'limits': {
        'minTopUpAmount': 500,
        'maxTopUpAmount': 500000,
        'maxBalance': 2000000,
        'minWithdrawalAmount': 500,
        'maxWithdrawalPerDay': 500000,
      },
    };

Map<String, dynamic> walletCreditJson({String? expiresAt = '2026-12-31T10:00:00.000Z'}) => {
      'id': 'credit-1',
      'amount': 20000,
      'remaining': 15000,
      'reason': 'Geste commercial',
      'grantedAt': '2026-10-19T09:00:00.000Z',
      'expiresAt': expiresAt,
    };

Map<String, dynamic> walletOperationJson({String type = 'WALLET_TOP_UP', int amount = 80000}) => {
      'id': 'op-$type',
      'type': type,
      'amount': amount,
      'balanceAfter': 80000,
      'bookingId': null,
      'bookingReference': type == 'WALLET_PAYMENT' ? 'WAY-1' : null,
      'createdAt': '2026-10-19T09:00:00.000Z',
    };

Map<String, dynamic> topUpJson({String status = 'PENDING', bool sdk = false}) => {
      'id': 'top-1',
      'status': status,
      'amount': 10000,
      'currency': 'XOF',
      'operator': 'MTN',
      'phoneMasked': '+229 01 ** ** 00 02',
      'expiresAt': '2026-10-20T10:30:00.000Z',
      'createdAt': '2026-10-20T10:00:00.000Z',
      'sdk': sdk ? {'publicKey': 'cle', 'sandbox': true} : null,
    };

/// No wallet known by default: screens then offer Mobile Money only.
MockWalletRepository unavailableWallet() {
  final repository = MockWalletRepository();
  when(repository.wallet).thenAnswer((_) async => const Failure(AppFailure(code: 'OFFLINE', message: 'Hors ligne')));
  return repository;
}

extension WalletStubs on MockWalletRepository {
  void showWallet(Map<String, dynamic> json, {List<Map<String, dynamic>> operations = const []}) {
    when(wallet).thenAnswer((_) async => Success(Wallet.fromJson(json)));
    when(() => this.operations(page: any(named: 'page'), pageSize: any(named: 'pageSize'))).thenAnswer(
      (_) async => Success(PagedResult.fromJson(
        {'items': operations, 'total': operations.length, 'page': 1, 'pageSize': 20},
        WalletOperation.fromJson,
      )),
    );
  }

  Override get override => walletRepositoryProvider.overrideWithValue(this);
}
