import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/kyc/domain/kyc_fields.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/presentation/kyc_draft_controller.dart';
import 'package:wayicar/features/kyc/presentation/screens/identity_details_screen.dart';
import 'package:wayicar/features/kyc/presentation/screens/licence_details_screen.dart';
import 'package:wayicar/features/kyc/presentation/widgets/kyc_upload_widgets.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';
import '../../kyc_fakes.dart';
import '../../kyc_fixtures.dart';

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

void main() {
  setUpAll(registerKycFallbacks);

  late MockKycRepository repository;
  late MockProfileRepository profile;
  late InMemoryKycLocalStore store;

  setUp(() {
    repository = MockKycRepository();
    profile = MockProfileRepository();
    store = InMemoryKycLocalStore();
    when(() => profile.cachedUser()).thenReturn(sampleUser());
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
    when(() => repository.fetch()).thenAnswer((_) async => Success(KycFile.fromJson(kycFileJson())));
  });

  Future<void> pump(WidgetTester tester, Widget screen) => pumpScreen(
        tester,
        screen,
        signedIn: true,
        overrides: [
          ...kycOverrides(repository: repository, store: store),
          profileRepositoryProvider.overrideWithValue(profile),
        ],
      );

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  void stubIdentityUpload(Future<Result<KycDocument>> Function() answer) => when(
        () => repository.uploadIdentity(
          fields: any(named: 'fields'),
          front: any(named: 'front'),
          back: any(named: 'back'),
          onProgress: any(named: 'onProgress'),
        ),
      ).thenAnswer((_) => answer());

  KycDraft draftOf(WidgetTester tester, Type screen) =>
      ProviderScope.containerOf(tester.element(find.byType(screen))).read(kycDraftProvider);

  group('identity details', () {
    KycDraft identityDraft(Map<String, String> fields) => KycDraft.empty
        .withImage(KycDocumentType.identity, DocumentSide.front, '/front.jpg')
        .withImage(KycDocumentType.identity, DocumentSide.back, '/back.jpg')
        .withFields(KycDocumentType.identity, fields);

    testWidgets('prefills the names from the profile', (tester) async {
      store.drafts[kycUserId] = identityDraft({KycFields.kind: 'NATIONAL_ID'});
      await pump(tester, const IdentityDetailsScreen());

      expect(find.widgetWithText(TextField, 'Awa'), findsOneWidget);
      expect(find.widgetWithText(TextField, 'Diallo'), findsOneWidget);
      expect(find.widgetWithText(TextField, '12/03/1994'), findsOneWidget);
    });

    testWidgets('resumes the values typed before', (tester) async {
      store.drafts[kycUserId] = identityDraft(_identityFields);
      await pump(tester, const IdentityDetailsScreen());

      expect(find.widgetWithText(TextField, 'BJ123456'), findsOneWidget);
      expect(find.widgetWithText(TextField, 'Koné'), findsOneWidget);
    });

    testWidgets('saves what is typed in the draft', (tester) async {
      store.drafts[kycUserId] = identityDraft(_identityFields);
      await pump(tester, const IdentityDetailsScreen());

      await tester.enterText(find.widgetWithText(TextField, 'BJ123456'), 'CI9988');
      await tester.pump();

      expect(
        draftOf(tester, IdentityDetailsScreen).of(KycDocumentType.identity).fields[KycFields.documentNumber],
        'CI9988',
      );
    });

    testWidgets('shows the field errors without sending', (tester) async {
      store.drafts[kycUserId] = identityDraft({..._identityFields, KycFields.expiryDate: '2026-01-01'});
      await pump(tester, const IdentityDetailsScreen());

      await tapVisible(tester, find.text('Envoyer ce document'));

      expect(find.text('Ce document est expiré. Envoyez un document en cours de validité.'), findsOneWidget);
      verifyNever(() => repository.uploadIdentity(
            fields: any(named: 'fields'),
            front: any(named: 'front'),
            back: any(named: 'back'),
            onProgress: any(named: 'onProgress'),
          ));
    });

    testWidgets('sends the document and confirms', (tester) async {
      store.drafts[kycUserId] = identityDraft(_identityFields);
      stubIdentityUpload(() async => Success(KycDocument.fromJson(kycDocumentJson())));
      await pump(tester, const IdentityDetailsScreen());

      await tapVisible(tester, find.text('Envoyer ce document'));

      verify(() => repository.uploadIdentity(
            fields: _identityFields,
            front: any(named: 'front'),
            back: any(named: 'back'),
            onProgress: any(named: 'onProgress'),
          )).called(1);
      expect(find.text('Pièce d’identité envoyée.'), findsOneWidget);
    });

    testWidgets('keeps the draft and says so when the network fails', (tester) async {
      store.drafts[kycUserId] = identityDraft(_identityFields);
      stubIdentityUpload(() async => const Failure(
            AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage),
          ));
      await pump(tester, const IdentityDetailsScreen());

      await tapVisible(tester, find.text('Envoyer ce document'));

      expect(find.text(AppFailure.networkMessage), findsOneWidget);
      expect(find.text(KycUploadStatus.draftKept), findsOneWidget);
      expect(store.drafts[kycUserId]?.of(KycDocumentType.identity).images, hasLength(2));
    });

    testWidgets('shows the API refusal', (tester) async {
      store.drafts[kycUserId] = identityDraft(_identityFields);
      stubIdentityUpload(() async => const Failure(AppFailure(
            code: 'KYC_DOCUMENTS_LOCKED',
            message: 'Votre dossier est en cours d’examen, validé ou clos : '
                'vous ne pouvez pas modifier vos documents.',
            statusCode: 409,
          )));
      await pump(tester, const IdentityDetailsScreen());

      await tapVisible(tester, find.text('Envoyer ce document'));

      expect(find.textContaining('vous ne pouvez pas modifier vos documents'), findsOneWidget);
      expect(find.text(KycUploadStatus.draftKept), findsNothing);
    });
  });

  group('licence details', () {
    KycDraft licenceDraft(Map<String, String> fields) => KycDraft.empty
        .withImage(KycDocumentType.drivingLicence, DocumentSide.front, '/f.jpg')
        .withImage(KycDocumentType.drivingLicence, DocumentSide.back, '/b.jpg')
        .withFields(KycDocumentType.drivingLicence, fields);

    testWidgets('requires the category B', (tester) async {
      store.drafts[kycUserId] = licenceDraft({..._licenceFields, KycFields.categories: ''});
      await pump(tester, const LicenceDetailsScreen());

      await tapVisible(tester, find.widgetWithText(FilterChip, 'A'));
      await tapVisible(tester, find.text('Envoyer ce document'));

      expect(find.text('Votre permis doit comporter la catégorie B pour louer une voiture.'), findsOneWidget);
    });

    testWidgets('sends the licence with its categories', (tester) async {
      store.drafts[kycUserId] = licenceDraft({..._licenceFields, KycFields.categories: 'B'});
      when(() => repository.uploadDrivingLicence(
            fields: any(named: 'fields'),
            front: any(named: 'front'),
            back: any(named: 'back'),
            onProgress: any(named: 'onProgress'),
          )).thenAnswer((_) async => Success(KycDocument.fromJson(kycDocumentJson(type: 'DRIVING_LICENCE'))));
      await pump(tester, const LicenceDetailsScreen());

      await tapVisible(tester, find.widgetWithText(FilterChip, 'A'));
      await tapVisible(tester, find.text('Envoyer ce document'));

      final fields = verify(() => repository.uploadDrivingLicence(
            fields: captureAny(named: 'fields'),
            front: any(named: 'front'),
            back: any(named: 'back'),
            onProgress: any(named: 'onProgress'),
          )).captured.single as Map<String, String>;
      expect(fields[KycFields.categories], 'A,B');
      expect(find.text('Permis de conduire envoyé.'), findsOneWidget);
    });
  });
}
