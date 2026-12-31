import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/network/retry_interceptor.dart';
import 'package:wayicar/features/vehicles/data/api_vehicle_repository.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_calendar.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_repository.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_time.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../vehicle_fixtures.dart';

T valueOf<T>(Result<T> result) => (result as Success<T>).value;

void main() {
  late FakeHttpAdapter adapter;
  late ApiVehicleRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiVehicleRepository(dio: fakeDio(adapter), delay: (_) async {});
  });

  RequestOptions last() => adapter.requests.last;

  final file = UploadFile(bytes: Uint8List.fromList([1]), fileName: 'a.jpg', mediaType: 'image/jpeg');
  final period = Period(DateTime.utc(2026, 11, 2, 23), DateTime.utc(2026, 11, 4, 23));

  group('listing', () {
    test('catalog is public reference data', () async {
      adapter.enqueueJson(200, catalogJson());
      expect(valueOf(await repository.fetchCatalog()).limits.minPhotos, 5);
      expect(last().path, '/vehicles/catalog');
    });

    test('lists my vehicles', () async {
      adapter.enqueueJson(200, [summaryJson(), summaryJson(id: 'v2', status: 'PUBLISHED')]);
      final list = valueOf(await repository.fetchMine());
      expect(list.map((v) => v.status), [VehicleStatus.draft, VehicleStatus.published]);
      expect(last().path, '/me/vehicles');
    });

    test('creates a draft', () async {
      adapter.enqueueJson(201, vehicleJson());
      final vehicle = valueOf(await repository.create({'brand': 'Toyota'}));
      expect(vehicle.id, 'v1');
      expect(last().method, 'POST');
      expect(last().data, {'brand': 'Toyota'});
    });

    test('patches, replaces features and pricing', () async {
      adapter
        ..enqueueJson(200, vehicleJson())
        ..enqueueJson(200, vehicleJson())
        ..enqueueJson(200, vehicleJson());

      await repository.update('v1', {'color': null});
      expect([last().method, last().path, last().data], ['PATCH', '/me/vehicles/v1', {'color': null}]);
      await repository.updateFeatures('v1', {'equipment': <String>[]});
      expect([last().method, last().path], ['PUT', '/me/vehicles/v1/features']);
      await repository.updatePricing('v1', {'dailyPrice': 35000});
      expect([last().method, last().path], ['PUT', '/me/vehicles/v1/pricing']);
    });

    test('submits, archives, restores and deletes', () async {
      adapter
        ..enqueueJson(200, vehicleJson(status: 'PENDING_REVIEW'))
        ..enqueueJson(200, vehicleJson(status: 'ARCHIVED'))
        ..enqueueJson(200, vehicleJson())
        ..enqueueJson(204);

      expect(valueOf(await repository.submit('v1')).status, VehicleStatus.pendingReview);
      expect(last().path, '/me/vehicles/v1/submit');
      expect(valueOf(await repository.archive('v1')).status, VehicleStatus.archived);
      expect(last().path, '/me/vehicles/v1/archive');
      await repository.restore('v1');
      expect(last().path, '/me/vehicles/v1/restore');
      expect(await repository.delete('v1'), isA<Success<void>>());
      expect([last().method, last().path], ['DELETE', '/me/vehicles/v1']);
    });

    test('reads the history and tells the owner’s own actions', () async {
      adapter.enqueueJson(200, [
        historyJson(details: {
          'changes': {'color': {'from': 'Gris', 'to': 'Noir'}},
        }),
        {...historyJson(action: 'APPROVE', fromStatus: 'PENDING_REVIEW', toStatus: 'PUBLISHED'), 'actorId': 'admin'},
      ]);
      final history = valueOf(await repository.fetchHistory('v1', ownerId: 'u1'));
      expect(history.first.changedFields, ['color']);
      expect(history.first.byOwner, isTrue);
      expect(history.last.byOwner, isFalse);
      expect(history.last.toStatus, VehicleStatus.published);
    });

    test('maps an API refusal to its French message', () async {
      adapter.enqueueJson(409, {
        'statusCode': 409,
        'code': 'PLATE_ALREADY_USED',
        'message': 'Cette immatriculation est déjà enregistrée sur Wayicar.',
      });
      final result = await repository.create({});
      expect((result as Failure<Vehicle>).failure.code, 'PLATE_ALREADY_USED');
    });
  });

  group('photos', () {
    test('uploads a photo with its angle', () async {
      adapter.enqueueJson(201, [photoJson(), photoJson(id: 'p2', position: 1)]);
      final photos = valueOf(await repository.uploadPhoto('v1', file, angle: PhotoAngle.rear));
      expect(photos, hasLength(2));
      final form = last().data as FormData;
      expect(last().path, '/me/vehicles/v1/photos');
      expect(form.fields.single.key, 'angle');
      expect(form.fields.single.value, 'REAR');
      expect(form.files.single.key, 'file');
    });

    test('retries an upload cut by the network', () async {
      adapter
        ..enqueueError(DioExceptionType.connectionError)
        ..enqueueJson(201, [photoJson()]);
      expect(await repository.uploadPhoto('v1', file), isA<Success<List<VehiclePhoto>>>());
      expect(adapter.requests, hasLength(2));
    });

    test('reorders, sets the main photo and deletes', () async {
      adapter
        ..enqueueJson(200, [photoJson()])
        ..enqueueJson(200, [photoJson()])
        ..enqueueJson(200, [photoJson()]);
      await repository.reorderPhotos('v1', ['p2', 'p1']);
      expect([last().method, last().path, last().data], ['PUT', '/me/vehicles/v1/photos/order', {'photoIds': ['p2', 'p1']}]);
      await repository.setMainPhoto('v1', 'p2');
      expect([last().method, last().path], ['POST', '/me/vehicles/v1/photos/p2/main']);
      await repository.deletePhoto('v1', 'p2');
      expect([last().method, last().path], ['DELETE', '/me/vehicles/v1/photos/p2']);
    });
  });

  group('documents', () {
    test('uploads the front, back and fields', () async {
      adapter.enqueueJson(201, documentJson());
      final document = valueOf(await repository.uploadDocument(
        'v1',
        type: VehicleDocumentType.insurance,
        fields: const {'expiryDate': '2027-10-20'},
        front: file,
        back: file,
      ));
      expect(document.validity, DocumentValidity.inReview);
      final form = last().data as FormData;
      expect({for (final f in form.fields) f.key: f.value}, {'type': 'INSURANCE', 'expiryDate': '2027-10-20'});
      expect(form.files.map((f) => f.key), ['front', 'back']);
    });

    test('lists and withdraws documents', () async {
      adapter
        ..enqueueJson(200, [documentJson(), documentJson(id: 'd2', type: 'REGISTRATION', status: 'ACCEPTED', validity: 'VALID')])
        ..enqueueJson(204);
      expect(valueOf(await repository.fetchDocuments('v1')), hasLength(2));
      await repository.withdrawDocument('v1', 'd1');
      expect([last().method, last().path], ['DELETE', '/me/vehicles/v1/documents/d1']);
    });
  });

  group('calendar', () {
    test('reads a window with ISO instants', () async {
      adapter.enqueueJson(200, calendarJson(entries: [entryJson()]));
      final calendar = valueOf(await repository.fetchCalendar('v1', period));
      expect(calendar.entries.single.type, CalendarEntryType.blocked);
      expect(last().queryParameters, {'from': '2026-11-02T23:00:00.000Z', 'to': '2026-11-04T23:00:00.000Z'});
    });

    test('creates and removes a block', () async {
      adapter
        ..enqueueJson(201, {'id': 'b1', 'startAt': '2026-11-02T23:00:00.000Z', 'endAt': '2026-11-04T23:00:00.000Z', 'note': 'Voyage', 'createdAt': '2026-10-20T10:00:00.000Z'})
        ..enqueueJson(204);
      final block = valueOf(await repository.createBlock('v1', period: period, note: 'Voyage'));
      expect(block.type, CalendarEntryType.blocked);
      expect(last().data, {'startAt': '2026-11-02T23:00:00.000Z', 'endAt': '2026-11-04T23:00:00.000Z', 'note': 'Voyage'});
      await repository.deleteBlock('v1', 'b1');
      expect([last().method, last().path], ['DELETE', '/me/vehicles/v1/blocks/b1']);
    });

    test('keeps the booking ids of a conflict', () async {
      adapter.enqueueJson(409, {
        'statusCode': 409,
        'code': 'CALENDAR_BOOKING_CONFLICT',
        'message': 'Cette période chevauche une réservation.',
        'details': {'bookingIds': ['bk1']},
      });
      final failure = (await repository.createBlock('v1', period: period) as Failure<CalendarEntry>).failure;
      expect(failure.details?['bookingIds'], ['bk1']);
    });
  });

  group('pricing rules and quote', () {
    test('lists, creates and deletes rules', () async {
      adapter
        ..enqueueJson(200, [priceRuleJson(), priceRuleJson(id: 'r2', kind: 'PROMOTION', dailyPrice: null, discountPercent: 15)])
        ..enqueueJson(201, priceRuleJson())
        ..enqueueJson(204);
      final rules = valueOf(await repository.fetchPriceRules('v1'));
      expect(rules.last.kind, PriceRuleKind.promotion);
      expect(rules.last.discountPercent, 15);
      await repository.createPriceRule('v1', {'kind': 'SEASONAL'});
      expect([last().method, last().path], ['POST', '/me/vehicles/v1/price-rules']);
      await repository.deletePriceRule('v1', 'r1');
      expect([last().method, last().path], ['DELETE', '/me/vehicles/v1/price-rules/r1']);
    });

    test('asks the owner quote with options', () async {
      adapter.enqueueJson(200, quoteJson());
      final quote = valueOf(await repository.quote('v1', period: period, options: ['CHILD_SEAT', 'GPS']));
      expect(quote.totalAmount, 243050);
      expect(quote.options.single.amount, 14000);
      expect(last().path, '/me/vehicles/v1/quote');
      expect(last().queryParameters['options'], 'CHILD_SEAT,GPS');
    });
  });

  group('maintenance', () {
    test('costs are replaced as a whole, the invoice is a file', () async {
      adapter
        ..enqueueJson(200, {'id': 'm1'})
        ..enqueueJson(204, null);
      await repository.saveMaintenanceCosts('v1', 'm1', cost: 45000, provider: null, mileageKm: 82000);
      expect([last().method, last().path, last().data], [
        'PUT',
        '/me/vehicles/v1/maintenances/m1/costs',
        {'cost': 45000, 'provider': null, 'mileageKm': 82000},
      ]);
      final file = UploadFile(bytes: Uint8List(3), fileName: 'facture.jpg', mediaType: 'image/jpeg');
      expect(await repository.uploadMaintenanceInvoice('v1', 'm1', file), isA<Success<void>>());
      expect(last().path, '/me/vehicles/v1/maintenances/m1/invoice');
    });

    test('declares and returns the impacted bookings', () async {
      adapter.enqueueJson(201, {...maintenanceJson(type: 'BREAKDOWN'), 'impactedBookingIds': ['bk1']});
      final change = valueOf(await repository.declareMaintenance('v1', {'type': 'BREAKDOWN'}));
      expect(change.maintenance.type, MaintenanceType.breakdown);
      expect(change.impactedBookingIds, ['bk1']);
    });

    test('extends, resolves and closes', () async {
      adapter
        ..enqueueJson(200, {...maintenanceJson(), 'impactedBookingIds': <String>[]})
        ..enqueueJson(200, maintenanceJson(status: 'RESOLVED', resolution: 'Vidange faite'))
        ..enqueueJson(200, maintenanceJson(status: 'CLOSED'));
      await repository.extendMaintenance('v1', 'm1', DateTime.utc(2026, 11, 20));
      expect([last().method, last().path, last().data],
          ['PATCH', '/me/vehicles/v1/maintenances/m1', {'endAt': '2026-11-20T00:00:00.000Z'}]);
      final resolved = valueOf(await repository.resolveMaintenance('v1', 'm1', 'Vidange faite'));
      expect(resolved.canClose, isTrue);
      expect(last().data, {'resolution': 'Vidange faite'});
      expect(valueOf(await repository.closeMaintenance('v1', 'm1')).isClosed, isTrue);
      expect(last().path, '/me/vehicles/v1/maintenances/m1/close');
    });
  });

  group('Idempotency-Key', () {
    test('a draft creation carries the given key, kept on retry', () async {
      final dio = fakeDio(adapter);
      dio.interceptors.add(RetryInterceptor(dio: dio, delay: (_) async {}));
      adapter
        ..enqueueError(DioExceptionType.connectionError)
        ..enqueueJson(201, vehicleJson());
      await ApiVehicleRepository(dio: dio).create({'brand': 'Toyota'}, idempotencyKey: 'k-veh-1');
      expect(adapter.requests.map((r) => r.headers['Idempotency-Key']), ['k-veh-1', 'k-veh-1']);
    });

    test('a photo upload sends one key for all its attempts', () async {
      adapter
        ..enqueueError(DioExceptionType.connectionError)
        ..enqueueJson(201, [photoJson()]);
      await repository.uploadPhoto('v1', file);
      final keys = adapter.requests.map((r) => r.headers['Idempotency-Key']).toList();
      expect(keys.first, isA<String>());
      expect(keys.toSet(), hasLength(1));
    });

    test('two photo uploads use two keys', () async {
      adapter
        ..enqueueJson(201, [photoJson()])
        ..enqueueJson(201, [photoJson()]);
      await repository.uploadPhoto('v1', file);
      await repository.uploadPhoto('v1', file);
      final keys = adapter.requests.map((r) => r.headers['Idempotency-Key']).toSet();
      expect(keys, hasLength(2));
    });
  });
}
