import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/kyc/data/kyc_photo_capture.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/kyc/domain/kyc_fields.dart';
import 'package:wayicar/features/kyc/presentation/kyc_draft_controller.dart';

import '../../../helpers/test_container.dart';
import '../kyc_fakes.dart';

void main() {
  late InMemoryKycLocalStore store;
  late FakeKycPhotoCapture capture;
  late ProviderContainer container;

  setUp(() {
    store = InMemoryKycLocalStore();
    capture = FakeKycPhotoCapture();
    container = makeContainer(
      signedIn: true,
      overrides: kycOverrides(repository: MockKycRepository(), store: store, capture: capture),
    );
  });

  KycDraftController controller() => container.read(kycDraftProvider.notifier);
  DocumentDraft draftOf(KycDocumentType type) => container.read(kycDraftProvider).of(type);

  test('resumes the draft saved before a restart', () {
    store.drafts[kycUserId] =
        KycDraft.empty.withImage(KycDocumentType.selfie, DocumentSide.front, '/saved.jpg');

    expect(draftOf(KycDocumentType.selfie).images[DocumentSide.front], '/saved.jpg');
  });

  test('saves a captured photo in the draft', () async {
    capture.next.add('/new.jpg');

    final failure = await controller().capture(
      KycDocumentType.identity,
      DocumentSide.front,
      CaptureSource.camera,
    );

    expect(failure, isNull);
    expect(draftOf(KycDocumentType.identity).images[DocumentSide.front], '/new.jpg');
    expect(store.drafts[kycUserId]?.of(KycDocumentType.identity).images[DocumentSide.front], '/new.jpg');
    expect(capture.calls.single, (source: CaptureSource.camera, selfie: false));
  });

  test('uses the front camera for the selfie', () async {
    await controller().capture(KycDocumentType.selfie, DocumentSide.front, CaptureSource.camera);

    expect(capture.calls.single.selfie, isTrue);
  });

  test('deletes the replaced photo', () async {
    capture.next.addAll(['/first.jpg', '/second.jpg']);
    await controller().capture(KycDocumentType.selfie, DocumentSide.front, CaptureSource.camera);
    await controller().capture(KycDocumentType.selfie, DocumentSide.front, CaptureSource.camera);

    expect(capture.deleted, ['/first.jpg']);
  });

  test('keeps the draft when the user cancels', () async {
    capture.next.addAll(['/first.jpg', null]);
    await controller().capture(KycDocumentType.selfie, DocumentSide.front, CaptureSource.camera);
    await controller().capture(KycDocumentType.selfie, DocumentSide.front, CaptureSource.camera);

    expect(draftOf(KycDocumentType.selfie).images[DocumentSide.front], '/first.jpg');
    expect(capture.deleted, isEmpty);
  });

  test('explains how to allow the camera when access is denied', () async {
    capture.error = PlatformException(code: 'camera_access_denied');

    final failure = await controller().capture(
      KycDocumentType.selfie,
      DocumentSide.front,
      CaptureSource.camera,
    );

    expect(failure?.message,
        'Autorisez l’accès à l’appareil photo et aux photos dans les réglages de votre téléphone.');
  });

  test('saves the form values', () async {
    await controller().saveFields(KycDocumentType.drivingLicence, {KycFields.categories: 'B'});

    expect(draftOf(KycDocumentType.drivingLicence).fields, {KycFields.categories: 'B'});
  });

  test('choosing a passport drops the back photo', () async {
    capture.next.addAll(['/front.jpg', '/back.jpg']);
    await controller().capture(KycDocumentType.identity, DocumentSide.front, CaptureSource.camera);
    await controller().capture(KycDocumentType.identity, DocumentSide.back, CaptureSource.camera);

    await controller().chooseIdentityKind(IdentityDocumentKind.passport);

    final identity = draftOf(KycDocumentType.identity);
    expect(identity.fields[KycFields.kind], 'PASSPORT');
    expect(identity.images.keys, [DocumentSide.front]);
    expect(capture.deleted, ['/back.jpg']);
  });

  test('discard removes the document and its photos', () async {
    capture.next.add('/selfie.jpg');
    await controller().capture(KycDocumentType.selfie, DocumentSide.front, CaptureSource.camera);

    await controller().discard(KycDocumentType.selfie);

    expect(draftOf(KycDocumentType.selfie).isEmpty, isTrue);
    expect(capture.deleted, ['/selfie.jpg']);
  });
}
