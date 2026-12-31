import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/data/json_api.dart';
import '../data/api_companies_repository.dart';
import '../domain/company.dart';

final myCompaniesProvider = FutureProvider.autoDispose<List<CompanyMembership>>(
  (ref) async => unwrap(await ref.watch(companiesRepositoryProvider).mine()),
);

final companyProvider = FutureProvider.autoDispose.family<Company, String>(
  (ref, id) async => unwrap(await ref.watch(companiesRepositoryProvider).company(id)),
);

final companyBillingProvider = FutureProvider.autoDispose.family<CompanyBilling, String>(
  (ref, id) async => unwrap(await ref.watch(companiesRepositoryProvider).billing(id)),
);

/// [month]: « 2026-12 ».
final companyUsageProvider = FutureProvider.autoDispose.family<CompanyUsage, ({String id, String month})>(
  (ref, key) async => unwrap(await ref.watch(companiesRepositoryProvider).usage(key.id, key.month)),
);
