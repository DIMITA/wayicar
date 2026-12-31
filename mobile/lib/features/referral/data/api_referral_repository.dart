import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/result.dart';
import '../domain/referral.dart';

class ApiReferralRepository implements ReferralRepository {
  ApiReferralRepository({required this._dio});

  final Dio _dio;

  Future<Result<T>> _read<T>(Future<Response<Object?>> Function() call, T Function(Map<String, dynamic> json) parse) =>
      guardApi(() async => parse((await call()).data! as Map<String, dynamic>));

  @override
  Future<Result<ReferralOverview>> overview() => _read(() => _dio.get('/me/referral'), ReferralOverview.fromJson);

  @override
  Future<Result<ReferralOverview>> claim(String code) =>
      _read(() => _dio.post('/me/referral/claim', data: {'code': code}), ReferralOverview.fromJson);

  @override
  Future<Result<int>> redeemCoupon(String code) =>
      _read(() => _dio.post('/me/coupons/redeem', data: {'code': code}), (json) => (json['amount'] as num).toInt());
}

final referralRepositoryProvider = Provider<ReferralRepository>(
  (ref) => ApiReferralRepository(dio: ref.watch(dioProvider)),
);
