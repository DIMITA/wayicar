import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/kyc/domain/kyc_fields.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/domain/kyc_repository.dart';
import 'package:wayicar/features/kyc/presentation/kyc_controller.dart';
import 'package:wayicar/features/kyc/presentation/kyc_draft_controller.dart';
import 'package:wayicar/features/kyc/presentation/kyc_upload_controller.dart';

import '../../../helpers/test_container.dart';
import '../kyc_fakes.dart';
import '../kyc_fixtures.dart';

const _offline = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

const _identityFields = {
  KycFields.kind: 'NATIONAL_ID',
  KycFields.documentNumber: 'BJ123456',
  KycFields.issuingCountry: 'BJ',
  KycFields.firstName: 'Awa',
  KycFields.lastName: 'Koné',
  KycFields.birthDate: '1990-04-12',
  KycFields.expiryDate: '2032-02-28',
};

const _licenceFields = {
  KycFields.documentNumber: 'P-889900',
  KycFields.issuingCountry: 'BJ',
  KycFields.firstName: 'Awa',
  KycFields.lastName: 'Koné',
  KycFields.issueDate: '2020-01-10',
  KycFields.expiryDate: '2030-01-09',
  KycFields.categories: 'B',
};

KycDocument _document(String type) => KycDocument.fromJson(kycDocumentJson(type: type));

void main() {
  setUpAll(registerKycFallbacks);

  late MockKycRepository repository;
  late InMemoryKycLocalStore store;
  late FakeKycPhotoCapture capture;
  late FakeKycImageProcessor processor;
  late ProviderContainer container;

  setUp(() {
    repository = MockKycRepository();
    store = InMemoryKycLocalStore();
    capture = FakeKycPhotoCapture();
    processor = FakeKycImageProcessor();
    when(() => repository.fetch()).thenAnswer((_) async => Success(KycFile.fromJson(kycFileJson())));
    container = makeContainer(
      signedIn: true,
      overrides: kycOverrides(
        repository: repository,
        store: store,
        capture: capture,
        processor: processor,
      ),
    );
    container.listen(kycUploadProvider, (_, _) {});
  });

  void draft(KycDraft Function(KycDraft) edit) => store.drafts[kycUserId] = edit(KycDraft.empty);

  KycUploadController controller() => container.read(kycUploadProvider.notifier);

  void identityUploadAnswers(Future<Result<KycDocument>> Function(Invocation) answer) => when(
        () => repository.uploadIdentity(
          fields: any(named: 'fields'),
          front: any(named: 'front'),
          back: any(named: 'back'),
          onProgress: any(named: 'onProgress'),
        ),
      ).thenAnswer(answer);

  test('uploads a national ID with both sides, then clears the draft and reloads the file', () async {
    draft((d) => d
        .withImage(KycDocumentType.identity, DocumentSide.front, '/front.jpg')
        .withImage(KycDocumentType.identity, DocumentSide.back, '/back.jpg')
        .withFields(KycDocumentType.identity, _identityFields));
    final phases = <UploadPhase>[];
    container.listen(kycUploadProvider, (_, next) => phases.add(next.phase));
    identityUploadAnswers((invocation) async {
      final onProgress = invocation.namedArguments[#onProgress] as UploadProgress;
      onProgress(0.5);
      return Success(_document('IDENTITY'));
    });
    await container.read(kycControllerProvider.future);
    clearInteractions(repository);

    final uploaded = await controller().upload(KycDocumentType.identity);

    expect(uploaded, isTrue);
    final captured = verify(() => repository.uploadIdentity(
          fields: captureAny(named: 'fields'),
          front: captureAny(named: 'front'),
          back: captureAny(named: 'back'),
          onProgress: any(named: 'onProgress'),
        )).captured;
    expect(captured[0], _identityFields);
    expect((captured[1] as UploadFile).fileName, 'front.jpg');
    expect((captured[2] as UploadFile).fileName, 'back.jpg');
    expect(phases, containsAllInOrder([UploadPhase.preparing, UploadPhase.sending, UploadPhase.idle]));
    expect(container.read(kycDraftProvider).of(KycDocumentType.identity).isEmpty, isTrue);
    expect(capture.deleted, containsAll(['/front.jpg', '/back.jpg']));
    verify(() => repository.fetch()).called(1);
  });

  test('reports the sending progress', () async {
    draft((d) => d.withImage(KycDocumentType.selfie, DocumentSide.front, '/s.jpg'));
    final progress = <double>[];
    container.listen(kycUploadProvider, (_, next) {
      if (next.phase == UploadPhase.sending) progress.add(next.progress);
    });
    when(() => repository.uploadSelfie(any(), onProgress: any(named: 'onProgress')))
        .thenAnswer((invocation) async {
      final onProgress = invocation.namedArguments[#onProgress] as UploadProgress;
      onProgress(0.25);
      onProgress(1);
      return Success(_document('SELFIE'));
    });

    await controller().upload(KycDocumentType.selfie);

    expect(progress, [0, 0.25, 1]);
  });

  test('sends a passport without back', () async {
    draft((d) => d
        .withImage(KycDocumentType.identity, DocumentSide.front, '/p.jpg')
        .withFields(KycDocumentType.identity, {..._identityFields, KycFields.kind: 'PASSPORT'}));
    identityUploadAnswers((_) async => Success(_document('IDENTITY')));

    expect(await controller().upload(KycDocumentType.identity), isTrue);

    verify(() => repository.uploadIdentity(
          fields: any(named: 'fields'),
          front: any(named: 'front'),
          back: null,
          onProgress: any(named: 'onProgress'),
        )).called(1);
  });

  test('asks for the missing side without calling the API', () async {
    draft((d) => d
        .withImage(KycDocumentType.identity, DocumentSide.front, '/front.jpg')
        .withFields(KycDocumentType.identity, _identityFields));

    expect(await controller().upload(KycDocumentType.identity), isFalse);

    expect(container.read(kycUploadProvider).failure?.message,
        'Ajoutez la photo du verso de votre document.');
    verifyNever(() => repository.uploadIdentity(
          fields: any(named: 'fields'),
          front: any(named: 'front'),
          back: any(named: 'back'),
          onProgress: any(named: 'onProgress'),
        ));
  });

  test('refuses invalid form values without calling the API', () async {
    draft((d) => d
        .withImage(KycDocumentType.drivingLicence, DocumentSide.front, '/f.jpg')
        .withImage(KycDocumentType.drivingLicence, DocumentSide.back, '/b.jpg')
        .withFields(KycDocumentType.drivingLicence, {..._licenceFields, KycFields.categories: 'A'}));

    expect(await controller().upload(KycDocumentType.drivingLicence), isFalse);

    expect(container.read(kycUploadProvider).failure?.message,
        'Votre permis doit comporter la catégorie B pour louer une voiture.');
  });

  test('asks to retake a photo that cannot be read', () async {
    draft((d) => d.withImage(KycDocumentType.selfie, DocumentSide.front, '/gone.jpg'));
    processor.unreadable.add('/gone.jpg');

    expect(await controller().upload(KycDocumentType.selfie), isFalse);

    expect(container.read(kycUploadProvider).failure?.message,
        'Une photo est introuvable ou illisible. Reprenez-la puis réessayez.');
  });

  test('keeps the draft when the network fails, to retry later', () async {
    draft((d) => d
        .withImage(KycDocumentType.drivingLicence, DocumentSide.front, '/f.jpg')
        .withImage(KycDocumentType.drivingLicence, DocumentSide.back, '/b.jpg')
        .withFields(KycDocumentType.drivingLicence, _licenceFields));
    when(() => repository.uploadDrivingLicence(
          fields: any(named: 'fields'),
          front: any(named: 'front'),
          back: any(named: 'back'),
          onProgress: any(named: 'onProgress'),
        )).thenAnswer((_) async => const Failure(_offline));

    expect(await controller().upload(KycDocumentType.drivingLicence), isFalse);

    final state = container.read(kycUploadProvider);
    expect(state.phase, UploadPhase.idle);
    expect(state.failure, _offline);
    expect(container.read(kycDraftProvider).of(KycDocumentType.drivingLicence).images, hasLength(2));
    expect(capture.deleted, isEmpty);
  });

  test('reloads the file after an API refusal, which may have locked the journey', () async {
    draft((d) => d.withImage(KycDocumentType.selfie, DocumentSide.front, '/s.jpg'));
    when(() => repository.uploadSelfie(any(), onProgress: any(named: 'onProgress'))).thenAnswer(
      (_) async => const Failure(AppFailure(code: 'KYC_TEMPORARILY_LOCKED', message: 'Bloqué.', statusCode: 429)),
    );
    await container.read(kycControllerProvider.future);
    clearInteractions(repository);

    expect(await controller().upload(KycDocumentType.selfie), isFalse);
    await pumpEventQueue();

    verify(() => repository.fetch()).called(1);
  });
}
