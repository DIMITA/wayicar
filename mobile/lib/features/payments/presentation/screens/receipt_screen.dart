import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/router/open_location.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../../domain/payment_rules.dart';
import '../payment_controllers.dart';
import '../widgets/payment_widgets.dart';
import '../../../../shared/data/file_download.dart';
import '../../../../shared/widgets/async_body.dart';
import '../../data/payments_providers.dart';

/// One receipt or invoice, laid out as the document it is. It is saved as a
/// PDF, or copied as text and pasted in a message.
class ReceiptScreen extends ConsumerWidget {
  const ReceiptScreen({super.key, required this.receiptId});

  final String receiptId;

  Future<void> _copy(BuildContext context, Receipt receipt) async {
    await Clipboard.setData(ClipboardData(text: receiptAsText(receipt)));
    if (context.mounted) showMessage(context, 'Reçu copié : collez-le dans un message.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = receiptProvider(receiptId);
    return Scaffold(
      appBar: const AppHeader(title: 'Reçu'),
      body: SnapshotBody<Receipt>(
        value: ref.watch(provider),
        onRefresh: () => ref.read(provider.notifier).refresh(),
        onRetry: () => ref.invalidate(provider),
        builder: (receipt) => [
          SectionCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(receipt.issuer, style: context.textStyles.titleLarge),
                AppSpacing.gap4,
                Text(receipt.type.label, style: context.textStyles.titleMedium),
                Text('n° ${receipt.number}', style: context.textStyles.bodyMedium),
                Text('Émis le ${formatDateTime(receipt.issuedAt.toLocal())}', style: context.textStyles.bodySmall),
                if (receipt.bookingReference case final reference?)
                  Text('Réservation $reference', style: context.textStyles.bodySmall),
                if (receipt.items.isNotEmpty) Text(coveredBookingsLabel(receipt.items.length), style: context.textStyles.bodySmall),
                const Divider(height: AppSpacing.s32),
                if (receipt.items.isNotEmpty) ...[
                  PayoutItemsList(
                    items: receipt.items,
                    onOpenBooking: (bookingId) => context.openLocation(AppRoutes.booking(bookingId)),
                  ),
                  const Divider(),
                ],
                for (final line in receipt.lines) AmountRow(line.kind.label, formatFcfa(line.amount)),
                if (receipt.lines.isNotEmpty) const Divider(),
                AmountRow('Total', formatFcfa(receipt.amount), emphasised: true),
                if (receipt.phoneMasked case final phone?) ...[
                  AppSpacing.gap12,
                  AmountRow(operatorLabel(receipt.operator), phone),
                ],
                if (receipt.providerReference case final reference?) AmountRow('Référence de l’opération', reference),
              ],
            ),
          ),
          AppSpacing.gap16,
          ActionButton(
            label: 'Télécharger le PDF',
            onRun: () async => savedFileMessage(
              await ref.read(paymentsRepositoryProvider).receiptPdf(receiptId),
              ref.read(fileSaverProvider),
            ),
          ),
          AppSpacing.gap8,
          SecondaryButton(label: 'Copier le reçu', onPressed: () => _copy(context, receipt)),
        ],
      ),
    );
  }
}
