import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:wayicar/features/kyc/data/kyc_local_store.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/domain/kyc_status.dart';

import '../kyc_fixtures.dart';

void main() {
  late Directory dir;
  late Box<String> box;
  late HiveKycLocalStore store;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('wayicar_kyc_hive');
    Hive.init(dir.path);
    box = await Hive.openBox<String>(HiveKycLocalStore.boxName);
    store = HiveKycLocalStore(box);
  });

  tearDown(() async {
    await Hive.deleteFromDisk();
    await dir.delete(recursive: true);
  });

  test('is empty initially', () {
    expect(store.readFile('u1'), isNull);
    expect(store.readDraft('u1').isEmpty, isTrue);
  });

  test('keeps the offline copy of the file per user', () async {
    await store.writeFile('u1', KycFile.fromJson(kycFileJson(status: 'MANUAL_REVIEW')));

    expect(store.readFile('u1')?.status, KycStatus.manualReview);
    expect(store.readFile('u2'), isNull);
  });

  test('keeps the draft per user', () async {
    final draft = KycDraft.empty.withImage(KycDocumentType.selfie, DocumentSide.front, '/s.jpg');
    await store.writeDraft('u1', draft);

    expect(store.readDraft('u1').of(KycDocumentType.selfie).images[DocumentSide.front], '/s.jpg');
    expect(store.readDraft('u2').isEmpty, isTrue);
  });

  test('ignores corrupted entries', () async {
    await box.put('file:u1', '{not json');
    await box.put('draft:u1', '[]');

    expect(store.readFile('u1'), isNull);
    expect(store.readDraft('u1').isEmpty, isTrue);
  });
}
