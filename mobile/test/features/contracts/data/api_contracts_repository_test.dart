import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/contracts/data/api_contracts_repository.dart';
import 'package:wayicar/features/contracts/domain/contract_codes.dart';
import 'package:wayicar/features/contracts/domain/contract_rules.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../../payments/payment_fixtures.dart';
import '../contract_fixtures.dart';

T valueOf<T>(Result<T> result) => (result as Success<T>).value;

void main() {
  late FakeHttpAdapter adapter;
  late ApiContractsRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    repository = ApiContractsRepository(dio: fakeDio(adapter));
  });

  RequestOptions last() => adapter.requests.last;

  test('reads the contract of a booking', () async {
    adapter.enqueueJson(200, bookingContractJson());
    final contract = valueOf(await repository.bookingContract('b1'));
    expect(contract.documents.single.id, 'd1');
    expect([last().method, last().path], ['GET', '/bookings/b1/contract']);
  });

  test('a booking not yet paid has no contract', () async {
    adapter.enqueueJson(404, {
      'statusCode': 404,
      'code': 'CONTRACT_NOT_AVAILABLE',
      'message': 'Pas encore de contrat.',
    });
    final result = await repository.bookingContract('b1');
    expect((result as Failure).failure.code, 'CONTRACT_NOT_AVAILABLE');
  });

  test('reads a document with its text', () async {
    adapter.enqueueJson(200, documentDetailJson());
    final document = valueOf(await repository.document('d1'));
    expect(document.sections, hasLength(2));
    expect(last().path, '/contracts/documents/d1');
  });

  test('lists my contracts with their filters', () async {
    adapter.enqueueJson(200, pageJson([documentJson()], total: 30, page: 1));
    final page = valueOf(
      await repository.myContracts(
        const ContractListFilter(kind: ContractKind.amendment, group: ContractStatusGroup.toSign),
        page: 1,
        pageSize: 20,
      ),
    );
    expect(page.items.single.number, 'CT-7K3M9QXA');
    expect(page.hasMore, isTrue);
    expect(last().path, '/me/contracts');
    expect(last().queryParameters, {
      'kind': 'AMENDMENT',
      'status': 'TO_SIGN,PARTIALLY_SIGNED',
      'page': 1,
      'pageSize': 20,
    });
  });

  test('without filter, only the page is sent', () async {
    adapter.enqueueJson(200, pageJson(const []));
    await repository.myContracts(const ContractListFilter(), page: 2, pageSize: 20);
    expect(last().queryParameters, {'page': 2, 'pageSize': 20});
  });

  test('asks for a signature code', () async {
    adapter.enqueueJson(200, {'expiresInSeconds': 600, 'phoneMasked': '+229 01 ** ** 00 02'});
    final ticket = valueOf(await repository.requestSignatureCode('d1'));
    expect(ticket.phoneMasked, '+229 01 ** ** 00 02');
    expect([last().method, last().path], ['POST', '/contracts/documents/d1/signature-code']);
  });

  test('signs with the fingerprint read, the consent and the code', () async {
    adapter.enqueueJson(200, documentDetailJson(status: 'PARTIALLY_SIGNED', actions: const ['DOWNLOAD']));
    final document = valueOf(await repository.sign('d1', documentSha256: sha, code: '123456'));
    expect(document.summary.status, ContractStatus.partiallySigned);
    expect([last().method, last().path], ['POST', '/contracts/documents/d1/sign']);
    expect(last().data, {'documentSha256': sha, 'consent': true, 'code': '123456'});
  });

  test('signs without code when the API does not require one', () async {
    adapter.enqueueJson(200, documentDetailJson(status: 'PARTIALLY_SIGNED', actions: const ['DOWNLOAD']));
    await repository.sign('d1', documentSha256: sha, code: null);
    expect(last().data, {'documentSha256': sha, 'consent': true});
  });

  test('a wrong code is a failure with its code', () async {
    adapter.enqueueJson(400, {
      'statusCode': 400,
      'code': 'OTP_INVALID',
      'message': 'Code incorrect. Vérifiez le code reçu.',
    });
    final result = await repository.sign('d1', documentSha256: sha, code: '000000');
    expect((result as Failure).failure.code, 'OTP_INVALID');
  });

  test('an obsolete version names the active one', () async {
    adapter.enqueueJson(409, {
      'statusCode': 409,
      'code': 'CONTRACT_VERSION_OBSOLETE',
      'message': 'Version remplacée.',
      'details': {'activeDocumentId': 'd3'},
    });
    final result = await repository.sign('d1', documentSha256: sha, code: '123456');
    expect((result as Failure).failure.details, {'activeDocumentId': 'd3'});
  });

  test('refuses with a trimmed reason, or none', () async {
    adapter.enqueueJson(200, documentDetailJson(status: 'REFUSED', actions: const ['DOWNLOAD']));
    await repository.refuse('d1', reason: '  Prix différent  ');
    expect([last().method, last().path], ['POST', '/contracts/documents/d1/refuse']);
    expect(last().data, {'reason': 'Prix différent'});

    adapter.enqueueJson(200, documentDetailJson(status: 'REFUSED', actions: const ['DOWNLOAD']));
    await repository.refuse('d1', reason: '   ');
    expect(last().data, <String, dynamic>{});
  });

  test('reads the integrity and the proof file', () async {
    adapter.enqueueJson(200, integrityJson());
    expect(valueOf(await repository.integrity('d1')).status, IntegrityStatus.valid);
    expect(last().path, '/contracts/documents/d1/integrity');

    adapter.enqueueJson(200, proofJson());
    expect(valueOf(await repository.proof('d1')).renterName, 'Awa Koné');
    expect(last().path, '/contracts/documents/d1/proof');
  });

  test('downloads a PDF with the name the API gives it', () async {
    adapter.enqueue(
      (_) async => ResponseBody.fromBytes(
        Uint8List.fromList(utf8.encode('%PDF-1.7')),
        200,
        headers: {
          Headers.contentTypeHeader: ['application/pdf'],
          'content-disposition': ['attachment; filename="CT-7K3M9QXA-signe.pdf"'],
        },
      ),
    );
    final pdf = valueOf(await repository.pdf('d1', PdfVariant.signed));
    expect(utf8.decode(pdf.bytes), '%PDF-1.7');
    expect(pdf.filename, 'CT-7K3M9QXA-signe.pdf');
    expect(last().path, '/contracts/documents/d1/pdf');
    expect(last().queryParameters, {'variant': 'SIGNED'});
    expect(last().responseType, ResponseType.bytes);
  });

  test('a PDF without a name gets one', () async {
    adapter.enqueue((_) async => ResponseBody.fromBytes(Uint8List.fromList([1, 2]), 200));
    expect(valueOf(await repository.pdf('d1', PdfVariant.original)).filename, 'contrat-d1.pdf');
  });

  test('an altered file is refused', () async {
    adapter.enqueueJson(409, {'statusCode': 409, 'code': 'CONTRACT_INTEGRITY_ANOMALY', 'message': 'Document bloqué.'});
    final result = await repository.pdf('d1', PdfVariant.original);
    expect((result as Failure).failure.code, 'CONTRACT_INTEGRITY_ANOMALY');
  });
}
