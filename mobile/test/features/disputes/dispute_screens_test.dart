import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/multipart_uploader.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/disputes/data/disputes_providers.dart';
import 'package:wayicar/features/disputes/domain/dispute_models.dart';
import 'package:wayicar/features/disputes/domain/disputes_repository.dart';
import 'package:wayicar/features/disputes/presentation/screens/dispute_case_screen.dart';
import 'package:wayicar/features/disputes/presentation/screens/disputes_screen.dart';
import 'package:wayicar/shared/media/image_upload_processor.dart';
import 'package:wayicar/shared/media/photo_capture.dart';
import 'package:wayicar/shared/widgets/app_text_field.dart';

import '../../helpers/pump_app.dart';
import '../../helpers/small_phone.dart';
import 'dispute_fixtures.dart';

class _FakeDisputes implements DisputesRepository {
  _FakeDisputes(this.dispute);

  Map<String, dynamic> dispute;
  final List<String> calls = [];
  final List<Object?> sent = [];

  @override
  Future<Result<List<DisputeSummary>>> mine({String? bookingId}) async {
    calls.add('mine');
    return Success([DisputeSummary.fromJson(dispute)]);
  }

  @override
  Future<Result<Dispute>> detail(String id) async => Success(Dispute.fromJson(dispute));

  @override
  Future<Result<Dispute>> accept(String id) async {
    calls.add('accept');
    return Success(Dispute.fromJson(dispute));
  }

  @override
  Future<Result<Dispute>> appeal(String id, String reason) async {
    calls.add('appeal');
    sent.add(reason);
    return Success(Dispute.fromJson(dispute));
  }

  @override
  Future<Result<Dispute>> answerInfo(String id, String body) async {
    calls.add('answerInfo');
    sent.add(body);
    return Success(Dispute.fromJson(dispute));
  }

  @override
  Future<Result<void>> sendMessage(String id, String body, {required String idempotencyKey}) async {
    calls.add('sendMessage');
    sent.add(body);
    return const Success(null);
  }

  @override
  Future<Result<DisputeEvidence>> addEvidence(
    String id, {
    required EvidenceKind kind,
    required UploadFile file,
    String? description,
    DateTime? capturedAt,
    required String idempotencyKey,
    UploadProgress? onProgress,
  }) async {
    calls.add('addEvidence');
    sent.add(kind);
    return Success(DisputeEvidence.fromJson({'id': 'e9', 'kind': kind.apiName, 'status': 'PENDING', 'mine': true}));
  }

  @override
  Future<Result<void>> removeEvidence(String id, String evidenceId) async {
    calls.add('removeEvidence');
    return const Success(null);
  }
}

class _FakeCapture implements PhotoCapture {
  final List<String> deleted = [];

  @override
  Future<String?> capture(CaptureSource source, {bool selfie = false}) async => '/tmp/photo.jpg';

  @override
  Future<List<String>> captureMany({required int limit}) async => const [];

  @override
  Future<void> delete(String path) async => deleted.add(path);
}

class _FakeProcessor implements ImageUploadProcessor {
  @override
  Future<UploadFile?> prepare(String path) async =>
      UploadFile(bytes: Uint8List(8), fileName: 'photo.jpg', mediaType: 'image/jpeg');
}

void main() {
  late _FakeDisputes repository;
  late _FakeCapture capture;

  setUp(() {
    repository = _FakeDisputes(disputeJson());
    capture = _FakeCapture();
  });

  Future<void> pump(WidgetTester tester, Widget screen) => pumpScreen(
    tester,
    screen,
    signedIn: true,
    stubs: ['/disputes/:id'],
    overrides: [
      disputesRepositoryProvider.overrideWithValue(repository),
      disputeEvidenceCaptureProvider.overrideWithValue(capture),
      disputeEvidenceProcessorProvider.overrideWithValue(_FakeProcessor()),
    ],
  );

  Finder field(String label) =>
      find.descendant(of: find.widgetWithText(AppTextField, label), matching: find.byType(TextField));

  Future<void> tapText(WidgetTester tester, String text) async {
    await tester.scrollUntilVisible(find.text(text), 200, scrollable: find.byType(Scrollable).first);
    await tester.tap(find.text(text));
    await tester.pumpAndSettle();
  }

  group('liste des litiges (ECR-16)', () {
    testWidgets('chaque dossier montre sa référence, son statut et l’attente d’une réponse', (tester) async {
      repository.dispute = disputeJson(status: 'DECISION_VALIDATED', actions: ['MESSAGE', 'ACCEPT_DECISION']);
      await pump(tester, const DisputesScreen());
      expect(find.text('LIT-7KQ2MX'), findsOneWidget);
      expect(find.text('Décision rendue'), findsOneWidget);
      expect(find.text('Une réponse de votre part est attendue.'), findsOneWidget);
      await tester.tap(find.text('LIT-7KQ2MX'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor('/disputes/:id')), findsOneWidget);
    });
  });

  group('dossier (MFC-11B à 11D)', () {
    testWidgets('la décision s’accepte ou se conteste, motif exigé', (tester) async {
      repository.dispute = disputeJson(
        status: 'DECISION_VALIDATED',
        actions: ['MESSAGE', 'ACCEPT_DECISION', 'APPEAL'],
        decision: decisionJson(),
      );
      await pump(tester, const DisputeCaseScreen(disputeId: 'd1'));
      expect(find.text('Retenue partielle de la caution'), findsOneWidget);
      expect(find.text('Retenue sur la caution'), findsOneWidget);

      await tapText(tester, 'Accepter la décision');
      await tester.tap(find.widgetWithText(FilledButton, 'Accepter'));
      await tester.pumpAndSettle();
      expect(repository.calls, contains('accept'));

      await tapText(tester, 'Contester la décision');
      await tester.enterText(find.byType(TextField).last, 'Non');
      await tester.tap(find.widgetWithText(FilledButton, 'Contester'));
      await tester.pumpAndSettle();
      expect(repository.calls, isNot(contains('appeal')));
      await tester.enterText(find.byType(TextField).last, 'La jante était déjà rayée au départ.');
      await tester.tap(find.widgetWithText(FilledButton, 'Contester'));
      await tester.pumpAndSettle();
      expect(repository.sent.last, 'La jante était déjà rayée au départ.');
    });

    testWidgets('un complément demandé se renvoie depuis le dossier', (tester) async {
      repository.dispute = disputeJson(
        status: 'AWAITING_INFO',
        actions: ['ADD_EVIDENCE', 'MESSAGE', 'ANSWER_INFO'],
        infoRequest: {'message': 'Envoyez la photo de la jante au départ.', 'expectedFromMe': true},
      );
      await pump(tester, const DisputeCaseScreen(disputeId: 'd1'));
      expect(find.text('L’équipe Wayicar attend un complément de votre part.'), findsOneWidget);
      await tester.enterText(field('Votre réponse'), 'Photo ajoutée au dossier.');
      await tapText(tester, 'Envoyer le complément');
      expect(repository.calls, contains('answerInfo'));
    });

    testWidgets('un message part et le fil se recharge', (tester) async {
      repository.dispute = disputeJson(messages: [messageJson()]);
      await pump(tester, const DisputeCaseScreen(disputeId: 'd1'));
      await tester.scrollUntilVisible(
        field('Votre message'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.text('La jante était intacte au départ.'), findsOneWidget);
      expect(find.text('Propriétaire'), findsOneWidget);
      await tester.enterText(field('Votre message'), 'Voici ma version.');
      await tapText(tester, 'Envoyer le message');
      expect(repository.sent.last, 'Voici ma version.');
    });

    testWidgets('une facture photographiée rejoint les pièces', (tester) async {
      await pump(tester, const DisputeCaseScreen(disputeId: 'd1'));
      expect(find.text('Contrat de location'), findsOneWidget);
      expect(find.text('Jointe par Wayicar'), findsOneWidget);
      await tapText(tester, 'Ajouter une pièce');
      await tester.tap(find.text('Facture ou devis').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Prendre une photo'));
      await tester.pumpAndSettle();
      expect(repository.sent.last, EvidenceKind.invoice);
      expect(capture.deleted, ['/tmp/photo.jpg']);
    });
  });

  group('débordements (320 × 568, texte à 200 %)', () {
    testWidgets('liste', (tester) async {
      await useSmallPhoneWithLargeText(tester);
      await pump(tester, const DisputesScreen());
      await scrollThrough(tester);
      expect(tester.takeException(), isNull);
    });

    testWidgets('dossier complet : décision, reste dû, complément, messages', (tester) async {
      await useSmallPhoneWithLargeText(tester);
      repository.dispute = disputeJson(
        status: 'DECISION_VALIDATED',
        actions: ['MESSAGE', 'ACCEPT_DECISION', 'APPEAL'],
        decision: decisionJson(outstanding: 1250000),
        messages: [
          messageJson(),
          messageJson(id: 'm2', role: 'SUPPORT', body: 'Nous comparons les photos du départ et du retour.'),
          messageJson(id: 'm3', role: 'RENTER', mine: true, body: 'a' * 400),
        ],
      );
      await pump(tester, const DisputeCaseScreen(disputeId: 'd1'));
      await scrollThrough(tester);
      expect(tester.takeException(), isNull);
    });
  });
}
