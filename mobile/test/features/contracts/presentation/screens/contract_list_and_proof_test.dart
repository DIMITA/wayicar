import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/bookings/data/booking_local_store.dart';
import 'package:wayicar/features/contracts/domain/contract_codes.dart';
import 'package:wayicar/features/contracts/domain/contract_models.dart';
import 'package:wayicar/features/contracts/domain/contract_rules.dart';
import 'package:wayicar/features/contracts/presentation/screens/contract_proof_screen.dart';
import 'package:wayicar/features/contracts/presentation/screens/my_contracts_screen.dart';
import 'package:wayicar/features/contracts/presentation/widgets/contract_widgets.dart';

import '../../../../helpers/pump_app.dart';
import '../../../bookings/booking_screen_harness.dart';
import '../../contract_fakes.dart';
import '../../contract_fixtures.dart';
import '../../contract_screen_harness.dart';

void main() {
  setUpAll(registerContractFallbacks);

  late ContractHarness harness;

  setUp(() => harness = ContractHarness());

  group('my contracts', () {
    testWidgets('lists my documents with their booking and status, and opens one', (tester) async {
      harness.repository.showMyContracts([
        documentJson(),
        documentJson(id: 'd2', kind: 'AMENDMENT', number: 'CT-7K3M9QXA-A1', status: 'ARCHIVED', awaiting: const []),
      ]);
      await harness.pump(tester, const MyContractsScreen(), stubs: [AppRoutes.contractDocumentPattern]);

      expect(find.text('Contrat CT-7K3M9QXA · version 1'), findsOneWidget);
      expect(find.text('Avenant CT-7K3M9QXA-A1 · version 1'), findsOneWidget);
      expect(find.textContaining('Réservation WC-7K3M9QXA'), findsNWidgets(2));
      expect(find.text('Signé et archivé'), findsOneWidget);

      await tester.tap(find.text('Contrat CT-7K3M9QXA · version 1'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.contractDocumentPattern)), findsOneWidget);
    });

    testWidgets('filters by kind and status', (tester) async {
      harness.repository.showMyContracts(const []);
      await harness.pump(tester, const MyContractsScreen());

      expect(find.text('Aucun contrat pour ces critères.'), findsOneWidget);
      await tester.tap(find.text('Avenants'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('À signer'));
      await tester.pumpAndSettle();

      verify(
        () => harness.repository.myContracts(
          const ContractListFilter(kind: ContractKind.amendment, group: ContractStatusGroup.toSign),
          page: 1,
          pageSize: any(named: 'pageSize'),
        ),
      ).called(1);
    });

    testWidgets('offline, the last list is shown with its date', (tester) async {
      harness.store.copies['u1:mine:ALL:all'] = Cached([documentJson()], DateTime.utc(2026, 10, 19, 18));
      when(
        () => harness.repository.myContracts(
          any(),
          page: any(named: 'page'),
          pageSize: any(named: 'pageSize'),
        ),
      ).thenAnswer(
        (_) async => const Failure(AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage)),
      );
      await harness.pump(tester, const MyContractsScreen(), online: false);

      expect(find.textContaining('Données enregistrées le'), findsOneWidget);
      expect(find.text('Contrat CT-7K3M9QXA · version 1'), findsOneWidget);
    });
  });

  group('proof and integrity', () {
    testWidgets('shows the fingerprints, the parties, the signatures and the journal', (tester) async {
      when(
        () => harness.repository.integrity('d1'),
      ).thenAnswer((_) async => Success(ContractIntegrity.fromJson(integrityJson(signed: true))));
      when(() => harness.repository.proof('d1')).thenAnswer((_) async => Success(ContractProof.fromJson(proofJson())));
      await harness.pump(tester, const ContractProofScreen(documentId: 'd1'));

      expect(find.text('Document intègre'), findsOneWidget);
      expect(find.textContaining(sha), findsWidgets);
      expect(find.textContaining('Awa Koné'), findsWidgets);
      await scrollTo(tester, find.text('Code à usage unique reçu par SMS'));
      await scrollTo(tester, find.textContaining('Conservé jusqu’au'));
      await scrollTo(tester, find.text('Généré'));
    });

    testWidgets('an anomaly is said plainly', (tester) async {
      when(
        () => harness.repository.integrity('d1'),
      ).thenAnswer((_) async => Success(ContractIntegrity.fromJson(integrityJson(status: 'ANOMALY'))));
      when(() => harness.repository.proof('d1')).thenAnswer((_) async => Success(ContractProof.fromJson(proofJson())));
      await harness.pump(tester, const ContractProofScreen(documentId: 'd1'));

      expect(find.text('Anomalie d’intégrité'), findsOneWidget);
      expect(find.textContaining('départ est bloqué'), findsOneWidget);
    });
  });

  group('contract of a booking', () {
    const card = Scaffold(
      body: SingleChildScrollView(child: BookingContractCard(bookingId: 'b1')),
    );

    testWidgets('leads to the document to sign', (tester) async {
      harness.repository.showContract(bookingContractJson());
      await harness.pump(tester, card, stubs: [AppRoutes.contractDocumentPattern]);

      expect(find.textContaining('Le départ exige le contrat'), findsOneWidget);
      expect(find.text('Votre signature est attendue.'), findsOneWidget);
      await tester.tap(find.text('Lire et signer le contrat'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.contractDocumentPattern)), findsOneWidget);
    });

    testWidgets('fully signed: no button, no warning', (tester) async {
      harness.repository.showContract(
        bookingContractJson(
          status: 'ARCHIVED',
          fullySigned: true,
          documents: [
            documentJson(status: 'ARCHIVED', actions: const ['DOWNLOAD'], awaiting: const []),
          ],
        ),
      );
      await harness.pump(tester, card);

      expect(find.text('Lire et signer le contrat'), findsNothing);
      expect(find.textContaining('Le départ exige le contrat'), findsNothing);
      expect(find.text('Signé par les deux parties et archivé.'), findsOneWidget);
    });

    testWidgets('a failed generation reassures the user', (tester) async {
      when(() => harness.repository.bookingContract('b1')).thenAnswer(
        (_) async => const Failure(
          AppFailure(
            code: 'CONTRACT_GENERATION_FAILED',
            message: 'Le contrat n’a pas pu être généré.',
            statusCode: 503,
          ),
        ),
      );
      await harness.pump(tester, card);

      expect(find.textContaining('Wayicar réessaie automatiquement'), findsOneWidget);
    });
  });
}
