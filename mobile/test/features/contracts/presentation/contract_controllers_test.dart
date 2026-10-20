import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/bookings/data/booking_local_store.dart';
import 'package:wayicar/features/bookings/data/booking_providers.dart';
import 'package:wayicar/features/contracts/domain/contract_codes.dart';
import 'package:wayicar/features/contracts/domain/contract_models.dart';
import 'package:wayicar/features/contracts/domain/contract_rules.dart';
import 'package:wayicar/features/contracts/presentation/contract_controllers.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart' show PagedResult;
import 'package:wayicar/features/profile/presentation/current_user_controller.dart';

import '../../../helpers/test_container.dart';
import '../../payments/payment_fakes.dart';
import '../../payments/payment_fixtures.dart';
import '../contract_fakes.dart';
import '../contract_fixtures.dart';

void main() {
  setUpAll(registerContractFallbacks);

  late MockContractsRepository repository;
  late InMemoryPaymentsLocalStore store;
  late SavedPdfs pdfs;

  setUp(() {
    repository = MockContractsRepository();
    store = InMemoryPaymentsLocalStore();
    pdfs = SavedPdfs();
  });

  final savedAt = DateTime.utc(2026, 10, 19, 18);

  Future<ProviderContainer> container({bool online = true}) async {
    final c = makeContainer(
      signedIn: true,
      overrides: contractOverrides(repository: repository, store: store, pdfs: pdfs, online: online),
    );
    await c.read(currentUserProvider.future);
    c.listen(isOfflineProvider, (_, _) {});
    await c.read(connectivityProvider.future);
    return c;
  }

  Future<void> listen(ProviderContainer c, ProviderListenable<Object?> provider) async {
    c.listen(provider, (_, _) {});
    await pumpEventQueue();
  }

  group('contract of a booking', () {
    test('reads the API and keeps a copy', () async {
      repository.showContract(bookingContractJson());
      final c = await container();
      await listen(c, bookingContractProvider('b1'));

      final snapshot = c.read(bookingContractProvider('b1')).value!;
      expect(snapshot.value.documents.single.id, 'd1');
      expect(snapshot.savedAt, isNull);
      expect(store.copies['u1:booking:b1'], isNotNull);
    });

    test('offline, shows the copy with its date', () async {
      store.copies['u1:booking:b1'] = Cached(bookingContractJson(), savedAt);
      when(
        () => repository.bookingContract('b1'),
      ).thenAnswer((_) async => const Failure(AppFailure(code: AppFailure.networkCode, message: 'x')));
      final c = await container(online: false);
      await listen(c, bookingContractProvider('b1'));

      final snapshot = c.read(bookingContractProvider('b1')).value!;
      expect(snapshot.savedAt, savedAt);
      expect(snapshot.value.number, 'CT-7K3M9QXA');
    });
  });

  group('document', () {
    test('a document read once is readable offline', () async {
      store.copies['u1:document:d1'] = Cached(documentDetailJson(), savedAt);
      when(
        () => repository.document('d1'),
      ).thenAnswer((_) async => const Failure(AppFailure(code: AppFailure.networkCode, message: 'x')));
      final c = await container(online: false);
      await listen(c, contractDocumentProvider('d1'));

      final snapshot = c.read(contractDocumentProvider('d1')).value!;
      expect(snapshot.savedAt, savedAt);
      expect(snapshot.value.sections, hasLength(2));
    });

    test('asks for a code', () async {
      repository.showDocument(documentDetailJson());
      when(() => repository.requestSignatureCode('d1')).thenAnswer(
        (_) async =>
            Success(SignatureCodeTicket.fromJson({'expiresInSeconds': 600, 'phoneMasked': '+229 01 ** ** 00 02'})),
      );
      final c = await container();
      await listen(c, contractDocumentProvider('d1'));

      final (ticket, failure) = await c.read(contractDocumentProvider('d1').notifier).requestCode();
      expect(failure, isNull);
      expect(ticket!.phoneMasked, '+229 01 ** ** 00 02');
    });

    test('signs the version read, then shows the answer', () async {
      repository.showDocument(documentDetailJson());
      when(() => repository.sign('d1', documentSha256: sha, code: '123456')).thenAnswer(
        (_) async => Success(
          ContractDocument.fromJson(documentDetailJson(status: 'PARTIALLY_SIGNED', actions: const ['DOWNLOAD'])),
        ),
      );
      final c = await container();
      await listen(c, contractDocumentProvider('d1'));

      final failure = await c.read(contractDocumentProvider('d1').notifier).sign('123456');
      expect(failure, isNull);
      expect(c.read(contractDocumentProvider('d1')).value!.value.summary.status, ContractStatus.partiallySigned);
      verify(() => repository.sign('d1', documentSha256: sha, code: '123456')).called(1);
    });

    test('a changed document is reloaded and the failure returned', () async {
      repository.showDocument(documentDetailJson());
      when(
        () => repository.sign(
          any(),
          documentSha256: any(named: 'documentSha256'),
          code: any(named: 'code'),
        ),
      ).thenAnswer((_) async => const Failure(AppFailure(code: 'CONTRACT_DOCUMENT_MISMATCH', message: 'Rechargez.')));
      final c = await container();
      await listen(c, contractDocumentProvider('d1'));
      clearInteractions(repository);

      final failure = await c.read(contractDocumentProvider('d1').notifier).sign('123456');
      expect(failure!.code, 'CONTRACT_DOCUMENT_MISMATCH');
      verify(() => repository.document('d1')).called(1);
    });

    test('a wrong code does not reload', () async {
      repository.showDocument(documentDetailJson());
      when(
        () => repository.sign(
          any(),
          documentSha256: any(named: 'documentSha256'),
          code: any(named: 'code'),
        ),
      ).thenAnswer((_) async => const Failure(AppFailure(code: 'OTP_INVALID', message: 'Code incorrect.')));
      final c = await container();
      await listen(c, contractDocumentProvider('d1'));
      clearInteractions(repository);

      expect((await c.read(contractDocumentProvider('d1').notifier).sign('000000'))!.code, 'OTP_INVALID');
      verifyNever(() => repository.document('d1'));
    });

    test('offline, signing and refusing are never queued', () async {
      store.copies['u1:document:d1'] = Cached(documentDetailJson(), savedAt);
      when(
        () => repository.document('d1'),
      ).thenAnswer((_) async => const Failure(AppFailure(code: AppFailure.networkCode, message: 'x')));
      final c = await container(online: false);
      await listen(c, contractDocumentProvider('d1'));
      final notifier = c.read(contractDocumentProvider('d1').notifier);

      expect((await notifier.sign('123456'))!.code, offlineActionFailure.code);
      expect((await notifier.refuse('Motif'))!.code, offlineActionFailure.code);
      expect((await notifier.requestCode()).$2!.code, offlineActionFailure.code);
      verifyNever(
        () => repository.sign(
          any(),
          documentSha256: any(named: 'documentSha256'),
          code: any(named: 'code'),
        ),
      );
      verifyNever(() => repository.refuse(any(), reason: any(named: 'reason')));
    });

    test('refuses with a reason', () async {
      repository.showDocument(documentDetailJson());
      when(() => repository.refuse('d1', reason: 'Prix différent')).thenAnswer(
        (_) async =>
            Success(ContractDocument.fromJson(documentDetailJson(status: 'REFUSED', actions: const ['DOWNLOAD']))),
      );
      final c = await container();
      await listen(c, contractDocumentProvider('d1'));

      expect(await c.read(contractDocumentProvider('d1').notifier).refuse('Prix différent'), isNull);
      expect(c.read(contractDocumentProvider('d1')).value!.value.summary.status, ContractStatus.refused);
    });

    test('downloads and saves the PDF', () async {
      repository.showDocument(documentDetailJson());
      when(() => repository.pdf('d1', PdfVariant.signed)).thenAnswer(
        (_) async => Success(ContractPdf(bytes: Uint8List.fromList([1]), filename: 'CT-7K3M9QXA-signe.pdf')),
      );
      final c = await container();
      await listen(c, contractDocumentProvider('d1'));

      final (path, failure) = await c.read(contractDocumentProvider('d1').notifier).downloadPdf(PdfVariant.signed);
      expect(failure, isNull);
      expect(path, '/documents/CT-7K3M9QXA-signe.pdf');
      expect(pdfs.files.single.filename, 'CT-7K3M9QXA-signe.pdf');
    });
  });

  group('my contracts', () {
    test('loads the first page of the filter, keeps it, then the next', () async {
      when(() => repository.myContracts(any(), page: 1, pageSize: contractsPageSize)).thenAnswer(
        (_) async =>
            Success(PagedResult.fromJson(pageJson([documentJson()], total: 21), ContractDocumentSummary.fromJson)),
      );
      when(() => repository.myContracts(any(), page: 2, pageSize: contractsPageSize)).thenAnswer(
        (_) async => Success(
          PagedResult.fromJson(
            pageJson([documentJson(id: 'd2')], total: 21, page: 2),
            ContractDocumentSummary.fromJson,
          ),
        ),
      );
      final c = await container();
      await listen(c, myContractsProvider);

      expect(c.read(myContractsProvider).items.value!.single.id, 'd1');
      expect(store.copies['u1:mine:ALL:all']!.value, hasLength(1));
      await c.read(myContractsProvider.notifier).loadMore();
      expect(c.read(myContractsProvider).items.value!.map((d) => d.id), ['d1', 'd2']);
    });

    test('a filter is sent to the API', () async {
      repository.showMyContracts(const []);
      final c = await container();
      await listen(c, myContractsProvider);

      const filter = ContractListFilter(kind: ContractKind.amendment, group: ContractStatusGroup.toSign);
      c.read(contractListFilterProvider.notifier).set(filter);
      await pumpEventQueue();
      verify(() => repository.myContracts(filter, page: 1, pageSize: contractsPageSize)).called(1);
    });
  });
}
