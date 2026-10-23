import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/disputes/domain/dispute_models.dart';
import 'package:wayicar/features/disputes/domain/dispute_rules.dart';

import 'dispute_fixtures.dart';

void main() {
  group('lecture du dossier (docs/api/MFC-11.md)', () {
    test('statut, catégorie, actions et pièces', () {
      final dispute = Dispute.fromJson(disputeJson());
      expect(dispute.reference, 'LIT-7KQ2MX');
      expect(dispute.status, DisputeStatus.investigating);
      expect(dispute.categoryLabel, 'Dommages sur le véhicule');
      expect(dispute.myRole, DisputeRole.renter);
      expect(dispute.can(DisputeUserAction.addEvidence), isTrue);
      expect(dispute.can(DisputeUserAction.appeal), isFalse);
      expect(dispute.evidence.map((item) => item.kind), [EvidenceKind.contract, EvidenceKind.invoice]);
      expect(dispute.evidence.first.linked, isTrue);
      expect(dispute.evidence.last.isImage, isFalse);
    });

    test('un statut inconnu ne casse pas la lecture', () {
      expect(DisputeStatus.fromApi('SOMETHING_NEW'), DisputeStatus.unknown);
      expect(EvidenceKind.fromApi(null), EvidenceKind.unknown);
    });
  });

  group('décision (MFC-11D)', () {
    test('retenue, caution rendue et reste dû', () {
      final decision = Dispute.fromJson(disputeJson(decision: decisionJson(outstanding: 20000))).decision!;
      final lines = decisionLines(decision, depositAmount: 100000);
      expect(lines.map((line) => (line.label, line.amount)), [
        ('Retenue sur la caution', formatFcfa(40000)),
        ('Caution rendue au locataire', formatFcfa(60000)),
        ('Reste dû par le locataire', formatFcfa(20000)),
      ]);
      expect(decision.typeLabel, 'Retenue partielle de la caution');
    });

    test('un remboursement apparaît seul quand rien n’est retenu', () {
      final decision = DisputeDecision.fromJson({
        ...decisionJson(),
        'type': 'REFUND',
        'ownerCompensation': 0,
        'retainedDepositAmount': 0,
        'renterRefundAmount': 15000,
      });
      expect(decisionLines(decision, depositAmount: 0).map((line) => line.label), ['Remboursement au locataire']);
    });
  });

  group('textes', () {
    test('auteur d’un message selon le point de vue', () {
      expect(authorLabel(DisputeMessage.fromJson(messageJson(mine: true, role: 'RENTER'))), 'Vous');
      expect(authorLabel(DisputeMessage.fromJson(messageJson(role: 'SUPPORT'))), 'Équipe Wayicar');
      expect(authorLabel(DisputeMessage.fromJson(messageJson())), 'Propriétaire');
    });

    test('chaque étape de la chronologie a un libellé', () {
      expect(timelineLabel('OPENED'), 'Litige ouvert');
      expect(timelineLabel('DECISION_VALIDATED'), 'Décision rendue');
      expect(timelineLabel('UNEXPECTED'), 'Étape du dossier');
    });

    test('la situation du dossier est expliquée à la partie', () {
      expect(
        statusExplanation(
          Dispute.fromJson(
            disputeJson(status: 'AWAITING_INFO', infoRequest: {'message': 'Photo du départ ?', 'expectedFromMe': true}),
          ),
        ),
        'L’équipe Wayicar attend un complément de votre part.',
      );
      expect(statusExplanation(Dispute.fromJson(disputeJson(status: 'CLOSED'))), 'Le dossier est clos et archivé.');
    });
  });
}
