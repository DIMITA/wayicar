import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/kyc/data/api_kyc_repository.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_fields.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/domain/kyc_repository.dart';
import 'package:wayicar/features/kyc/domain/kyc_requirements.dart';
import 'package:wayicar/features/kyc/domain/kyc_status.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../kyc_fixtures.dart';

UploadFile _file(String name) =>
    UploadFile(bytes: Uint8List.fromList([1, 2, 3]), fileName: name, mediaType: 'image/jpeg');

Map<String, String> _fieldsOf(RequestOptions options) =>
    {for (final field in (options.data as FormData).fields) field.key: field.value};

List<String> _filesOf(RequestOptions options) =>
    [for (final file in (options.data as FormData).files) file.key];

void main() {
  late FakeHttpAdapter adapter;
  late List<Duration> delays;
  late ApiKycRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    delays = [];
    repository = ApiKycRepository(
      dio: fakeDio(adapter),
      delay: (duration) async => delays.add(duration),
    );
  });

  test('fetch reads GET /me/kyc', () async {
    adapter.enqueueJson(200, kycFileJson(status: 'MANUAL_REVIEW'));

    final result = await repository.fetch();

    expect((result as Success<KycFile>).value.status, KycStatus.manualReview);
    expect(adapter.requests.single.path, '/me/kyc');
  });

  test('uploadIdentity sends the fields with the front and back photos', () async {
    adapter.enqueueJson(201, kycDocumentJson());
    const fields = {KycFields.kind: 'NATIONAL_ID', KycFields.documentNumber: 'BJ123'};

    final result = await repository.uploadIdentity(
      fields: fields,
      front: _file('front.jpg'),
      back: _file('back.jpg'),
    );

    expect((result as Success<KycDocument>).value.type, KycDocumentType.identity);
    final request = adapter.requests.single;
    expect(request.method, 'POST');
    expect(request.path, '/me/kyc/documents/identity');
    expect(_fieldsOf(request), fields);
    expect(_filesOf(request), ['front', 'back']);
  });

  test('uploadIdentity sends a passport without back', () async {
    adapter.enqueueJson(201, kycDocumentJson(kind: 'PASSPORT', sides: ['FRONT']));

    await repository.uploadIdentity(fields: const {KycFields.kind: 'PASSPORT'}, front: _file('p.jpg'));

    expect(_filesOf(adapter.requests.single), ['front']);
  });

  test('uploadDrivingLicence posts both sides and the categories', () async {
    adapter.enqueueJson(201, kycDocumentJson(type: 'DRIVING_LICENCE', kind: null));

    await repository.uploadDrivingLicence(
      fields: const {KycFields.categories: 'A,B'},
      front: _file('f.jpg'),
      back: _file('b.jpg'),
    );

    final request = adapter.requests.single;
    expect(request.path, '/me/kyc/documents/driving-licence');
    expect(_fieldsOf(request), {KycFields.categories: 'A,B'});
    expect(_filesOf(request), ['front', 'back']);
  });

  test('uploadSelfie sends a single file field and reports progress', () async {
    adapter.enqueueJson(201, kycDocumentJson(type: 'SELFIE', kind: null, sides: ['FRONT']));
    final progress = <double>[];

    await repository.uploadSelfie(_file('selfie.jpg'), onProgress: progress.add);

    final request = adapter.requests.single;
    expect(request.path, '/me/kyc/documents/selfie');
    expect(_filesOf(request), ['file']);
    expect(progress, isNotEmpty);
    expect(progress.last, 1.0);
  });

  test('retries an upload after a network error with a fresh body', () async {
    adapter.enqueueError(DioExceptionType.connectionError);
    adapter.enqueueError(DioExceptionType.sendTimeout);
    adapter.enqueueJson(201, kycDocumentJson(type: 'SELFIE', kind: null));

    final result = await repository.uploadSelfie(_file('selfie.jpg'));

    expect(result, isA<Success<KycDocument>>());
    expect(adapter.requests, hasLength(3));
    expect(delays, [const Duration(seconds: 1), const Duration(seconds: 2)]);
  });

  test('gives up after three network failures', () async {
    for (var i = 0; i < 3; i++) {
      adapter.enqueueError(DioExceptionType.connectionError);
    }

    final result = await repository.uploadSelfie(_file('selfie.jpg'));

    expect((result as Failure).failure.isNetwork, isTrue);
    expect(adapter.requests, hasLength(3));
  });

  test('does not retry an error of the API', () async {
    adapter.enqueueJson(422, {
      'statusCode': 422,
      'code': 'DOCUMENT_EXPIRED',
      'message': 'Ce document est expiré. Envoyez un document en cours de validité.',
    });

    final result = await repository.uploadSelfie(_file('selfie.jpg'));

    expect((result as Failure).failure.code, 'DOCUMENT_EXPIRED');
    expect(adapter.requests, hasLength(1));
  });

  test('submit posts without body and returns the file', () async {
    adapter.enqueueJson(200, kycFileJson(status: 'MANUAL_REVIEW'));

    final result = await repository.submit();

    expect((result as Success<KycFile>).value.status, KycStatus.manualReview);
    expect(adapter.requests.single.path, '/me/kyc/submit');
    expect(adapter.requests.single.method, 'POST');
  });

  test('appeal posts the message', () async {
    adapter.enqueueJson(200, kycFileJson(status: 'APPEAL_PENDING'));

    final result = await repository.appeal('Mon permis est valide, voici pourquoi.');

    expect((result as Success<KycFile>).value.status, KycStatus.appealPending);
    final request = adapter.requests.single;
    expect(request.path, '/me/kyc/appeal');
    final body = request.data is String ? jsonDecode(request.data as String) : request.data;
    expect(body, {'message': 'Mon permis est valide, voici pourquoi.'});
  });

  test('the three deposits send an Idempotency-Key, the same on every attempt', () async {
    adapter
      ..enqueueError(DioExceptionType.connectionError)
      ..enqueueJson(201, kycDocumentJson())
      ..enqueueJson(201, kycDocumentJson(type: 'DRIVING_LICENCE'))
      ..enqueueJson(201, kycDocumentJson(type: 'SELFIE', kind: null));

    await repository.uploadIdentity(fields: const {KycFields.kind: 'PASSPORT'}, front: _file('p.jpg'));
    await repository.uploadDrivingLicence(fields: const {}, front: _file('f.jpg'), back: _file('b.jpg'));
    await repository.uploadSelfie(_file('selfie.jpg'));

    final keys = adapter.requests.map((r) => r.headers['Idempotency-Key'] as String?).toList();
    expect(keys.every((key) => key != null && key.length == 36), isTrue);
    expect(keys[0], keys[1]);
    expect({keys[1], keys[2], keys[3]}, hasLength(3));
  });

  test('requirements reads GET /kyc/requirements', () async {
    adapter.enqueueJson(200, kycRequirementsJson(reviewSlaHours: 48));

    final result = await repository.requirements();

    expect((result as Success<KycRequirements>).value.reviewSlaHours, 48);
    expect(adapter.requests.single.path, '/kyc/requirements');
  });
}
