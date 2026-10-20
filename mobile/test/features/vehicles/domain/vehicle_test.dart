import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/search/domain/search_criteria.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';

import '../vehicle_fixtures.dart';

void main() {
  group('Vehicle.fromJson (owner view)', () {
    test('reads the characteristics, location, pricing and readiness', () {
      final vehicle = Vehicle.fromJson(vehicleJson());

      expect(vehicle.title, 'Toyota Corolla · 2019');
      expect(vehicle.status, VehicleStatus.draft);
      expect(vehicle.location.city, 'Cotonou');
      expect(vehicle.location.timezone, 'Africa/Porto-Novo');
      expect(vehicle.location.hasCoordinates, isTrue);
      expect(vehicle.pricing.dailyPrice, 35000);
      expect(vehicle.pricing.includedKmPerDay, 200);
      expect(vehicle.options.single.unit, OptionUnit.perDay);
      expect(vehicle.photos.single.angle, PhotoAngle.front);
      expect(vehicle.requiredDocuments.map((d) => d.validity),
          [DocumentValidity.valid, DocumentValidity.absent]);
      expect(vehicle.readiness.ready, isFalse);
      expect(vehicle.readiness.photoCount, 1);
      expect(vehicle.readiness.documentsMissing, [VehicleDocumentType.insurance]);
      expect(vehicle.toJson()['id'], 'v1');
    });

    test('lists what is left to do, in French', () {
      final vehicle = Vehicle.fromJson(vehicleJson(readiness: {
        'ready': false,
        'missingFields': ['dailyPrice', 'location', 'description'],
        'technicalIssues': ['EXTRA_KM_PRICE_REQUIRED'],
        'documents': {'missing': ['INSURANCE'], 'expired': ['REGISTRATION'], 'rejected': [], 'inReview': ['MANDATE']},
        'photos': {'count': 3, 'min': 5},
      }));

      final todo = vehicle.readiness.todo;

      expect(todo.map((t) => t.label), [
        'Prix journalier',
        'Position du lieu de remise',
        'Description (30 caractères minimum)',
        'Indiquez le prix du kilomètre supplémentaire.',
        'Ajoutez 2 photos (5 minimum)',
        'Attestation d’assurance : à ajouter',
        'Carte grise : document expiré, à renouveler',
      ]);
      expect(todo.map((t) => t.section), [
        VehicleSection.pricing,
        VehicleSection.location,
        VehicleSection.characteristics,
        VehicleSection.pricing,
        VehicleSection.photos,
        VehicleSection.documents,
        VehicleSection.documents,
      ]);
      expect(vehicle.readiness.waiting, ['Mandat du propriétaire : en analyse']);
    });

    test('keeps the moderation decision', () {
      final vehicle = Vehicle.fromJson(vehicleJson(
        status: 'CHANGES_REQUESTED',
        decision: {'code': 'PHOTOS_NON_COMPLIANT', 'message': 'Photos non conformes.', 'comment': 'Floues.'},
      ));

      expect(vehicle.decision!.message, 'Photos non conformes.');
      expect(vehicle.decision!.comment, 'Floues.');
      expect(vehicle.decision!.documentsExpired, isFalse);
    });
  });

  group('status capabilities (API transitions)', () {
    test('only drafts, changes requested and refused listings can be submitted', () {
      expect(VehicleStatus.values.where((s) => s.canSubmit),
          [VehicleStatus.draft, VehicleStatus.changesRequested, VehicleStatus.rejected]);
    });

    test('a suspended listing can be neither archived nor deleted', () {
      expect(VehicleStatus.suspended.canArchive, isFalse);
      expect(VehicleStatus.suspended.canDelete, isFalse);
      expect(VehicleStatus.archived.canDelete, isTrue);
      expect(VehicleStatus.archived.canArchive, isFalse);
    });

    test('archived and deleted listings can be restored', () {
      expect(VehicleStatus.values.where((s) => s.canRestore), [VehicleStatus.archived, VehicleStatus.deleted]);
    });

    test('the listing is frozen during review, archived or deleted', () {
      expect(VehicleStatus.values.where((s) => !s.canEdit),
          [VehicleStatus.pendingReview, VehicleStatus.archived, VehicleStatus.deleted]);
    });

    test('every status has a French label and unknown values fall back to draft', () {
      expect(VehicleStatus.values.map((s) => s.label), everyElement(isNotEmpty));
      expect(VehicleStatus.fromApi('SOMETHING'), VehicleStatus.draft);
    });
  });

  test('VehicleSummary reads the list item', () {
    final summary = VehicleSummary.fromJson(summaryJson(status: 'PUBLISHED'));

    expect(summary.title, 'Toyota Corolla · 2019');
    expect(summary.status, VehicleStatus.published);
    expect(summary.dailyPrice, 35000);
  });

  test('VehicleCatalog reads the limits and groups', () {
    final catalog = VehicleCatalog.fromJson(catalogJson());

    expect(catalog.limits.minPhotos, 5);
    expect(catalog.limits.maxDailyPrice, 500000);
    expect(catalog.equipment.keys, ['COMFORT', 'SAFETY']);
    expect(catalog.options['SERVICE'], contains('FULL_TANK'));
    expect(catalog.ownerMaintenanceTypes, isNot(contains(MaintenanceType.administrativeImmobilisation)));
    expect(catalog.toJson(), catalogJson());
  });

  test('codes have French labels with a readable fallback', () {
    expect(equipmentLabel('AIR_CONDITIONING'), 'Climatisation');
    expect(optionLabel('CHILD_SEAT'), 'Siège enfant');
    expect(categoryLabel('SUV'), 'SUV');
    expect(equipmentLabel('HEATED_SEATS'), 'Heated seats');
  });

  test('a refused photo has no URL; the public location carries its approximate point', () {
    final photo = VehiclePhoto.fromJson(photoJson(status: 'REJECTED'));
    expect(photo.url, isNull);
    expect(photo.isWithdrawn, isTrue);
    expect(VehiclePhoto.fromJson(photoJson()).isWithdrawn, isFalse);

    final location = VehicleLocation.fromJson({
      'city': 'Cotonou',
      'approximate': {'latitude': 6.35, 'longitude': 2.38},
    });
    expect(location.approximate, const GeoPoint(6.35, 2.38));
    expect(VehicleLocation.fromJson({'approximate': null}).approximate, isNull);
  });
}
