import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/kyc/data/kyc_photo_capture.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/presentation/screens/kyc_appeal_screen.dart';
import 'package:wayicar/features/kyc/presentation/screens/kyc_review_screen.dart';
import 'package:wayicar/features/kyc/presentation/screens/kyc_selfie_screen.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';

import '../../../../helpers/fixtures.dart';
import '../../../../helpers/mocks.dart';
import '../../../../helpers/pump_app.dart';
import '../../kyc_fakes.dart';
import '../../kyc_fixtures.dart';

void main() {
  setUpAll(registerKycFallbacks);

  late MockKycRepository repository;
  late MockProfileRepository profile;
  late InMemoryKycLocalStore store;
  late FakeKycPhotoCapture capture;

  setUp(() {
    repository = MockKycRepository();
    profile = MockProfileRepository();
    store = InMemoryKycLocalStore();
    capture = FakeKycPhotoCapture();
    when(() => profile.cachedUser()).thenReturn(sampleUser());
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
  });

  Future<void> pump(WidgetTester tester, Widget screen, Map<String, dynamic> file) async {
    when(() => repository.fetch()).thenAnswer((_) async => Success(KycFile.fromJson(file)));
    await pumpScreen(
      tester,
      screen,
      signedIn: true,
      overrides: [
        ...kycOverrides(repository: repository, store: store, capture: capture),
        profileRepositoryProvider.overrideWithValue(profile),
      ],
    );
  }

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  group('selfie', () {
    testWidgets('gives guidance and takes the selfie with the front camera only', (tester) async {
      await pump(tester, const KycSelfieScreen(), kycFileJson());

      expect(find.textContaining('lunettes de soleil'), findsOneWidget);
      expect(find.text('Galerie'), findsNothing);

      await tapVisible(tester, find.text('Prendre mon selfie'));

      expect(capture.calls.single, (source: CaptureSource.camera, selfie: true));
      expect(find.text('Envoyer mon selfie'), findsOneWidget);
      expect(find.text('Reprendre'), findsOneWidget);
    });

    testWidgets('sends the selfie', (tester) async {
      store.drafts[kycUserId] =
          KycDraft.empty.withImage(KycDocumentType.selfie, DocumentSide.front, '/selfie.jpg');
      when(() => repository.uploadSelfie(any(), onProgress: any(named: 'onProgress'))).thenAnswer(
          (_) async => Success(KycDocument.fromJson(kycDocumentJson(type: 'SELFIE', kind: null))));
      await pump(tester, const KycSelfieScreen(), kycFileJson());

      await tapVisible(tester, find.text('Envoyer mon selfie'));

      verify(() => repository.uploadSelfie(any(), onProgress: any(named: 'onProgress'))).called(1);
      expect(find.text('Selfie envoyé.'), findsOneWidget);
    });

    testWidgets('shows the lock after too many failed selfies', (tester) async {
      store.drafts[kycUserId] =
          KycDraft.empty.withImage(KycDocumentType.selfie, DocumentSide.front, '/selfie.jpg');
      when(() => repository.uploadSelfie(any(), onProgress: any(named: 'onProgress'))).thenAnswer(
        (_) async => const Failure(AppFailure(
          code: 'KYC_TEMPORARILY_LOCKED',
          message: 'Trop de tentatives de vérification ont échoué. '
              'Votre parcours est suspendu temporairement : réessayez plus tard.',
          statusCode: 429,
        )),
      );
      await pump(tester, const KycSelfieScreen(), kycFileJson());

      await tapVisible(tester, find.text('Envoyer mon selfie'));

      expect(find.textContaining('Votre parcours est suspendu temporairement'), findsOneWidget);
    });
  });

  group('review', () {
    testWidgets('summarises the documents and sends the file', (tester) async {
      when(() => repository.submit())
          .thenAnswer((_) async => Success(KycFile.fromJson(kycFileJson(status: 'MANUAL_REVIEW'))));
      await pump(tester, const KycReviewScreen(), readyKycFileJson());

      expect(find.textContaining('Carte nationale d’identité'), findsOneWidget);
      expect(find.textContaining('•••• 7890'), findsWidgets);
      expect(find.textContaining('catégories B'), findsOneWidget);

      await tapVisible(tester, find.text('Transmettre mon dossier'));

      verify(() => repository.submit()).called(1);
      expect(find.textContaining('Dossier transmis'), findsOneWidget);
    });

    testWidgets('shows why the file cannot be sent', (tester) async {
      when(() => repository.submit()).thenAnswer((_) async => const Failure(AppFailure(
            code: 'KYC_INCOMPLETE',
            message: 'Votre dossier est incomplet. Ajoutez les documents manquants ou expirés '
                'avant de l’envoyer.',
            statusCode: 422,
          )));
      await pump(tester, const KycReviewScreen(), readyKycFileJson());

      await tapVisible(tester, find.text('Transmettre mon dossier'));

      expect(find.textContaining('Votre dossier est incomplet'), findsOneWidget);
    });

    testWidgets('cannot send an incomplete file', (tester) async {
      await pump(tester, const KycReviewScreen(), kycFileJson());

      final button = tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Transmettre mon dossier'));
      expect(button.onPressed, isNull);
    });
  });

  group('appeal', () {
    Map<String, dynamic> rejected() => kycFileJson(
          status: 'REJECTED',
          rejection: {'code': 'IDENTITY_MISMATCH', 'message': 'Les informations ne correspondent pas.'},
          appealAllowed: true,
          appealDeadline: '2026-11-18T10:00:00.000Z',
        );

    testWidgets('recalls the reason and the deadline', (tester) async {
      await pump(tester, const KycAppealScreen(), rejected());

      expect(find.text('Les informations ne correspondent pas.'), findsOneWidget);
      expect(find.textContaining('18/11/2026'), findsOneWidget);
    });

    testWidgets('states the appeal limits of the API', (tester) async {
      await pump(tester, const KycAppealScreen(), rejected());

      expect(find.textContaining('Un seul recours est possible, dans les 30 jours suivant le refus'), findsOneWidget);
    });

    testWidgets('asks for a longer explanation', (tester) async {
      await pump(tester, const KycAppealScreen(), rejected());

      await tester.enterText(find.byType(TextField), 'Erreur');
      await tapVisible(tester, find.text('Envoyer mon recours'));

      expect(find.text('Expliquez votre recours en 10 à 1 000 caractères.'), findsOneWidget);
      verifyNever(() => repository.appeal(any()));
    });

    testWidgets('sends the appeal', (tester) async {
      when(() => repository.appeal(any()))
          .thenAnswer((_) async => Success(KycFile.fromJson(kycFileJson(status: 'APPEAL_PENDING'))));
      await pump(tester, const KycAppealScreen(), rejected());

      await tester.enterText(find.byType(TextField), 'Mon nom est bien celui de ma pièce.');
      await tapVisible(tester, find.text('Envoyer mon recours'));

      verify(() => repository.appeal('Mon nom est bien celui de ma pièce.')).called(1);
      expect(find.textContaining('Recours envoyé'), findsOneWidget);
    });
  });
}
