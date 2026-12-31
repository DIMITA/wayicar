
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/contracts/domain/contract_codes.dart';
import 'package:wayicar/features/contracts/domain/contract_models.dart';
import 'package:wayicar/features/contracts/presentation/screens/contract_document_screen.dart';
import 'package:wayicar/shared/data/cached.dart';
import 'package:wayicar/shared/widgets/otp_input.dart';

import '../../../../helpers/pump_app.dart';
import '../../../bookings/booking_screen_harness.dart';
import '../../contract_fakes.dart';
import '../../contract_fixtures.dart';
import '../../contract_screen_harness.dart';
import 'package:flutter/services.dart';
import 'package:wayicar/features/contracts/data/contracts_providers.dart';
import 'package:wayicar/features/contracts/presentation/widgets/contract_shares_sheet.dart';

void main() {
  setUpAll(registerContractFallbacks);

  late ContractHarness harness;

  setUp(() => harness = ContractHarness());

  const screen = ContractDocumentScreen(documentId: 'd1');

  const consent = apiConsentText;

  void answerCode() => when(() => harness.repository.requestSignatureCode('d1')).thenAnswer(
    (_) async => Success(SignatureCodeTicket.fromJson({'expiresInSeconds': 600, 'phoneMasked': '+229 01 ** ** 00 02'})),
  );

  void answerSign(Result<ContractDocument> result) => when(
    () => harness.repository.sign(
      'd1',
      documentSha256: any(named: 'documentSha256'),
      code: any(named: 'code'),
    ),
  ).thenAnswer((_) async => result);

  Future<void> askCode(WidgetTester tester) async {
    await tapVisible(tester, find.text(consent));
    await tapVisible(tester, find.text('Recevoir le code par SMS'));
  }

  Future<void> typeCode(WidgetTester tester, String code) async {
    await tester.enterText(find.descendant(of: find.byType(OtpInput), matching: find.byType(TextField)), code);
    await tester.pumpAndSettle();
  }

  group('reading', () {
    testWidgets('shows the exact text, the version, the fingerprint and the deadline', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      await harness.pump(tester, screen);

      expect(find.text('Contrat CT-7K3M9QXA · version 1'), findsOneWidget);
      expect(find.text('À signer'), findsOneWidget);
      expect(find.text('Votre signature est attendue.'), findsOneWidget);
      expect(find.textContaining('Signature attendue sous'), findsOneWidget);
      expect(find.text('Les parties'), findsOneWidget);
      expect(find.textContaining('Awa Koné'), findsOneWidget);
      await scrollTo(tester, find.textContaining('Empreinte SHA-256'));
      expect(find.textContaining(sha), findsWidgets);
    });

    testWidgets('an amendment lists what changes', (tester) async {
      harness.repository.showDocument(
        documentDetailJson(kind: 'AMENDMENT', number: 'CT-7K3M9QXA-A1', amendment: amendmentJson()),
      );
      await harness.pump(tester, screen);

      expect(find.text('Prolongation'), findsOneWidget);
      expect(find.text('Fin de location'), findsOneWidget);
      expect(find.textContaining('05/11/2026 à 09:00'), findsOneWidget);
    });

    testWidgets('offline, the copy read earlier is shown with its date and signing waits', (tester) async {
      harness.store.copies['u1:document:d1'] = Cached(documentDetailJson(), DateTime.utc(2026, 10, 19, 18));
      when(() => harness.repository.document('d1')).thenAnswer(
        (_) async => const Failure(AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage)),
      );
      await harness.pump(tester, screen, online: false);

      expect(find.textContaining('Hors connexion - données du'), findsOneWidget);
      expect(find.text('Les parties'), findsOneWidget);
      await scrollTo(tester, find.textContaining('Connexion requise pour signer'));
      await scrollTo(tester, find.text('Recevoir le code par SMS'));
      final button = tester.widget<FilledButton>(
        find.ancestor(of: find.text('Recevoir le code par SMS'), matching: find.byType(FilledButton)),
      );
      expect(button.onPressed, isNull);
    });

    testWidgets('a signed document offers the signed PDF and no signature', (tester) async {
      harness.repository.showDocument(
        documentDetailJson(
          status: 'ARCHIVED',
          actions: const ['DOWNLOAD'],
          awaiting: const [],
          signedSha256: signedSha,
          signatures: [
            signatureJson(),
            signatureJson(party: 'RENTER', name: 'Awa Koné'),
          ],
        ),
      );
      when(() => harness.repository.pdf('d1', PdfVariant.signed)).thenAnswer(
        (_) async => Success(ContractPdf(bytes: Uint8List.fromList([1]), filename: 'CT-7K3M9QXA-signe.pdf')),
      );
      await harness.pump(tester, screen);

      expect(find.text('Signé par les deux parties et archivé.'), findsOneWidget);
      expect(find.textContaining('Koffi Mensah'), findsWidgets);
      expect(find.text('Recevoir le code par SMS'), findsNothing);
      await tapVisible(tester, find.text('Télécharger le PDF signé'));
      expect(harness.pdfs.files.single.filename, 'CT-7K3M9QXA-signe.pdf');
      expect(find.textContaining('PDF enregistré'), findsOneWidget);
    });

    testWidgets('opens the proof file', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      await harness.pump(tester, screen, stubs: [AppRoutes.contractProofPattern]);

      await tapVisible(tester, find.text('Voir la preuve et l’intégrité'));
      expect(find.text(stubFor(AppRoutes.contractProofPattern)), findsOneWidget);
    });
  });

  group('signature', () {
    testWidgets('the code is sent only once the consent is ticked', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      answerCode();
      await harness.pump(tester, screen);

      await tapVisible(tester, find.text('Recevoir le code par SMS'));
      verifyNever(() => harness.repository.requestSignatureCode(any()));

      await askCode(tester);
      verify(() => harness.repository.requestSignatureCode('d1')).called(1);
      expect(find.textContaining('+229 01 ** ** 00 02'), findsOneWidget);
    });

    testWidgets('signs with the code, then says who still has to sign', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      answerCode();
      answerSign(
        Success(
          ContractDocument.fromJson(
            documentDetailJson(
              status: 'PARTIALLY_SIGNED',
              actions: const ['DOWNLOAD'],
              awaiting: const ['OWNER'],
              signatures: [signatureJson(party: 'RENTER', name: 'Awa Koné')],
            ),
          ),
        ),
      );
      await harness.pump(tester, screen);

      await askCode(tester);
      await typeCode(tester, '123456');
      await tapVisible(tester, find.text('Signer le contrat'));

      verify(() => harness.repository.sign('d1', documentSha256: sha, code: '123456')).called(1);
      expect(find.text('Signature enregistrée. Le propriétaire doit encore signer.'), findsOneWidget);
      expect(find.text('Recevoir le code par SMS'), findsNothing);
    });

    testWidgets('a wrong code is shown under the code', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      answerCode();
      answerSign(const Failure(AppFailure(code: 'OTP_INVALID', message: 'Code incorrect. Vérifiez le code reçu.')));
      await harness.pump(tester, screen);

      await askCode(tester);
      await typeCode(tester, '000000');
      await tapVisible(tester, find.text('Signer le contrat'));

      expect(find.text('Code incorrect. Vérifiez le code reçu.'), findsOneWidget);
      expect(find.text('Signer le contrat'), findsOneWidget);
    });

    testWidgets('an expired code asks for a new one', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      answerCode();
      answerSign(
        const Failure(AppFailure(code: 'OTP_EXPIRED', message: 'Ce code a expiré. Veuillez demander un nouveau code.')),
      );
      await harness.pump(tester, screen);

      await askCode(tester);
      await typeCode(tester, '123456');
      await tapVisible(tester, find.text('Signer le contrat'));

      expect(find.text('Ce code a expiré. Veuillez demander un nouveau code.'), findsOneWidget);
      expect(find.text('Recevoir le code par SMS'), findsOneWidget);
    });

    testWidgets('an obsolete version opens the active one', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      answerCode();
      answerSign(
        const Failure(
          AppFailure(
            code: 'CONTRACT_VERSION_OBSOLETE',
            message: 'Cette version a été remplacée.',
            details: {'activeDocumentId': 'd3'},
          ),
        ),
      );
      await harness.pump(tester, screen, stubs: [AppRoutes.contractDocumentPattern]);

      await askCode(tester);
      await typeCode(tester, '123456');
      await tapVisible(tester, find.text('Signer le contrat'));

      expect(find.text(stubFor(AppRoutes.contractDocumentPattern)), findsOneWidget);
    });

    testWidgets('an unverified identity leads to the KYC', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      answerCode();
      answerSign(const Failure(AppFailure(code: 'KYC_REQUIRED', message: 'Vérifiez votre identité.')));
      await harness.pump(tester, screen, stubs: [AppRoutes.kyc]);

      await askCode(tester);
      await typeCode(tester, '123456');
      await tapVisible(tester, find.text('Signer le contrat'));
      await tapVisible(tester, find.text('Vérifier mon identité'));

      expect(find.text(stubFor(AppRoutes.kyc)), findsOneWidget);
    });
  });

  group('refusal', () {
    testWidgets('explains the consequences and sends the reason', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      when(() => harness.repository.refuse('d1', reason: 'Prix différent')).thenAnswer(
        (_) async => Success(
          ContractDocument.fromJson(
            documentDetailJson(status: 'REFUSED', actions: const ['DOWNLOAD'], awaiting: const []),
          ),
        ),
      );
      await harness.pump(tester, screen);

      await tapVisible(tester, find.text('Refuser de signer'));
      expect(find.textContaining('le départ devient impossible'), findsOneWidget);
      await tester.enterText(find.byType(TextField).last, 'Prix différent');
      await tester.tap(find.text('Confirmer le refus'));
      await tester.pumpAndSettle();

      verify(() => harness.repository.refuse('d1', reason: 'Prix différent')).called(1);
      expect(find.text('Signature refusée'), findsWidgets);
    });

    testWidgets('cancelling the sheet sends nothing', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      await harness.pump(tester, screen);

      await tapVisible(tester, find.text('Refuser de signer'));
      await tester.tap(find.text('Annuler'));
      await tester.pumpAndSettle();

      verifyNever(() => harness.repository.refuse(any(), reason: any(named: 'reason')));
    });
  });

  group('signature requirements of the API', () {
    testWidgets('the consent shown is the exact text of the API', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      await harness.pump(tester, screen);

      await scrollTo(tester, find.text(apiConsentText));
      expect(find.text(apiConsentText), findsOneWidget);
    });

    testWidgets('without OTP required, signs with the consent only', (tester) async {
      harness.repository.showDocument(documentDetailJson(otpRequired: false));
      answerSign(Success(ContractDocument.fromJson(documentDetailJson(status: 'PARTIALLY_SIGNED', actions: const ['DOWNLOAD'], awaiting: const ['OWNER']))));
      await harness.pump(tester, screen);

      expect(find.text('Recevoir le code par SMS'), findsNothing);
      await tapVisible(tester, find.text(apiConsentText));
      await tapVisible(tester, find.text('Signer le contrat'));

      verify(() => harness.repository.sign('d1', documentSha256: sha, code: null)).called(1);
      verifyNever(() => harness.repository.requestSignatureCode(any()));
    });

    testWidgets('too many codes: the delay before a new one is shown', (tester) async {
      harness.repository.showDocument(documentDetailJson());
      when(() => harness.repository.requestSignatureCode('d1')).thenAnswer(
        (_) async => const Failure(
          AppFailure(
            code: 'OTP_RATE_LIMITED',
            message: 'Trop de codes demandés.',
            statusCode: 429,
            details: {'retryAfterSeconds': 40},
          ),
        ),
      );
      await harness.pump(tester, screen);

      await askCode(tester);

      await scrollTo(tester, find.text('Trop de codes demandés. Nouvel envoi possible dans 40 s.'));
      expect(find.text('Trop de codes demandés. Nouvel envoi possible dans 40 s.'), findsOneWidget);
    });
  });

  testWidgets('a share link is created, copied and switched off (MFC-07E)', (tester) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') copied = (call.arguments as Map)['text'] as String;
      return null;
    });
    final repository = MockContractsRepository();
    final share = ContractShare(id: 's1', expiresAt: DateTime(2027, 1, 2, 9), openings: 3, url: 'https://x/s/1');
    when(() => repository.shares('d1')).thenAnswer((_) async => Success([share]));
    when(() => repository.share('d1')).thenAnswer((_) async => Success(share));
    when(() => repository.revokeShare('d1', 's1')).thenAnswer((_) async => const Success(null));
    await pumpScreen(
      tester,
      Builder(
        builder: (context) =>
            Scaffold(body: TextButton(onPressed: () => showContractShares(context, 'd1'), child: const Text('go'))),
      ),
      signedIn: true,
      overrides: [contractsRepositoryProvider.overrideWithValue(repository)],
    );
    await tester.tap(find.text('go'));
    await tester.pumpAndSettle();
    expect(find.textContaining('ouvert 3 fois'), findsOneWidget);
    await tester.tap(find.text('Créer un lien'));
    await tester.pumpAndSettle();
    expect(copied, 'https://x/s/1');
    await tester.tap(find.text('Désactiver ce lien'));
    await tester.pumpAndSettle();
    verify(() => repository.revokeShare('d1', 's1')).called(1);
  });
}
