import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/identifier.dart';
import '../../../../core/utils/phone_number_validator.dart';
import '../../../../shared/models/sms_code_ticket.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/cached_views.dart';
import '../../../../shared/widgets/choice_tile.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/otp_input.dart';
import '../../../../shared/widgets/phone_field.dart';
import '../../../../shared/widgets/resend_countdown.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../../domain/payment_operator.dart';
import '../../domain/payment_rules.dart';
import '../payment_controllers.dart';
import '../payment_operators_controller.dart';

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

/// Two steps: the new number, confirmed then sent for a code; the code,
/// received on the verified phone of the account, then the save. The code
/// only fits the number it was asked for: changing the number drops it.
class _AccountFormState extends ConsumerState<_AccountForm> {
  static const _validator = PhoneNumberValidator();
  static const _holderMissing = 'Indiquez le nom du titulaire du compte.';
  static const _resendCooldown = Duration(seconds: 60);

  final _phone = TextEditingController();
  final _code = TextEditingController();
  late final _holder = TextEditingController(text: widget.current?.holderName ?? '');
  PaymentOperator? _chosen;
  UemoaCountry _country = defaultCountry;
  String? _phoneError;
  String? _holderError;
  String? _codeError;
  AppFailure? _failure;
  bool _busy = false;

  /// The code sent, and the number it confirms.
  ({SmsCodeTicket ticket, PaymentOperator operator, String phone})? _pending;

  PayoutAccountController get _controller => ref.read(payoutAccountProvider.notifier);

  @override
  void dispose() {
    _phone.dispose();
    _code.dispose();
    _holder.dispose();
    super.dispose();
  }

  /// The operator chosen, else the current one, else the first offered.
  PaymentOperator _operatorAmong(List<PaymentOperator> operators) {
    if (operators.contains(_chosen)) return _chosen!;
    for (final operator in operators) {
      if (operator.code == widget.current?.operator) return operator;
    }
    return operators.first;
  }

  List<PaymentOperator> _operators() => ref.read(paymentOperatorsProvider).value ?? PaymentOperator.fallback;

  Future<void> _askCode() async {
    final operator = _operatorAmong(_operators());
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
          'Vos prochains versements iront vers le ${maskPhoneNumber(phone)} (${operator.label}), '
          'au nom de $holder.\n\nPour confirmer, un code va être envoyé par SMS au numéro vérifié de votre compte. '
          'Vous recevrez ensuite une notification de sécurité « Coordonnées de versement modifiées ». '
          'Si vous n’êtes pas à l’origine de ce changement, contactez le support.',
      confirmLabel: 'Confirmer',
    );
    if (!confirmed || !mounted) return;
    await _sendCode(operator, phone);
  }

  /// Returns the wait imposed by the API when it refuses a new code.
  Future<Duration?> _sendCode(PaymentOperator operator, String phone) async {
    setState(() => _busy = true);
    final (ticket, failure) = await _controller.requestCode(operator: operator.code, phone: phone);
    if (!mounted) return null;
    setState(() {
      _busy = false;
      _failure = failure;
      if (ticket != null) {
        _pending = (ticket: ticket, operator: operator, phone: phone);
        _codeError = null;
        _code.clear();
      }
    });
    return failure?.retryAfter;
  }

  Future<Duration?> _resend() async {
    final pending = _pending;
    return pending == null ? null : _sendCode(pending.operator, pending.phone);
  }

  void _changeNumber() => setState(() {
    _pending = null;
    _failure = null;
    _codeError = null;
  });

  Future<void> _save() async {
    final pending = _pending;
    if (pending == null) return;
    final holder = _holder.text.trim();
    if (holder.length < 2) {
      setState(() => _holderError = _holderMissing);
      return;
    }
    setState(() {
      _busy = true;
      _failure = null;
      _codeError = null;
      _holderError = null;
    });
    final failure = await _controller.save(
      PayoutAccountInput(operator: pending.operator.code, phone: pending.phone, holderName: holder, code: _code.text),
    );
    if (!mounted) return;
    setState(() => _busy = false);
    if (failure == null) {
      showMessage(context, 'Coordonnées de versement enregistrées.');
      widget.onSaved();
      return;
    }
    setState(() {
      switch (PayoutCodeIssue.fromCode(failure.code)) {
        case PayoutCodeIssue.wrongCode:
          _codeError = failure.message;
          _code.clear();
        case PayoutCodeIssue.newCodeNeeded:
          _pending = null;
          _failure = failure;
        case PayoutCodeIssue.phoneUnverified || PayoutCodeIssue.other:
          _failure = failure;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final operators = ref.watch(paymentOperatorsProvider).value ?? PaymentOperator.fallback;
    final selected = _operatorAmong(operators);
    final pending = _pending;
    final locked = pending != null || _busy;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Opérateur', style: context.textStyles.titleMedium),
        AppSpacing.gap8,
        for (final operator in operators) ...[
          ChoiceTile(
            label: operator.label,
            selected: selected == operator,
            onTap: locked ? null : () => setState(() => _chosen = operator),
          ),
          AppSpacing.gap8,
        ],
        AppSpacing.gap8,
        PhoneField(
          controller: _phone,
          country: _country,
          label: 'Numéro Mobile Money',
          errorText: _phoneError,
          enabled: !locked,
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
        if (pending != null) ...[
          AppSpacing.gap24,
          _CodeStep(
            ticket: pending.ticket,
            code: _code,
            errorText: _codeError,
            enabled: !_busy,
            onResend: _resend,
            onChangeNumber: _busy ? null : _changeNumber,
          ),
        ],
        if (_failure case final failure?) ...[
          AppSpacing.gap16,
          FailureMessage(failureMessageWithDelay(failure)),
          if (PayoutCodeIssue.fromCode(failure.code) == PayoutCodeIssue.phoneUnverified) ...[
            AppSpacing.gap8,
            const InfoNote(
              'Le code est envoyé au numéro vérifié de votre compte : contactez le support Wayicar pour le faire vérifier.',
            ),
          ],
        ],
        AppSpacing.gap24,
        if (pending == null)
          PrimaryButton(
            label: 'Recevoir le code de confirmation',
            isLoading: _busy,
            onPressed: widget.offline ? null : _askCode,
          )
        else
          ListenableBuilder(
            listenable: _code,
            builder: (context, _) => PrimaryButton(
              label: 'Enregistrer les coordonnées',
              isLoading: _busy,
              onPressed: widget.offline || _code.text.length != 6 ? null : _save,
            ),
          ),
        if (widget.onCancel case final cancel?) ...[
          AppSpacing.gap8,
          GhostButton(label: 'Garder les coordonnées actuelles', onPressed: cancel),
        ],
      ],
    );
  }
}

/// The code sent to the verified phone of the account.
class _CodeStep extends StatelessWidget {
  const _CodeStep({
    required this.ticket,
    required this.code,
    required this.errorText,
    required this.enabled,
    required this.onResend,
    required this.onChangeNumber,
  });

  final SmsCodeTicket ticket;
  final TextEditingController code;
  final String? errorText;
  final bool enabled;
  final Future<Duration?> Function() onResend;
  final VoidCallback? onChangeNumber;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text('Code de confirmation', style: context.textStyles.titleMedium),
      AppSpacing.gap8,
      Text(
        'Code envoyé par SMS au ${ticket.phoneMasked}, le numéro vérifié de votre compte. '
        'Il reste valable ${ticket.expiresIn.inMinutes} min.',
        style: context.textStyles.bodyMedium,
      ),
      AppSpacing.gap12,
      OtpInput(controller: code, enabled: enabled, errorText: errorText, onCompleted: (_) {}),
      AppSpacing.gap8,
      ResendCountdown(cooldown: _AccountFormState._resendCooldown, onResend: onResend),
      Align(
        alignment: Alignment.centerLeft,
        child: GhostButton(label: 'Modifier le numéro', expand: false, onPressed: onChangeNumber),
      ),
    ],
  );
}
