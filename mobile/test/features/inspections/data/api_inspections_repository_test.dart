import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/multipart_uploader.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/inspections/data/api_inspections_repository.dart';
import 'package:wayicar/features/inspections/domain/inspection.dart';
import 'package:wayicar/features/inspections/domain/inspections_repository.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../inspection_fixtures.dart';

T valueOf<T>(Result<T> result) => (result as Success<T>).value;

void main() {
  late FakeHttpAdapter adapter;
  late ApiInspectionsRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiInspectionsRepository(dio: fakeDio(adapter), delay: (_) async {});
  });

  RequestOptions last() => adapter.requests.last;

  test('reads both inspections, the report and the guided zones', () async {
    adapter.enqueueJson(200, overviewJson(checkIn: inspectionJson(status: 'ARCHIVED'), report: reportJson()));
    final overview = valueOf(await repository.overview('b1'));
    expect([last().method, last().path], ['GET', '/bookings/b1/inspections']);
    expect(overview.checkIn!.status, InspectionStatus.archived);
    expect(overview.checkIn!.photosByZone.length, 8);
    expect(overview.requiredZones.first, InspectionZone.front);
    expect(overview.report!.discrepancy, isFalse);
  });

  test('opens the return inspection', () async {
    adapter.enqueueJson(200, inspectionJson(phase: 'CHECK_OUT'));
    final inspection = valueOf(await repository.open('b1', InspectionPhase.checkOut));
    expect([last().method, last().path], ['POST', '/bookings/b1/inspections/check-out']);
    expect(inspection.phase, InspectionPhase.checkOut);
  });

  test('saves only the readings set', () async {
    adapter.enqueueJson(200, inspectionJson());
    await repository.saveReadings('b1', InspectionPhase.checkIn, const ReadingsUpdate(fuelLevel: FuelLevel.half));
    expect([last().method, last().path], ['PUT', '/bookings/b1/inspections/check-in/readings']);
    expect(last().data, {'fuelLevel': 'HALF'});
  });

  test('sends a zone photo with its time, position and idempotency key', () async {
    adapter.enqueueJson(201, mediaJson(zone: 'INTERIOR'));
    final photo = PendingInspectionPhoto(
      path: '/tmp/p.jpg',
      zone: InspectionZone.interior,
      capturedAt: DateTime.utc(2026, 10, 24, 8, 3),
      idempotencyKey: 'key-1',
      position: const CapturePosition(latitude: 6.36, longitude: 2.41, accuracyM: 12),
    );
    final media = valueOf(await repository.uploadPhoto(
      'b1',
      InspectionPhase.checkIn,
      photo,
      UploadFile(bytes: Uint8List.fromList([1, 2]), fileName: 'p.jpg', mediaType: 'image/jpeg'),
    ));
    expect(media.zone, InspectionZone.interior);
    expect(last().path, '/bookings/b1/inspections/check-in/media');
    expect(last().headers['Idempotency-Key'], 'key-1');
    final fields = Map.fromEntries((last().data as FormData).fields);
    expect(fields, {
      'zone': 'INTERIOR',
      'capturedAt': '2026-10-24T08:03:00.000Z',
      'latitude': '6.36',
      'longitude': '2.41',
      'accuracyM': '12',
    });
  });

  test('signs the version on screen', () async {
    adapter.enqueueJson(200, inspectionJson(status: 'PENDING_SIGNATURES', signedBy: ['OWNER']));
    await repository.sign('b1', InspectionPhase.checkIn, version: 7);
    expect([last().method, last().path], ['POST', '/bookings/b1/inspections/check-in/sign']);
    expect(last().data, {'version': 7});
  });

  test('declares a damage, refuses, answers the fees', () async {
    adapter.enqueueJson(201, damageJson(estimatedAmount: 45000));
    final damage = valueOf(await repository.declareDamage(
      'b1',
      InspectionPhase.checkOut,
      const DamageDraft(
        type: DamageType.scratchDent,
        severity: DamageSeverity.major,
        zone: InspectionZone.rear,
        description: ' Rayure ',
        mediaIds: ['m2'],
        estimatedAmount: 45000,
      ),
    ));
    expect(damage.estimatedAmount, 45000);
    expect(last().data, {
      'type': 'SCRATCH_DENT',
      'severity': 'MAJOR',
      'zone': 'REAR',
      'description': 'Rayure',
      'mediaIds': ['m2'],
      'estimatedAmount': 45000,
    });

    adapter.enqueueJson(200, inspectionJson(status: 'REFUSED'));
    await repository.refuse('b1', InspectionPhase.checkOut, 'Mauvais kilométrage');
    expect([last().path, last().data], ['/bookings/b1/inspections/check-out/refuse', {'reason': 'Mauvais kilométrage'}]);

    adapter.enqueueJson(200, reportJson(withFees: true, claimStatus: 'ACCEPTED', canRespond: false));
    final accepted = valueOf(await repository.acceptClaim('b1'));
    expect(last().path, '/bookings/b1/return-claim/accept');
    expect(accepted.claim!.status, ClaimStatus.accepted);

    adapter.enqueueJson(200, reportJson(withFees: true, claimStatus: 'CONTESTED', canRespond: false));
    await repository.contestClaim('b1', 'Déjà à moitié');
    expect([last().path, last().data], ['/bookings/b1/return-claim/contest', {'reason': 'Déjà à moitié'}]);
  });
}
