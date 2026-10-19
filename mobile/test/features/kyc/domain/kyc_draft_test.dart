import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/kyc/domain/kyc_fields.dart';

void main() {
  test('asks both sides except for a passport and a selfie', () {
    expect(sidesFor(KycDocumentType.identity, kind: IdentityDocumentKind.nationalId), DocumentSide.values);
    expect(sidesFor(KycDocumentType.identity, kind: IdentityDocumentKind.residencePermit), DocumentSide.values);
    expect(sidesFor(KycDocumentType.identity, kind: IdentityDocumentKind.passport), [DocumentSide.front]);
    expect(sidesFor(KycDocumentType.drivingLicence), DocumentSide.values);
    expect(sidesFor(KycDocumentType.selfie), [DocumentSide.front]);
  });

  test('starts empty', () {
    expect(KycDraft.empty.isEmpty, isTrue);
    expect(KycDraft.empty.of(KycDocumentType.identity).images, isEmpty);
  });

  test('keeps the photos and the fields of each document', () {
    final draft = KycDraft.empty
        .withImage(KycDocumentType.identity, DocumentSide.front, '/kyc/front.jpg')
        .withImage(KycDocumentType.identity, DocumentSide.back, '/kyc/back.jpg')
        .withFields(KycDocumentType.identity, {KycFields.kind: 'NATIONAL_ID'})
        .withImage(KycDocumentType.selfie, DocumentSide.front, '/kyc/selfie.jpg');

    final identity = draft.of(KycDocumentType.identity);
    expect(identity.images, {DocumentSide.front: '/kyc/front.jpg', DocumentSide.back: '/kyc/back.jpg'});
    expect(identity.fields, {KycFields.kind: 'NATIONAL_ID'});
    expect(draft.imagePaths, containsAll(['/kyc/front.jpg', '/kyc/back.jpg', '/kyc/selfie.jpg']));
  });

  test('replaces one side and removes a document', () {
    final draft = KycDraft.empty
        .withImage(KycDocumentType.selfie, DocumentSide.front, '/a.jpg')
        .withImage(KycDocumentType.selfie, DocumentSide.front, '/b.jpg');

    expect(draft.of(KycDocumentType.selfie).images[DocumentSide.front], '/b.jpg');
    expect(draft.without(KycDocumentType.selfie).isEmpty, isTrue);
    expect(
      draft.withoutImage(KycDocumentType.selfie, DocumentSide.front).of(KycDocumentType.selfie).images,
      isEmpty,
    );
  });

  test('round-trips through JSON for Hive', () {
    final draft = KycDraft.empty
        .withImage(KycDocumentType.drivingLicence, DocumentSide.back, '/back.jpg')
        .withFields(KycDocumentType.drivingLicence, {KycFields.categories: 'A,B'});

    final restored = KycDraft.fromJson(draft.toJson());

    expect(restored.of(KycDocumentType.drivingLicence).images, {DocumentSide.back: '/back.jpg'});
    expect(restored.of(KycDocumentType.drivingLicence).fields, {KycFields.categories: 'A,B'});
  });

  test('ignores unreadable JSON entries', () {
    final restored = KycDraft.fromJson({
      'UNKNOWN': {'images': {}, 'fields': {}},
      'SELFIE': {'images': {'SIDEWAYS': '/x.jpg', 'FRONT': '/s.jpg'}, 'fields': null},
    });

    expect(restored.of(KycDocumentType.selfie).images, {DocumentSide.front: '/s.jpg'});
  });
}
