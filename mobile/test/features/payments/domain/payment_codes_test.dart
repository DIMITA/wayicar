import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/features/payments/domain/payment_codes.dart';
import 'package:wayicar/shared/models/status_tone.dart';

void main() {
  group('transaction types', () {
    test('map the API names, unknown types stay readable', () {
      expect(TransactionType.fromApi('CHARGE'), TransactionType.charge);
      expect(TransactionType.fromApi('REFUND'), TransactionType.refund);
      expect(TransactionType.fromApi('DEPOSIT_SETTLEMENT'), TransactionType.depositSettlement);
      expect(TransactionType.fromApi('PAYOUT'), TransactionType.payout);
      expect(TransactionType.fromApi('WALLET_TOPUP'), TransactionType.unknown);
      expect(TransactionType.charge.label, 'Paiement');
      expect(TransactionType.refund.label, 'Remboursement');
      expect(TransactionType.depositSettlement.label, 'Restitution de caution');
      expect(TransactionType.payout.label, 'Versement');
    });

    test('only a charge takes money from the user', () {
      expect(TransactionType.charge.isIncoming, isFalse);
      expect(TransactionType.refund.isIncoming, isTrue);
      expect(TransactionType.depositSettlement.isIncoming, isTrue);
      expect(TransactionType.payout.isIncoming, isTrue);
    });
  });

  test('common states carry a label and a tone', () {
    expect(TransactionState.fromApi('PENDING'), TransactionState.pending);
    expect(TransactionState.fromApi('nope'), TransactionState.unknown);
    expect(TransactionState.succeeded.label, 'Réussie');
    expect(TransactionState.succeeded.tone, StatusTone.success);
    expect(TransactionState.failed.tone, StatusTone.danger);
    expect(TransactionState.refunded.label, 'Remboursée');
  });

  group('detailed status label', () {
    test('of a charge', () {
      expect(transactionStatusLabel(TransactionType.charge, 'PENDING'), 'En attente de validation');
      expect(transactionStatusLabel(TransactionType.charge, 'SUCCEEDED'), 'Payé');
      expect(transactionStatusLabel(TransactionType.charge, 'FAILED'), 'Refusé');
      expect(transactionStatusLabel(TransactionType.charge, 'TIMEOUT'), 'Délai dépassé');
      expect(transactionStatusLabel(TransactionType.charge, 'PARTIALLY_REFUNDED'), 'Remboursé en partie');
      expect(transactionStatusLabel(TransactionType.charge, 'REFUNDED'), 'Remboursé');
    });

    test('of a refund or a deposit settlement', () {
      expect(transactionStatusLabel(TransactionType.refund, 'REQUESTED'), 'À traiter');
      expect(transactionStatusLabel(TransactionType.refund, 'IN_PROGRESS'), 'En cours');
      expect(transactionStatusLabel(TransactionType.depositSettlement, 'REFUNDED'), 'Effectué');
      expect(transactionStatusLabel(TransactionType.refund, 'FAILED'), 'Retardé');
    });

    test('of a payout', () {
      expect(transactionStatusLabel(TransactionType.payout, 'HELD'), 'Retenu');
      expect(transactionStatusLabel(TransactionType.payout, 'READY'), 'Prêt au versement');
      expect(transactionStatusLabel(TransactionType.payout, 'PAID'), 'Versé');
      expect(transactionStatusLabel(TransactionType.payout, 'FAILED'), 'Échoué');
    });

    test('an unknown status is humanised, never shown raw', () {
      expect(transactionStatusLabel(TransactionType.charge, 'ON_HOLD'), 'On hold');
    });
  });

  test('refund statuses', () {
    expect(RefundStatus.fromApi('FAILED'), RefundStatus.failed);
    expect(RefundStatus.failed.tone, StatusTone.danger);
    expect(RefundStatus.refunded.tone, StatusTone.success);
    expect(RefundStatus.fromApi('X'), RefundStatus.unknown);
  });

  test('payout statuses, blockers and waits', () {
    expect(PayoutStatus.fromApi('HELD').tone, StatusTone.warning);
    expect(PayoutStatus.fromApi('PAID').label, 'Versé');
    expect(PayoutBlocker.fromApi('PAYOUT_ACCOUNT_MISSING'), PayoutBlocker.accountMissing);
    expect(PayoutBlocker.accountMissing.label, 'Coordonnées de versement manquantes');
    expect(PayoutBlocker.kycNotVerified.label, 'Identité non vérifiée');
    expect(PayoutBlocker.fromApi('OTHER'), PayoutBlocker.unknown);
    expect(earningWaitLabel(null), 'Prêt à être versé');
    expect(earningWaitLabel('DISPUTE_OPEN'), 'Litige en cours');
    expect(earningWaitLabel('BOOKING_NOT_FINISHED'), 'Location pas encore terminée');
    expect(earningWaitLabel('PAYOUT_DELAY'), 'Délai de sécurité après la location');
    expect(earningWaitLabel('REFUND_IN_PROGRESS'), 'Remboursement en cours');
    expect(earningWaitLabel('HELD_BY_ADMIN'), 'Retenue appliquée par Wayicar');
  });

  test('receipt types, by type or by number prefix', () {
    expect(ReceiptType.fromApi('PAYMENT_RECEIPT', 'RP-2026-000001'), ReceiptType.payment);
    expect(ReceiptType.fromApi('REFUND_RECEIPT', 'RR-2026-000001'), ReceiptType.refund);
    expect(ReceiptType.fromApi('PAYOUT_STATEMENT', 'JV-2026-000001'), ReceiptType.payoutStatement);
    expect(ReceiptType.fromApi('NEW_TYPE', 'JV-2026-000002'), ReceiptType.payoutStatement);
    expect(ReceiptType.fromApi('NEW_TYPE', 'XX-1'), ReceiptType.unknown);
    expect(ReceiptType.payment.label, 'Reçu de paiement');
    expect(ReceiptType.refund.label, 'Reçu de remboursement');
    expect(ReceiptType.payoutStatement.label, 'Justificatif de versement');
  });

  test('operators are named, an unknown code is kept', () {
    expect(operatorLabel('MTN'), 'MTN Mobile Money');
    expect(operatorLabel('MOOV'), 'Moov Money');
    expect(operatorLabel('WAVE'), 'WAVE');
    expect(operatorLabel(null), 'Mobile Money');
  });
}
