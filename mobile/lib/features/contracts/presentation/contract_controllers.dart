import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../shared/data/offline_copy_store.dart';
import '../../../shared/models/paged_result.dart';
import '../../../shared/state/cached_resource.dart';
import '../../../shared/state/offline_guard.dart';
import '../../bookings/presentation/booking_detail_controller.dart';
import '../data/contracts_providers.dart';
import '../domain/contract_codes.dart';
import '../domain/contract_models.dart';
import '../domain/contract_rules.dart';
import '../domain/contracts_repository.dart';

const contractsPageSize = 20;

const pdfSaveFailure = AppFailure(
  code: 'PDF_SAVE_FAILED',
  message: 'Le PDF n’a pas pu être enregistré sur votre téléphone. Vérifiez l’espace disponible puis réessayez.',
);

ContractsRepository _repository(Ref ref) => ref.read(contractsRepositoryProvider);

Map<String, dynamic> _json(Object? json) => json as Map<String, dynamic>;

/// `GET /bookings/:id/contract`, readable offline from the last copy.
class BookingContractController extends CachedResourceController<BookingContract> {
  BookingContractController(this.bookingId);

  final String bookingId;

  @override
  OfflineCopyStore get localStore => ref.read(contractsLocalStoreProvider);

  @override
  String get cacheKey => 'booking:$bookingId';

  @override
  Future<Result<BookingContract>> fetch() => _repository(ref).bookingContract(bookingId);

  @override
  BookingContract decode(Object? json) => BookingContract.fromJson(_json(json));

  @override
  Object? encode(BookingContract value) => value.raw;
}

final bookingContractProvider = AsyncNotifierProvider.autoDispose
    .family<BookingContractController, Snapshot<BookingContract>, String>(BookingContractController.new);

/// One document: its exact text, readable offline once consulted. Asking
/// for a code, signing, refusing and downloading need the network: never
/// queued, the failure explains it.
class ContractDocumentController extends CachedResourceController<ContractDocument> {
  ContractDocumentController(this.documentId);

  final String documentId;

  @override
  OfflineCopyStore get localStore => ref.read(contractsLocalStoreProvider);

  @override
  String get cacheKey => 'document:$documentId';

  @override
  Future<Result<ContractDocument>> fetch() => _repository(ref).document(documentId);

  @override
  ContractDocument decode(Object? json) => ContractDocument.fromJson(_json(json));

  @override
  Object? encode(ContractDocument value) => value.raw;

  Future<(SignatureCodeTicket?, AppFailure?)> requestCode() async {
    if (offlineGuard(ref) case final offline?) return (null, offline);
    return switch (await _repository(ref).requestSignatureCode(documentId)) {
      Success(:final value) => (value, null),
      Failure(:final failure) => (null, failure),
    };
  }

  /// Signs the version on screen: its fingerprint is the one sent. [code]
  /// is null when the API asks for none (`signature.otpRequired`).
  Future<AppFailure?> sign(String? code) async {
    final read = state.value?.value.summary;
    if (read == null) return null;
    if (offlineGuard(ref) case final offline?) return offline;
    return _change(_repository(ref).sign(documentId, documentSha256: read.sha256, code: code));
  }

  Future<AppFailure?> refuse(String? reason) async {
    if (offlineGuard(ref) case final offline?) return offline;
    return _change(_repository(ref).refuse(documentId, reason: reason));
  }

  /// The path of the saved file.
  Future<(String?, AppFailure?)> downloadPdf(PdfVariant variant) async {
    if (offlineGuard(ref) case final offline?) return (null, offline);
    final result = await _repository(ref).pdf(documentId, variant);
    if (result case Failure(:final failure)) return (null, failure);
    try {
      return (await ref.read(contractPdfSaverProvider)((result as Success<ContractPdf>).value), null);
    } on FileSystemException {
      return (null, pdfSaveFailure);
    }
  }

  Future<AppFailure?> _change(Future<Result<ContractDocument>> call) async {
    final result = await call;
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        show(value);
        _invalidateViews(value.summary.bookingId);
        return null;
      case Failure(:final failure):
        final issue = SignatureIssue.fromCode(failure.code);
        // The text or the status moved: what is on screen must follow.
        if (issue == SignatureIssue.documentChanged || issue == SignatureIssue.closed) {
          await refresh();
          if (ref.mounted) _invalidateViews(state.value?.value.summary.bookingId);
        }
        return failure;
    }
  }

  /// The booking, its contract and « Mes contrats » show the signatures.
  void _invalidateViews(String? bookingId) {
    if (bookingId != null && bookingId.isNotEmpty) {
      ref.invalidate(bookingContractProvider(bookingId));
      ref.invalidate(bookingDetailProvider(bookingId));
    }
    ref.invalidate(myContractsProvider);
  }
}

final contractDocumentProvider = AsyncNotifierProvider.autoDispose
    .family<ContractDocumentController, Snapshot<ContractDocument>, String>(ContractDocumentController.new);

class ContractListFilterController extends Notifier<ContractListFilter> {
  @override
  ContractListFilter build() => const ContractListFilter();

  void set(ContractListFilter filter) => state = filter;
}

final contractListFilterProvider = NotifierProvider<ContractListFilterController, ContractListFilter>(
  ContractListFilterController.new,
);

/// MFC-07E · « Mes contrats »: documents in force, newest first.
class MyContractsController extends PagedController<ContractDocumentSummary> {
  ContractListFilter _filter = const ContractListFilter();

  @override
  OfflineCopyStore get localStore => ref.read(contractsLocalStoreProvider);

  @override
  String get cacheKey => 'mine:${_filter.key}';

  @override
  PagedState<ContractDocumentSummary> build() {
    _filter = ref.watch(contractListFilterProvider);
    return super.build();
  }

  @override
  Future<Result<PagedResult<ContractDocumentSummary>>> fetchPage(int page) =>
      _repository(ref).myContracts(_filter, page: page, pageSize: contractsPageSize);

  @override
  ContractDocumentSummary decodeItem(Map<String, dynamic> json) => ContractDocumentSummary.fromJson(json);

  @override
  Map<String, dynamic> rawOf(ContractDocumentSummary item) => item.raw;
}

final myContractsProvider = NotifierProvider.autoDispose<MyContractsController, PagedState<ContractDocumentSummary>>(
  MyContractsController.new,
);

/// Fingerprints recomputed now by the API: never cached.
final contractIntegrityProvider = FutureProvider.autoDispose.family<ContractIntegrity, String>((ref, documentId) async {
  return switch (await ref.watch(contractsRepositoryProvider).integrity(documentId)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});

/// The simplified proof file of the parties.
final contractProofProvider = FutureProvider.autoDispose.family<ContractProof, String>((ref, documentId) async {
  return switch (await ref.watch(contractsRepositoryProvider).proof(documentId)) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});
