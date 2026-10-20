import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/identifier.dart';
import '../../../../core/utils/phone_number_validator.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/phone_field.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../bookings/domain/booking_codes.dart';
import '../../../bookings/presentation/widgets/booking_widgets.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../../domain/payment_rules.dart';
import '../payment_controllers.dart';
import '../widgets/payment_widgets.dart';

const _offlineNote =
    'Modifier vos coordonnées de versement nécessite une connexion Internet. '
    'Rien n’est enregistré hors ligne : reconnectez-vous puis réessayez.';

/// MFC-06E · Coordonnées de versement: the Mobile Money number that
/// receives the owner's payouts. Shown masked only; a change is confirmed
/// first, needs the network, and triggers a security notification.
class PayoutAccountScreen extends ConsumerStatefulWidget {
  const PayoutAccountScreen({super.key});

  @override
  ConsumerState<PayoutAccountScreen> createState() => _PayoutAccountScreenState();
}

class _PayoutAccountScreenState extends ConsumerState<PayoutAccountScreen> {
  bool _editing = false;

  @override
  Widget build(BuildContext context) {
    final offline = ref.watch(isOfflineProvider);
    return Scaffold(
      appBar: const AppHeader(title: 'Coordonnées de versement'),
      body: SnapshotBody<PayoutAccount?>(
        value: ref.watch(payoutAccountProvider),
        onRefresh: () => ref.read(payoutAccountProvider.notifier).refresh(),
        onRetry: () => ref.invalidate(payoutAccountProvider),
        builder: (account) => [
          if (offline) ...[const InfoNote(_offlineNote), AppSpacing.gap16],
          if (account != null && !_editing)
            _CurrentAccount(account: account, onEdit: offline ? null : () => setState(() => _editing = true))
          else ...[
            if (account == null) ...[
              Text(
                'Aucune coordonnée de versement. Indiquez le numéro Mobile Money qui recevra vos revenus : '
                'vos versements restent en attente tant qu’il manque.',
                style: context.textStyles.bodyMedium,
              ),
              AppSpacing.gap16,
            ],
            _AccountForm(
              current: account,
              offline: offline,
              onSaved: () => setState(() => _editing = false),
              onCancel: account == null ? null : () => setState(() => _editing = false),
            ),
          ],
        ],
      ),
    );
  }
}

class _CurrentAccount extends StatelessWidget {
  const _CurrentAccount({required this.account, required this.onEdit});

  final PayoutAccount account;
  final VoidCallback? onEdit;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      SectionCard(
        title: 'Mobile Money',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AmountRow('Opérateur', operatorLabel(account.operator)),
            AmountRow('Numéro', account.phoneMasked),
            AmountRow('Titulaire', account.holderName),
            if (account.updatedAt case final updatedAt?) AmountRow('Modifié le', formatDateTime(updatedAt.toLocal())),
          ],
        ),
      ),
      AppSpacing.gap12,
      Text('Pour votre sécurité, le numéro complet n’est jamais affiché.', style: context.textStyles.bodySmall),
      AppSpacing.gap16,
      SecondaryButton(label: 'Modifier les coordonnées', onPressed: onEdit),
    ],
  );
}

class _AccountForm extends ConsumerStatefulWidget {
  const _AccountForm({required this.current, required this.offline, required this.onSaved, this.onCancel});

  final PayoutAccount? current;
  final bool offline;
  final VoidCallback onSaved;
  final VoidCallback? onCancel;

  @override
  ConsumerState<_AccountForm> createState() => _AccountFormState();
}

class _AccountFormState extends ConsumerState<_AccountForm> {
  static const _validator = PhoneNumberValidator();
  static const _holderMissing = 'Indiquez le nom du titulaire du compte.';

  final _phone = TextEditingController();
  late final _holder = TextEditingController(text: widget.current?.holderName ?? '');
  late PaymentOperator _operator = _initialOperator();
  UemoaCountry _country = defaultCountry;
  String? _phoneError;
  String? _holderError;
  AppFailure? _failure;
  bool _saving = false;

  PaymentOperator _initialOperator() {
    for (final operator in PaymentOperator.values) {
      if (operator.apiName == widget.current?.operator) return operator;
    }
    return PaymentOperator.mtn;
  }

  @override
  void dispose() {
    _phone.dispose();
    _holder.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final phone = _validator.normalize(_phone.text, country: _country);
    final holder = _holder.text.trim();
    setState(() {
      _phoneError = phone == null ? _validator.validate(_phone.text, country: _country) : null;
      _holderError = holder.length < 2 ? _holderMissing : null;
      _failure = null;
    });
    if (phone == null || _holderError != null) return;
    final confirmed = await confirmAction(
      context,
      title: 'Confirmer le numéro de versement',
      message:
          'Vos prochains versements iront vers le ${maskPhoneNumber(phone)} (${_operator.label}), '
          'au nom de $holder.\n\nVous recevrez une notification de sécurité « Coordonnées de versement modifiées ». '
          'Si vous n’êtes pas à l’origine de ce changement, contactez le support.',
      confirmLabel: 'Confirmer',
    );
    if (!confirmed || !mounted) return;
    setState(() => _saving = true);
    final failure = await ref
        .read(payoutAccountProvider.notifier)
        .save(PayoutAccountInput(operator: _operator.apiName, phone: phone, holderName: holder));
    if (!mounted) return;
    setState(() {
      _saving = false;
      _failure = failure;
    });
    if (failure != null) return;
    showMessage(context, 'Coordonnées de versement enregistrées.');
    widget.onSaved();
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text('Opérateur', style: context.textStyles.titleMedium),
      AppSpacing.gap8,
      for (final operator in PaymentOperator.values) ...[
        ChoiceTile(
          label: operator.label,
          selected: _operator == operator,
          onTap: () => setState(() => _operator = operator),
        ),
        AppSpacing.gap8,
      ],
      AppSpacing.gap8,
      PhoneField(
        controller: _phone,
        country: _country,
        label: 'Numéro Mobile Money',
        errorText: _phoneError,
        onCountryChanged: (country) => setState(() => _country = country),
      ),
      AppSpacing.gap16,
      AppTextField(
        label: 'Nom du titulaire',
        controller: _holder,
        errorText: _holderError,
        textCapitalization: TextCapitalization.words,
        helperText: 'Tel qu’enregistré chez l’opérateur.',
      ),
      if (_failure case final failure?) ...[AppSpacing.gap16, FailureMessage(failure.message)],
      AppSpacing.gap24,
      PrimaryButton(
        label: 'Enregistrer les coordonnées',
        isLoading: _saving,
        onPressed: widget.offline ? null : _submit,
      ),
      if (widget.onCancel case final cancel?) ...[
        AppSpacing.gap8,
        GhostButton(label: 'Garder les coordonnées actuelles', onPressed: cancel),
      ],
    ],
  );
}
