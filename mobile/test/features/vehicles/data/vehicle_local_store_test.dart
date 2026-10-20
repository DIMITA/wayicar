import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/vehicles/data/vehicle_local_store.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_drafts.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_form.dart';

import '../vehicle_fixtures.dart';

void main() {
  late Directory dir;
  late Box<String> box;
  late HiveVehicleLocalStore store;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('wayicar_vehicle_hive');
    Hive.init(dir.path);
    box = await Hive.openBox<String>(HiveVehicleLocalStore.boxName);
    store = HiveVehicleLocalStore(box);
  });

  tearDown(() async {
    await Hive.deleteFromDisk();
    await dir.delete(recursive: true);
  });

  test('is empty initially', () {
    expect(store.readCatalog(), isNull);
    expect(store.readList('u1'), isNull);
    expect(store.readVehicle('u1', 'v1'), isNull);
    expect(store.readWizard('u1').isEmpty, isTrue);
    expect(store.readPhotoQueue('u1', 'v1'), isEmpty);
    expect(store.readDocumentDrafts('u1', 'v1'), isEmpty);
  });

  test('keeps the catalog, the list and a vehicle per user', () async {
    await store.writeCatalog(VehicleCatalog.fromJson(catalogJson()));
    await store.writeList('u1', [VehicleSummary.fromJson(summaryJson())]);
    await store.writeVehicle('u1', Vehicle.fromJson(vehicleJson()));

    expect(store.readCatalog()!.limits.maxPhotos, 20);
    expect(store.readList('u1')!.single.id, 'v1');
    expect(store.readList('u2'), isNull);
    expect(store.readVehicle('u1', 'v1')!.pricing.dailyPrice, 35000);
    expect(store.readVehicle('u2', 'v1'), isNull);
  });

  test('keeps the wizard draft and forgets it once empty', () async {
    final draft = VehicleWizardDraft(
      vehicleId: 'v1',
      step: WizardStep.location,
      form: const VehicleForm(values: {'brand': 'Toyota'}),
      unsynced: {VehicleSection.characteristics},
    );
    await store.writeWizard('u1', draft);

    final read = store.readWizard('u1');
    expect(read.vehicleId, 'v1');
    expect(read.step, WizardStep.location);
    expect(read.form['brand'], 'Toyota');
    expect(read.unsynced, {VehicleSection.characteristics});

    await store.writeWizard('u1', VehicleWizardDraft.empty);
    expect(box.containsKey('wizard:u1'), isFalse);
  });

  test('keeps the photo queue and the document drafts', () async {
    await store.writePhotoQueue('u1', 'v1', const [PendingPhoto(path: '/a.jpg', angle: PhotoAngle.rear)]);
    await store.writeDocumentDrafts('u1', 'v1', {
      VehicleDocumentType.insurance: const DocumentDraft(
        images: {DocumentSide.front: '/doc.jpg'},
        fields: {'expiryDate': '2027-10-20'},
      ),
    });

    expect(store.readPhotoQueue('u1', 'v1').single.angle, PhotoAngle.rear);
    final drafts = store.readDocumentDrafts('u1', 'v1');
    expect(drafts[VehicleDocumentType.insurance]!.images[DocumentSide.front], '/doc.jpg');
    expect(drafts[VehicleDocumentType.insurance]!.fields['expiryDate'], '2027-10-20');
  });

  test('ignores corrupted entries', () async {
    await box.put('catalog', 'not json');
    expect(store.readCatalog(), isNull);
  });
}
