import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/otp_input.dart';
import '../../../../shared/widgets/resend_countdown.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/contract_codes.dart';
import '../../domain/contract_models.dart';
import '../../domain/contract_rules.dart';
import '../contract_controllers.dart';

/// One code per minute (`otp.resendCooldownSeconds`).
const _resendCooldown = Duration(seconds: 60);

/// MFC-07B · simple electronic signature: explicit consent (the exact text
/// of the API), a code received by SMS when the API requires one, then the
/// signature of the version read. Keyed by the document's fingerprint: a
/// new version starts the journey over.
class SignaturePanel extends ConsumerStatefulWidget {
  const SignaturePanel({super.key, required this.document, required this.requirements});

  final ContractDocumentSummary document;

  /// Null in a copy saved before the API sent it: signing waits for the
  /// fresh document.
  final SignatureRequirements? requirements;

  @override
  ConsumerState<SignaturePanel> createState() => _SignaturePanelState();
}

class _SignaturePanelState extends ConsumerState<SignaturePanel> {
  final _code = TextEditingController();
  bool _consent = false;
  SignatureCodeTicket? _ticket;
  bool _requesting = false;
  bool _signing = false;
  String? _codeError;
  AppFailure? _failure;

  ContractDocumentController get _controller => ref.read(contractDocumentProvider(widget.document.id).notifier);

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  /// Returns the wait imposed by the API when it refuses a new code.
  Future<Duration?> _requestCode() async {
    setState(() {
      _requesting = true;
      _failure = null;
    });
    final (ticket, failure) = await _controller.requestCode();
    if (!mounted) return null;
    setState(() {
      _requesting = false;
      _failure = failure;
      if (ticket != null) {
        _ticket = ticket;
        _codeError = null;
        _code.clear();
      }
    });
    return failure?.retryAfter;
  }

  Future<void> _sign() async {
    setState(() {
      _signing = true;
      _failure = null;
      _codeError = null;
    });
    final failure = await _controller.sign(_otpRequired ? _code.text : null);
    if (!mounted) return;
    if (failure == null) {
      showMessage(context, _successMessage());
      return;
    }
    setState(() => _signing = false);
    _handle(failure);
  }

  String _successMessage() {
    final signed = ref.read(contractDocumentProvider(widget.document.id)).value?.value.summary;
    final waiting = signed?.awaiting ?? const {};
    if (waiting.isEmpty) return 'Document signé par les deux parties.';
    final other = waiting.first.inSentence;
    return 'Signature enregistrée. ${other[0].toUpperCase()}${other.substring(1)} doit encore signer.';
  }

  void _handle(AppFailure failure) {
    switch (SignatureIssue.fromCode(failure.code)) {
      case SignatureIssue.wrongCode:
        setState(() {
          _codeError = failure.message;
          _code.clear();
        });
      case SignatureIssue.newCodeNeeded:
        setState(() {
          _ticket = null;
          _code.clear();
          _failure = failure;
        });
      case SignatureIssue.obsoleteVersion:
        final active = failure.details?['activeDocumentId']?.toString();
        if (active == null) {
          setState(() => _failure = failure);
          return;
        }
        showMessage(context, 'Une nouvelle version est à lire avant de signer.');
        context.pushReplacement(AppRoutes.contractDocument(active));
      case SignatureIssue.documentChanged:
        // The controller reloaded the text; a new fingerprint rebuilds this
        // panel from scratch.
        showMessage(context, 'Le document a changé depuis votre lecture : relisez-le avant de signer.');
        if (mounted) setState(() => _failure = failure);
      default:
        setState(() => _failure = failure);
    }
  }

  bool get _otpRequired => widget.requirements?.otpRequired ?? true;

  @override
  Widget build(BuildContext context) {
    final online = !ref.watch(isOfflineProvider);
    final document = widget.document;
    final requirements = widget.requirements;
    final ticket = _ticket;
    final signLabel = document.kind == ContractKind.amendment ? 'Signer l’avenant' : 'Signer le contrat';
    if (requirements == null) {
      return const SectionCard(
        title: 'Signature électronique',
        child: InfoNote('Actualisez le document, connexion requise, pour le signer.'),
      );
    }
    return SectionCard(
      title: 'Signature électronique',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            requirements.otpRequired
                ? 'Signature simple : votre compte Wayicar, un code à usage unique reçu par SMS et votre '
                      'consentement ci-dessous. L’heure de signature est celle du serveur.'
                : 'Signature simple : votre compte Wayicar et votre consentement ci-dessous. '
                      'L’heure de signature est celle du serveur.',
            style: context.textStyles.bodySmall,
          ),
          AppSpacing.gap8,
          // Its own Material: the card's background would hide the ink.
          Material(
            type: MaterialType.transparency,
            child: CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              value: _consent,
              onChanged: _signing ? null : (value) => setState(() => _consent = value ?? false),
              title: Text(requirements.consentText, style: context.textStyles.bodySmall),
            ),
          ),
          if (!online) ...[
            AppSpacing.gap8,
            const InfoNote('Connexion requise pour signer ou refuser. Rien n’est envoyé hors ligne.'),
          ],
          AppSpacing.gap12,
          if (!requirements.otpRequired)
            PrimaryButton(
              label: signLabel,
              isLoading: _signing,
              onPressed: online && _consent ? _sign : null,
            )
          else if (ticket == null)
            PrimaryButton(
              label: 'Recevoir le code par SMS',
              isLoading: _requesting,
              onPressed: online && _consent ? _requestCode : null,
            )
          else ...[
            Text(
              'Code envoyé au ${ticket.phoneMasked}. Il reste valable ${ticket.expiresIn.inMinutes} min.',
              style: context.textStyles.bodyMedium,
            ),
            AppSpacing.gap12,
            OtpInput(controller: _code, enabled: !_signing, errorText: _codeError, onCompleted: (_) => setState(() {})),
            AppSpacing.gap8,
            ResendCountdown(cooldown: _resendCooldown, onResend: _requestCode),
            AppSpacing.gap12,
            ListenableBuilder(
              listenable: _code,
              builder: (context, _) => PrimaryButton(
                label: signLabel,
                isLoading: _signing,
                onPressed: online && _consent && _code.text.length == 6 ? _sign : null,
              ),
            ),
          ],
          if (_failure case final failure?) ...[
            AppSpacing.gap12,
            FailureMessage(failureMessageWithDelay(failure)),
            if (SignatureIssue.fromCode(failure.code) == SignatureIssue.identity) ...[
              AppSpacing.gap8,
              SecondaryButton(label: 'Vérifier mon identité', onPressed: () => context.push(AppRoutes.kyc)),
            ],
          ],
        ],
      ),
    );
  }
}

/// The refusal (D-041): a reason, and what follows. Null when cancelled.
Future<({String reason})?> showRefusalSheet(BuildContext context) => showModalBottomSheet<({String reason})>(
  context: context,
  isScrollControlled: true,
  showDragHandle: true,
  builder: (context) => const _RefusalSheet(),
);

class _RefusalSheet extends StatefulWidget {
  const _RefusalSheet();

  @override
  State<_RefusalSheet> createState() => _RefusalSheetState();
}

class _RefusalSheetState extends State<_RefusalSheet> {
  final _reason = TextEditingController();

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SafeArea(
    child: Padding(
      padding: EdgeInsets.fromLTRB(
        AppSpacing.screenMargin,
        0,
        AppSpacing.screenMargin,
        AppSpacing.s16 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Refuser de signer', style: context.textStyles.titleMedium),
            AppSpacing.gap8,
            Text(refusalConsequences, style: context.textStyles.bodyMedium),
            AppSpacing.gap8,
            Text('L’autre partie est prévenue de votre refus.', style: context.textStyles.bodySmall),
            AppSpacing.gap16,
            AppTextField(
              label: 'Motif (facultatif)',
              controller: _reason,
              maxLines: 3,
              maxLength: 500,
              textCapitalization: TextCapitalization.sentences,
            ),
            AppSpacing.gap16,
            DangerButton(
              label: 'Confirmer le refus',
              onPressed: () => Navigator.of(context).pop((reason: _reason.text)),
            ),
            AppSpacing.gap8,
            GhostButton(label: 'Annuler', onPressed: () => Navigator.of(context).pop()),
          ],
        ),
      ),
    ),
  );
}
