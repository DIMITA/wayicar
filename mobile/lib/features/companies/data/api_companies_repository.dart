import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/result.dart';
import '../../../shared/data/file_download.dart';
import '../../../shared/data/json_api.dart';
import '../domain/company.dart';

class ApiCompaniesRepository implements CompaniesRepository {
  ApiCompaniesRepository({required this._dio});

  static const _root = '/me/companies';

  final Dio _dio;

  @override
  Future<Result<List<CompanyMembership>>> mine() =>
      callJson(() => _dio.get<Object?>(_root), (data) => jsonList(data).map(CompanyMembership.fromJson).toList());

  @override
  Future<Result<void>> create(CompanyDraft draft) => callVoid(() => _dio.post<Object?>(_root, data: draft.toJson()));

  @override
  Future<Result<void>> answer(String memberId, {required bool accept}) =>
      callVoid(() => _dio.post<Object?>('$_root/invitations/$memberId/${accept ? 'accept' : 'decline'}'));

  @override
  Future<Result<Company>> company(String id) =>
      callJson(() => _dio.get<Object?>('$_root/$id'), (data) => Company.fromJson(data! as Json));

  @override
  Future<Result<void>> changePolicy(String id, CompanyPolicy policy) =>
      callVoid(() => _dio.put<Object?>('$_root/$id/policy', data: policy.toJson()));

  @override
  Future<Result<void>> invite(String id, {required String phone, required CompanyRole role, int? monthlyBudget}) =>
      callVoid(() => _dio.post<Object?>(
            '$_root/$id/members',
            data: {'phone': phone, 'role': role.apiName, 'monthlyBudget': ?monthlyBudget},
          ));

  @override
  Future<Result<void>> removeMember(String id, String memberId) =>
      callVoid(() => _dio.delete<Object?>('$_root/$id/members/$memberId'));

  @override
  Future<Result<CompanyUsage>> usage(String id, String month) => callJson(
        () => _dio.get<Object?>('$_root/$id/usage', queryParameters: {'month': month}),
        (data) => CompanyUsage.fromJson(data! as Json),
      );

  @override
  Future<Result<DownloadedFile>> statement(String id, String month) => downloadFile(
        _dio,
        '$_root/$id/statement',
        query: {'month': month, 'format': 'PDF'},
        fallbackName: 'releve-$month.pdf',
      );

  @override
  Future<Result<CompanyBilling>> billing(String id) =>
      callJson(() => _dio.get<Object?>('$_root/$id/billing'), (data) => CompanyBilling.fromJson(data! as Json));

  @override
  Future<Result<DownloadedFile>> invoiceDocument(String id, CompanyInvoice invoice) =>
      downloadFile(_dio, '$_root/$id/invoices/${invoice.id}/document', fallbackName: '${invoice.number}.pdf');

  @override
  Future<Result<void>> payInvoice(String id, String invoiceId) =>
      callVoid(() => _dio.post<Object?>('$_root/$id/invoices/$invoiceId/pay'));
}

final companiesRepositoryProvider = Provider<CompaniesRepository>(
  (ref) => ApiCompaniesRepository(dio: ref.watch(dioProvider)),
);
