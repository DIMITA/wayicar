import 'package:flutter_riverpod/misc.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/clock.dart';
import 'package:wayicar/features/contracts/data/contracts_providers.dart';
import 'package:wayicar/features/contracts/domain/contract_codes.dart';
import 'package:wayicar/features/contracts/domain/contract_models.dart';
import 'package:wayicar/features/contracts/domain/contract_rules.dart';
import 'package:wayicar/features/contracts/domain/contracts_repository.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../bookings/booking_fakes.dart';
import '../payments/payment_fakes.dart';
import '../payments/payment_fixtures.dart';

class MockContractsRepository extends Mock implements ContractsRepository {}

/// 20 October 2026, 10:00 UTC.
final contractsNow = DateTime.utc(2026, 10, 20, 10);

void registerContractFallbacks() {
  registerFallbackValue(const ContractListFilter());
  registerFallbackValue(PdfVariant.original);
}

/// The API answers of a contract screen, scripted on [repository].
extension ContractAnswers on MockContractsRepository {
  void showContract(Map<String, dynamic> json) => when(
    () => bookingContract(json['bookingId'] as String),
  ).thenAnswer((_) async => Success(BookingContract.fromJson(json)));

  void showDocument(Map<String, dynamic> json) =>
      when(() => document(json['id'] as String)).thenAnswer((_) async => Success(ContractDocument.fromJson(json)));

  void showMyContracts(List<Map<String, dynamic>> items, {int? total}) =>
      when(
        () => myContracts(
          any(),
          page: any(named: 'page'),
          pageSize: any(named: 'pageSize'),
        ),
      ).thenAnswer(
        (_) async => Success(PagedResult.fromJson(pageJson(items, total: total), ContractDocumentSummary.fromJson)),
      );
}

/// Saved PDFs, by file name.
class SavedPdfs {
  final List<ContractPdf> files = [];

  Future<String> save(ContractPdf pdf) async {
    files.add(pdf);
    return '/documents/${pdf.filename}';
  }
}

List<Override> contractOverrides({
  required ContractsRepository repository,
  required InMemoryPaymentsLocalStore store,
  SavedPdfs? pdfs,
  AppUser? user,
  bool? online,
}) => [
  if (online != null) connectivityProvider.overrideWith((ref) => Stream.value(online)),
  contractsRepositoryProvider.overrideWithValue(repository),
  contractsLocalStoreProvider.overrideWithValue(store),
  contractPdfSaverProvider.overrideWithValue((pdfs ?? SavedPdfs()).save),
  profileRepositoryProvider.overrideWithValue(profileOf(user ?? verifiedUser())),
  clockProvider.overrideWithValue(() => contractsNow),
];
