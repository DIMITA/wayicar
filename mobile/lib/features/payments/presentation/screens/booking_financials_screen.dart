import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/spaced_cards.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../../domain/payment_rules.dart';
import '../payment_controllers.dart';

/// MFC-06F · Bilan financier d'une réservation, read from the ledger:
/// what was collected, refunded, the deposit (D-001) and, for the owner,
/// what he earned and is still owed. The renter's payment details are
/// never shown to the owner (02_Modules §6).
class BookingFinancialsScreen extends ConsumerWidget {
  const BookingFinancialsScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = bookingFinancialsProvider(bookingId);
    return Scaffold(
      appBar: const AppHeader(title: 'Bilan financier'),
      body: SnapshotBody<BookingFinancials>(
        value: ref.watch(provider),
        onRefresh: () => ref.read(provider.notifier).refresh(),
        onRetry: () => ref.invalidate(provider),
        builder: (financials) => spacedCards([
          Text('Réservation ${financials.reference}', style: context.textStyles.titleMedium),
          _SplitCard(title: 'Payé', split: financials.collected),
          if (financials.refunded.total > 0) _SplitCard(title: 'Remboursé', split: financials.refunded),
          if (depositOutcomeLabel(financials.deposit) case final outcome?)
            _DepositCard(deposit: financials.deposit, outcome: outcome),
          if (financials.owner case final owner?) _OwnerCard(owner: owner, commission: financials.platformCommission),
          if (financials.refunds case final refunds? when refunds.isNotEmpty) _RefundsCard(refunds: refunds),
          if (financials.charges case final charges? when charges.isNotEmpty) _ChargesCard(charges: charges),
        ]),
      ),
    );
  }
}

class _SplitCard extends StatelessWidget {
  const _SplitCard({required this.title, required this.split});

  final String title;
  final MoneySplit split;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: title,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (split.rental > 0) AmountRow('Location', formatFcfa(split.rental)),
        if (split.serviceFee > 0) AmountRow('Frais de service', formatFcfa(split.serviceFee)),
        if (split.deposit > 0) AmountRow('Caution', formatFcfa(split.deposit)),
        const Divider(),
        AmountRow('Total', formatFcfa(split.total), emphasised: true),
      ],
    ),
  );
}

class _DepositCard extends StatelessWidget {
  const _DepositCard({required this.deposit, required this.outcome});

  final DepositBalance deposit;
  final String outcome;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Caution',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(outcome, style: context.textStyles.labelLarge),
        AppSpacing.gap8,
        AmountRow('Encaissée', formatFcfa(deposit.collected)),
        if (deposit.held > 0) AmountRow('En séquestre', formatFcfa(deposit.held)),
        if (deposit.released > 0) AmountRow('Rendue au locataire', formatFcfa(deposit.released)),
        if (deposit.retained > 0) AmountRow('Retenue', formatFcfa(deposit.retained)),
      ],
    ),
  );
}

class _OwnerCard extends StatelessWidget {
  const _OwnerCard({required this.owner, required this.commission});

  final OwnerShare owner;
  final int? commission;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Vos revenus',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (commission case final value? when value > 0) AmountRow('Commission Wayicar', '-${formatFcfa(value)}'),
        AmountRow('Revenu net', formatFcfa(owner.earned)),
        if (owner.providerFee > 0) AmountRow('Frais Mobile Money', '-${formatFcfa(owner.providerFee)}'),
        if (owner.depositRetained > 0) AmountRow('Caution retenue en votre faveur', formatFcfa(owner.depositRetained)),
        if (owner.paidOut > 0) AmountRow('Déjà versé', formatFcfa(owner.paidOut)),
        const Divider(),
        AmountRow('Reste à vous verser', formatFcfa(owner.balance), emphasised: true),
      ],
    ),
  );
}

class _RefundsCard extends StatelessWidget {
  const _RefundsCard({required this.refunds});

  final List<RefundRecord> refunds;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Remboursements',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final refund in refunds) ...[
          Row(
            children: [
              Expanded(child: Text(refund.kind.label, style: context.textStyles.labelLarge)),
              Text(formatFcfa(refund.amount), style: context.textStyles.labelLarge),
            ],
          ),
          Text(formatDateTime((refund.completedAt ?? refund.createdAt).toLocal()), style: context.textStyles.bodySmall),
          AppSpacing.gap4,
          Align(
            alignment: Alignment.centerLeft,
            child: StatusBadge(label: refund.status.label, tone: refund.status.tone),
          ),
          if (refund.status == RefundStatus.failed) ...[
            AppSpacing.gap8,
            FailureMessage(
              '${refund.failureReason ?? 'Le remboursement n’a pas abouti.'} '
              'Wayicar le relance et vous prévient dès qu’il est effectué.',
            ),
          ],
          AppSpacing.gap12,
        ],
      ],
    ),
  );
}

class _ChargesCard extends StatelessWidget {
  const _ChargesCard({required this.charges});

  final List<ChargeRecord> charges;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Vos paiements',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final charge in charges) ...[
          Row(
            children: [
              Expanded(child: Text(formatFcfa(charge.amount), style: context.textStyles.labelLarge)),
              StatusBadge(label: charge.statusLabel, tone: charge.state.tone),
            ],
          ),
          Text(formatDateTime(charge.createdAt.toLocal()), style: context.textStyles.bodySmall),
          if (charge.phoneMasked case final phone?)
            Text('${operatorLabel(charge.operator)}, $phone', style: context.textStyles.bodySmall),
          if (charge.failureReason case final reason? when charge.state == TransactionState.failed)
            Text(reason, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.danger)),
          AppSpacing.gap12,
        ],
      ],
    ),
  );
}
