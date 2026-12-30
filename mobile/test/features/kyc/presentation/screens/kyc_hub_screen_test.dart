import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/domain/kyc_requirements.dart';
import 'package:wayicar/features/kyc/presentation/screens/kyc_hub_screen.dart';

import '../../../../helpers/pump_app.dart';
import '../../kyc_fakes.dart';
import '../../kyc_fixtures.dart';

const _stubs = [
  AppRoutes.kycIdentity,
  AppRoutes.kycLicencePhotos,
  AppRoutes.kycSelfie,
  AppRoutes.kycReview,
  AppRoutes.kycAppeal,
];

void main() {
  late MockKycRepository repository;
  late InMemoryKycLocalStore store;

  setUp(() {
    repository = MockKycRepository();
    store = InMemoryKycLocalStore();
  });

  Future<GoRouter> pump(WidgetTester tester, Map<String, dynamic> json) async {
    when(() => repository.fetch()).thenAnswer((_) async => Success(KycFile.fromJson(json)));
    return pumpScreen(
      tester,
      const KycHubScreen(),
      signedIn: true,
      overrides: kycOverrides(repository: repository, store: store),
      stubs: _stubs,
    );
  }

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  testWidgets('a new driver sees the three documents to provide and starts with the ID', (tester) async {
    await pump(tester, kycFileJson());

    expect(find.text('Profil conducteur'), findsOneWidget);
    expect(find.text('Une vérification, une seule fois'), findsOneWidget);
    expect(find.text('Pièce d’identité'), findsOneWidget);
    expect(find.text('Permis de conduire'), findsOneWidget);
    expect(find.text('Selfie'), findsOneWidget);
    expect(find.text('Ajouter'), findsNWidgets(3));

    await tapVisible(tester, find.text('Ajouter ma pièce d’identité'));
    expect(find.text(stubFor(AppRoutes.kycIdentity)), findsOneWidget);
  });

  testWidgets('the button names the next document to add (Figma 07b)', (tester) async {
    await pump(tester, kycFileJson(documents: [kycDocumentJson()], missing: ['DRIVING_LICENCE', 'SELFIE']));

    expect(find.text('Ajoutée'), findsOneWidget);
    expect(find.text('Ajouter'), findsNWidgets(2));

    await tapVisible(tester, find.text('Ajouter mon permis'));
    expect(find.text(stubFor(AppRoutes.kycLicencePhotos)), findsOneWidget);
  });

  testWidgets('the review time comes from the API', (tester) async {
    when(() => repository.fetch()).thenAnswer((_) async => Success(KycFile.fromJson(kycFileJson())));
    await pumpScreen(
      tester,
      const KycHubScreen(),
      signedIn: true,
      overrides: kycOverrides(
        repository: repository,
        store: store,
        requirements: KycRequirements.fromJson(kycRequirementsJson(reviewSlaHours: 48)),
      ),
    );

    expect(find.textContaining('Validation en moins de 48\u00a0h.'), findsOneWidget);
  });

  testWidgets('« Continuer, je finirai plus tard » goes back', (tester) async {
    final router = await pump(tester, kycFileJson());
    expect(find.text('Continuer, je finirai plus tard'), findsNothing);

    router.go(AppRoutes.kycReview);
    unawaited(router.push('/'));
    await tester.pumpAndSettle();
    await tapVisible(tester, find.text('Continuer, je finirai plus tard'));

    expect(find.text(stubFor(AppRoutes.kycReview)), findsOneWidget);
  });

  testWidgets('an owner only sees the documents the API requires', (tester) async {
    await pump(tester, kycFileJson(required: ['IDENTITY', 'SELFIE'], missing: ['IDENTITY', 'SELFIE']));

    expect(find.text('Permis de conduire'), findsNothing);
    expect(find.text('Vérification d’identité'), findsOneWidget);
    expect(find.text('Ajouter'), findsNWidgets(2));
  });

  testWidgets('opens the journey of a document from the checklist', (tester) async {
    await pump(tester, kycFileJson());

    await tapVisible(tester, find.text('Selfie'));

    expect(find.text(stubFor(AppRoutes.kycSelfie)), findsOneWidget);
  });

  testWidgets('shows that a draft is kept on the phone', (tester) async {
    store.drafts[kycUserId] =
        KycDraft.empty.withImage(KycDocumentType.drivingLicence, DocumentSide.front, '/f.jpg');
    await pump(tester, kycFileJson());

    expect(find.text('Brouillon enregistré sur ce téléphone'), findsOneWidget);
  });

  testWidgets('a complete file leads to the review before sending', (tester) async {
    await pump(tester, readyKycFileJson());

    expect(find.text('Ajoutée'), findsOneWidget);
    expect(find.text('Ajouté'), findsNWidgets(2));
    await tapVisible(tester, find.text('Vérifier et transmettre'));

    expect(find.text(stubFor(AppRoutes.kycReview)), findsOneWidget);
  });

  testWidgets('in review, the user waits without action', (tester) async {
    await pump(tester, kycFileJson(
      status: 'MANUAL_REVIEW',
      documents: [kycDocumentJson(status: 'IN_REVIEW')],
      missing: [],
      submittedAt: '2026-10-19T10:00:00.000Z',
    ));

    expect(find.text('Dossier en cours d’examen'), findsOneWidget);
    expect(find.textContaining('Transmis le 19 oct. 2026'), findsOneWidget);
    expect(find.textContaining('Ajouter m'), findsNothing);
    expect(find.text('Continuer'), findsNothing);
  });

  testWidgets('reopened after the decision, shows the new status without a manual refresh', (tester) async {
    final router = await pump(tester, kycFileJson(
      status: 'MANUAL_REVIEW',
      documents: [kycDocumentJson(status: 'IN_REVIEW')],
      missing: [],
      submittedAt: '2026-10-19T10:00:00.000Z',
    ));
    await tester.pumpAndSettle();
    expect(find.text('Dossier en cours d’examen'), findsOneWidget);
    when(() => repository.fetch()).thenAnswer((_) async => Success(KycFile.fromJson(kycFileJson(
          status: 'VERIFIED',
          documents: [kycDocumentJson(status: 'ACCEPTED')],
          missing: [],
          expiresOn: '2032-02-28',
        ))));

    router.go(AppRoutes.kycReview);
    await tester.pumpAndSettle();
    router.go('/');
    await tester.pumpAndSettle();

    expect(find.text('Identité vérifiée'), findsOneWidget);
  });

  testWidgets('complements requested: shows the reviewer message and the document to replace',
      (tester) async {
    await pump(tester, kycFileJson(
      status: 'INFO_REQUIRED',
      documents: [kycDocumentJson(status: 'REJECTED')],
      missing: [],
      toReplace: ['IDENTITY'],
      requestedDocuments: ['IDENTITY'],
      userMessage: 'Le recto de votre CNI est flou. Reprenez la photo bien à plat.',
    ));

    expect(find.text('Compléments demandés'), findsOneWidget);
    expect(find.text('Message de l’équipe Wayicar'), findsOneWidget);
    expect(find.text('Le recto de votre CNI est flou. Reprenez la photo bien à plat.'), findsOneWidget);
    expect(find.text('À remplacer'), findsOneWidget);
    await tapVisible(tester, find.text('Continuer'));
    expect(find.text(stubFor(AppRoutes.kycIdentity)), findsOneWidget);
  });

  testWidgets('refused with appeal allowed: shows the reason, the deadline and the appeal', (tester) async {
    await pump(tester, kycFileJson(
      status: 'REJECTED',
      missing: [],
      toReplace: ['IDENTITY'],
      rejection: {'code': 'DOCUMENT_UNREADABLE', 'message': 'Votre pièce d’identité est illisible.'},
      appealAllowed: true,
      appealDeadline: '2026-11-18T10:00:00.000Z',
    ));

    expect(find.text('Vérification refusée'), findsOneWidget);
    expect(find.text('Votre pièce d’identité est illisible.'), findsOneWidget);
    expect(find.textContaining('jusqu’au 18/11/2026'), findsOneWidget);

    await tapVisible(tester, find.text('Contester ce refus'));
    expect(find.text(stubFor(AppRoutes.kycAppeal)), findsOneWidget);
  });

  testWidgets('refused without appeal: no appeal button', (tester) async {
    await pump(tester, kycFileJson(
      status: 'REJECTED',
      rejection: {'code': 'UNABLE_TO_VERIFY', 'message': 'Nous ne pouvons pas valider votre dossier.'},
    ));

    expect(find.text('Contester ce refus'), findsNothing);
  });

  testWidgets('final refusal: no action, contact the support', (tester) async {
    await pump(tester, kycFileJson(
      status: 'REJECTED_FINAL',
      rejection: {'code': 'UNABLE_TO_VERIFY', 'message': 'Nous ne pouvons pas valider votre dossier.'},
      appealAllowed: true,
    ));

    expect(find.text('Refus définitif'), findsOneWidget);
    expect(find.textContaining('Contactez le support Wayicar'), findsOneWidget);
    expect(find.text('Contester ce refus'), findsNothing);
    expect(find.text('Continuer'), findsNothing);
  });

  testWidgets('verified: shows the validity date', (tester) async {
    await pump(tester, kycFileJson(
      status: 'VERIFIED',
      documents: [kycDocumentJson(status: 'ACCEPTED')],
      missing: [],
      expiresOn: '2032-02-28',
    ));

    expect(find.text('Identité vérifiée'), findsOneWidget);
    expect(find.textContaining('jusqu’au 28/02/2032'), findsOneWidget);
    expect(find.text('Validé'), findsOneWidget);
  });

  testWidgets('expired: asks for the expired document again', (tester) async {
    await pump(tester, kycFileJson(
      status: 'EXPIRED',
      documents: [kycDocumentJson(status: 'ACCEPTED', expiryDate: '2026-10-01')],
      missing: [],
      expired: ['IDENTITY'],
    ));

    expect(find.text('Document expiré'), findsOneWidget);
    expect(find.text('Expiré, à renvoyer'), findsOneWidget);
    expect(find.text('Continuer'), findsOneWidget);
  });

  testWidgets('suspended: limited access and support', (tester) async {
    await pump(tester, kycFileJson(status: 'SUSPENDED', missing: []));

    expect(find.text('Vérification suspendue'), findsOneWidget);
    expect(find.textContaining('Contactez le support Wayicar'), findsOneWidget);
  });

  testWidgets('revoked: every document must be sent again', (tester) async {
    await pump(tester, kycFileJson(status: 'REVOKED', missing: [], toReplace: ['IDENTITY', 'DRIVING_LICENCE', 'SELFIE']));

    expect(find.text('Vérification retirée'), findsOneWidget);
    expect(find.text('À remplacer'), findsNWidgets(3));
  });

  testWidgets('locked after too many selfie failures: uploads disabled until the date', (tester) async {
    await pump(tester, kycFileJson(lockedUntil: '2026-10-21T10:00:00.000Z'));

    expect(find.textContaining('Trop de tentatives ont échoué'), findsOneWidget);
    expect(find.textContaining('Ajouter m'), findsNothing);
    await tester.tap(find.text('Selfie'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.kycSelfie)), findsNothing);
  });

  testWidgets('shows an error with retry when the file cannot load', (tester) async {
    when(() => repository.fetch()).thenAnswer((_) async =>
        const Failure(AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage)));
    await pumpScreen(
      tester,
      const KycHubScreen(),
      signedIn: true,
      overrides: kycOverrides(repository: repository, store: store),
    );

    expect(find.text(AppFailure.networkMessage), findsOneWidget);
    when(() => repository.fetch()).thenAnswer((_) async => Success(KycFile.fromJson(kycFileJson())));
    await tester.tap(find.text('Réessayer'));
    await tester.pumpAndSettle();
    expect(find.text('Une vérification, une seule fois'), findsOneWidget);
  });

  testWidgets('shows the offline copy without network', (tester) async {
    store.files[kycUserId] = KycFile.fromJson(kycFileJson(status: 'MANUAL_REVIEW', missing: []));
    when(() => repository.fetch()).thenAnswer((_) async =>
        const Failure(AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage)));
    await pumpScreen(
      tester,
      const KycHubScreen(),
      signedIn: true,
      online: false,
      overrides: kycOverrides(repository: repository, store: store),
    );

    expect(find.text('Dossier en cours d’examen'), findsOneWidget);
    expect(find.byType(Scrollable), findsWidgets);
  });
}
