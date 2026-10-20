import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_document_form.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_records.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_catalog_controller.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_documents_controller.dart';
import 'package:wayicar/shared/media/photo_capture.dart';

import '../../../helpers/test_container.dart';
import '../vehicle_fakes.dart';
import '../vehicle_fixtures.dart';

void main() {
  setUpAll(registerVehicleFallbacks);

  late MockVehicleRepository repository;
  late InMemoryVehicleLocalStore store;
  late FakeKycPhotoCapture capture;
  late ProviderContainer container;

  setUp(() {
    repository = MockVehicleRepository();
    store = InMemoryVehicleLocalStore()..catalog = VehicleCatalog.fromJson(catalogJson());
    capture = FakeKycPhotoCapture();
    when(() => repository.fetchCatalog()).thenAnswer((_) async => Success(VehicleCatalog.fromJson(catalogJson())));
    when(() => repository.fetchDocuments('v1')).thenAnswer((_) async => Success([
          VehicleDocument.fromJson(documentJson(id: 'd2', status: 'REJECTED', validity: 'REJECTED', rejectionReason: 'UNREADABLE')),
          VehicleDocument.fromJson(documentJson(id: 'd1', status: 'REPLACED', validity: 'VALID')),
        ]));
    container = makeContainer(
      signedIn: true,
      overrides: vehicleOverrides(repository: repository, store: store, capture: capture),
    );
  });

  VehicleDocumentsController controller() => container.read(vehicleDocumentsProvider('v1').notifier);
  DocumentsState state() => container.read(vehicleDocumentsProvider('v1'));

  Future<void> loaded() async {
    container.read(vehicleDocumentsProvider('v1'));
    await container.read(vehicleCatalogProvider.future);
    await controller().load();
  }

  test('the current version of a type is the newest one still in force', () async {
    await loaded();

    expect(state().current(VehicleDocumentType.insurance)!.id, 'd2');
    expect(state().current(VehicleDocumentType.registration), isNull);
  });

  test('keeps the photos and values in Hive as they are entered', () async {
    await loaded();

    await controller().capture(VehicleDocumentType.insurance, DocumentSide.front, CaptureSource.camera);
    await controller().saveFields(VehicleDocumentType.insurance, const {DocumentFields.expiryDate: '2027-10-20'});

    final draft = store.documentDrafts['$vehicleUserId:v1']![VehicleDocumentType.insurance]!;
    expect(draft.images[DocumentSide.front], '/photos/photo_0.jpg');
    expect(draft.fields[DocumentFields.expiryDate], '2027-10-20');
  });

  test('refuses to send without the front photo or the expiry date', () async {
    await loaded();

    expect(await controller().upload(VehicleDocumentType.insurance), isFalse);
    expect(state().upload.failure!.message, 'Ajoutez la photo du document (recto).');

    await controller().capture(VehicleDocumentType.insurance, DocumentSide.front, CaptureSource.camera);
    expect(await controller().upload(VehicleDocumentType.insurance), isFalse);
    expect(state().upload.failure!.message, 'Indiquez la date d’expiration de ce document.');
    verifyNever(() => repository.uploadDocument(any(), type: any(named: 'type'), fields: any(named: 'fields'), front: any(named: 'front')));
  });

  test('sends the document, then forgets the draft and reloads', () async {
    when(() => repository.uploadDocument(
          'v1',
          type: VehicleDocumentType.insurance,
          fields: any(named: 'fields'),
          front: any(named: 'front'),
          back: any(named: 'back'),
          onProgress: any(named: 'onProgress'),
        )).thenAnswer((_) async => Success(VehicleDocument.fromJson(documentJson())));
    await loaded();
    await controller().capture(VehicleDocumentType.insurance, DocumentSide.front, CaptureSource.gallery);
    await controller().saveFields(VehicleDocumentType.insurance, const {DocumentFields.expiryDate: '2027-10-20'});

    expect(await controller().upload(VehicleDocumentType.insurance), isTrue);

    verify(() => repository.uploadDocument(
          'v1',
          type: VehicleDocumentType.insurance,
          fields: {DocumentFields.expiryDate: '2027-10-20'},
          front: any(named: 'front'),
          back: null,
          onProgress: any(named: 'onProgress'),
        )).called(1);
    expect(state().drafts[VehicleDocumentType.insurance], isNull);
    expect(capture.deleted, ['/photos/photo_0.jpg']);
    verify(() => repository.fetchDocuments('v1')).called(greaterThanOrEqualTo(2));
  });

  test('offline, keeps the draft for later', () async {
    when(() => repository.uploadDocument(
          any(),
          type: any(named: 'type'),
          fields: any(named: 'fields'),
          front: any(named: 'front'),
          back: any(named: 'back'),
          onProgress: any(named: 'onProgress'),
        )).thenAnswer((_) async => const Failure(offlineFailure));
    await loaded();
    store.documentDrafts['$vehicleUserId:v1'] = {
      VehicleDocumentType.registration: const DocumentDraft(
        images: {DocumentSide.front: '/cg.jpg'},
        fields: {DocumentFields.holderName: 'Awa Koné'},
      ),
    };
    container.invalidate(vehicleDocumentsProvider('v1'));
    await loaded();

    expect(await controller().upload(VehicleDocumentType.registration), isFalse);

    expect(state().upload.failure, offlineFailure);
    expect(state().drafts[VehicleDocumentType.registration], isNotNull);
  });

  test('withdraws a version in review', () async {
    when(() => repository.withdrawDocument('v1', 'd2')).thenAnswer((_) async => const Success(null));
    await loaded();

    expect(await controller().withdraw('d2'), isNull);
    verify(() => repository.withdrawDocument('v1', 'd2')).called(1);
  });
}
