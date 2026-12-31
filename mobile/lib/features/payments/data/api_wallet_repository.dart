import 'package:dio/dio.dart';

import '../../../core/network/result.dart';
import '../../../shared/models/paged_result.dart';
import '../domain/wallet.dart';
import '../domain/wallet_repository.dart';

class ApiWalletRepository implements WalletRepository {
  ApiWalletRepository({required this._dio});

  static const _path = '/me/wallet';

  final Dio _dio;

  Future<Result<T>> _read<T>(Future<Response<Object?>> Function() call, T Function(Map<String, dynamic> json) parse) =>
      guardApi(() async => parse((await call()).data! as Map<String, dynamic>));

  @override
  Future<Result<Wallet>> wallet() => _read(() => _dio.get(_path), Wallet.fromJson);

  @override
  Future<Result<PagedResult<WalletOperation>>> operations({required int page, required int pageSize}) => _read(
        () => _dio.get('$_path/operations', queryParameters: {'page': page, 'pageSize': pageSize}),
        (json) => PagedResult.fromJson(json, WalletOperation.fromJson),
      );

  @override
  Future<Result<Wallet>> choose({bool? refundToWallet, bool? payoutToWallet}) => _read(
        () => _dio.patch(_path, data: {'refundToWallet': ?refundToWallet, 'payoutToWallet': ?payoutToWallet}),
        Wallet.fromJson,
      );

  @override
  Future<Result<WalletTopUp>> topUp({required int amount, required String operator}) => _read(
        () => _dio.post('$_path/top-ups', data: {'amount': amount, 'operator': operator}),
        WalletTopUp.fromJson,
      );

  @override
  Future<Result<WalletTopUp>> topUpStatus(String id) =>
      _read(() => _dio.get('$_path/top-ups/$id'), WalletTopUp.fromJson);

  @override
  Future<Result<WalletTopUp>> confirmTopUp(String id, String transactionId) => _read(
        () => _dio.post('$_path/top-ups/$id/confirm', data: {'transactionId': transactionId}),
        WalletTopUp.fromJson,
      );

  @override
  Future<Result<String>> withdraw({required int amount, required String operator}) => _read(
        () => _dio.post('$_path/withdrawals', data: {'amount': amount, 'operator': operator}),
        (json) => json['phoneMasked'] as String,
      );
}
