import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/idempotency.dart';
import 'package:wayicar/core/network/multipart_uploader.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/disputes/data/api_disputes_repository.dart';
import 'package:wayicar/features/disputes/domain/dispute_models.dart';

import '../../helpers/fake_http_adapter.dart';
import 'dispute_fixtures.dart';

T valueOf<T>(Result<T> result) => (result as Success<T>).value;

void main() {
  late FakeHttpAdapter adapter;
  late ApiDisputesRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiDisputesRepository(dio: fakeDio(adapter));
  });

  RequestOptions last() => adapter.requests.last;

  test('liste les dossiers d’une réservation', () async {
    adapter.enqueueJson(200, {
      'items': [disputeSummaryJson()],
    });
    final items = valueOf(await repository.mine(bookingId: 'b1'));
    expect(
      [last().method, last().path, last().queryParameters],
      [
        'GET',
        '/me/disputes',
        {'bookingId': 'b1'},
      ],
    );
    expect(items.single.reference, 'LIT-7KQ2MX');
  });

  test('lit un dossier, accepte et conteste la décision', () async {
    adapter
      ..enqueueJson(200, disputeJson())
      ..enqueueJson(200, disputeJson(status: 'DECISION_VALIDATED'))
      ..enqueueJson(200, disputeJson(status: 'APPEALED'));
    expect(valueOf(await repository.detail('d1')).status, DisputeStatus.investigating);
    expect([last().method, last().path], ['GET', '/disputes/d1']);
    await repository.accept('d1');
    expect([last().method, last().path], ['POST', '/disputes/d1/accept']);
    final appealed = valueOf(await repository.appeal('d1', '  La jante était déjà rayée.  '));
    expect(
      [last().path, last().data],
      [
        '/disputes/d1/appeal',
        {'reason': 'La jante était déjà rayée.'},
      ],
    );
    expect(appealed.status, DisputeStatus.appealed);
  });

  test('message et réponse au complément ; le message porte une clé d’idempotence', () async {
    adapter
      ..enqueueJson(201, messageJson())
      ..enqueueJson(200, disputeJson());
    await repository.sendMessage('d1', 'Bonjour', idempotencyKey: 'k1');
    expect(
      [last().path, last().data, last().headers[idempotencyHeader]],
      [
        '/disputes/d1/messages',
        {'body': 'Bonjour'},
        'k1',
      ],
    );
    await repository.answerInfo('d1', 'Photo ajoutée.');
    expect(
      [last().path, last().data],
      [
        '/disputes/d1/info-response',
        {'body': 'Photo ajoutée.'},
      ],
    );
  });

  test('ajoute une pièce en multipart avec son type, puis la retire', () async {
    adapter
      ..enqueueJson(201, {
        'id': 'e9',
        'kind': 'PHOTO',
        'source': 'UPLOAD',
        'status': 'PENDING',
        'mime': 'image/jpeg',
        'url': '/disputes/d1/evidence/e9/file',
        'mine': true,
        'uploadedAt': '2026-10-23T10:00:00Z',
      })
      ..enqueueJson(204, null);
    final evidence = valueOf(
      await repository.addEvidence(
        'd1',
        kind: EvidenceKind.photo,
        file: UploadFile(bytes: Uint8List(4), fileName: 'photo.jpg', mediaType: 'image/jpeg'),
        idempotencyKey: 'k2',
      ),
    );
    expect(evidence.mine, isTrue);
    expect([last().path, last().headers[idempotencyHeader]], ['/disputes/d1/evidence', 'k2']);
    final form = last().data as FormData;
    expect(Map.fromEntries(form.fields), {'kind': 'PHOTO'});
    expect(form.files.single.key, 'file');
    await repository.removeEvidence('d1', 'e9');
    expect([last().method, last().path], ['DELETE', '/disputes/d1/evidence/e9']);
  });
}
