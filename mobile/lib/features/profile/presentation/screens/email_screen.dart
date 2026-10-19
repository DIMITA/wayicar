import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/email_validator.dart';
import '../../../../shared/models/app_user.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/otp_input.dart';
import '../current_user_controller.dart';

/// MFC-01B: verify the address, or change it with a code sent to the new one.
class EmailScreen extends ConsumerWidget {
  const EmailScreen({super.key});

  static const title = 'Adresse e-mail';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    return switch (user) {
      AsyncValue(:final value?) => _EmailForm(user: value),
      AsyncValue(:final error?) => Scaffold(
          appBar: const AppHeader(title: title),
          body: ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(currentUserProvider),
          ),
        ),
      _ => const Scaffold(appBar: AppHeader(title: title), body: LoadingView()),
    };
  }
}

class _EmailForm extends ConsumerStatefulWidget {
  const _EmailForm({required this.user});

  final AppUser user;

  @override
  ConsumerState<_EmailForm> createState() => _EmailFormState();
}

class _EmailFormState extends ConsumerState<_EmailForm> {
  final _newEmail = TextEditingController();
  String? _codeSentTo;
  String? _emailError;
  AppFailure? _requestFailure;
  AppFailure? _codeFailure;
  bool _busy = false;

  CurrentUserController get _controller => ref.read(currentUserProvider.notifier);

  String? get _awaitingCodeFor => _codeSentTo ?? widget.user.pendingEmail;

  @override
  void dispose() {
    _newEmail.dispose();
    super.dispose();
  }

  Future<void> _run(Future<AppFailure?> Function() action, {required void Function(AppFailure?) onDone}) async {
    setState(() => _busy = true);
    final failure = await action();
    if (!mounted) return;
    setState(() {
      _busy = false;
      onDone(failure);
    });
  }

  Future<void> _requestChange() async {
    final error = validateEmail(_newEmail.text);
    setState(() => _emailError = error);
    if (error != null) return;
    final email = normalizeEmail(_newEmail.text);
    await _run(() => _controller.requestEmailChange(email), onDone: (failure) {
      _requestFailure = failure;
      if (failure == null) {
        _codeSentTo = email;
        _newEmail.clear();
      }
    });
  }

  Future<void> _sendVerification() => _run(_controller.sendEmailVerification, onDone: (failure) {
        _requestFailure = failure;
        if (failure == null) _codeSentTo = widget.user.email;
      });

  Future<void> _confirm(String code) async {
    await _run(() => _controller.confirmEmail(code), onDone: (failure) {
      _codeFailure = failure;
      if (failure == null) _codeSentTo = null;
    });
    if (mounted && _codeFailure == null) showMessage(context, 'Adresse e-mail confirmée.');
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.user;
    final awaiting = _awaitingCodeFor;
    final requestFailure = _requestFailure;
    return FormScreen(
      title: EmailScreen.title,
      content: [
        _CurrentEmailCard(email: user.email, verified: user.emailVerified),
        if (!user.emailVerified && awaiting == null)
          SecondaryButton(label: 'Vérifier mon adresse', isLoading: _busy, onPressed: _sendVerification),
        if (awaiting != null)
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              InfoNote(
                'Un code a été envoyé à $awaiting. Saisissez-le ci-dessous.',
                icon: AppIcon(AppIcons.info, color: context.tokens.info),
              ),
              AppSpacing.gap16,
              OtpInput(onCompleted: _confirm, enabled: !_busy, errorText: _codeFailure?.message),
            ],
          ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Changer d’adresse', style: context.textStyles.titleMedium),
            AppSpacing.gap8,
            Text(
              'Votre adresse actuelle reste active tant que la nouvelle n’est pas confirmée.',
              style: context.textStyles.bodySmall,
            ),
            AppSpacing.gap16,
            AppTextField(
              label: 'Nouvelle adresse e-mail',
              controller: _newEmail,
              hint: 'nom@exemple.com',
              keyboardType: TextInputType.emailAddress,
              autofillHints: const [AutofillHints.email],
              errorText: _emailError,
              onChanged: (_) => setState(() => _emailError = null),
            ),
            AppSpacing.gap16,
            PrimaryButton(
              label: 'Recevoir un code',
              isLoading: _busy,
              onPressed: _newEmail.text.trim().isEmpty ? null : _requestChange,
            ),
          ],
        ),
        if (requestFailure != null) FailureMessage(requestFailure.message),
      ],
    );
  }
}

class _CurrentEmailCard extends StatelessWidget {
  const _CurrentEmailCard({required this.email, required this.verified});

  final String? email;
  final bool verified;

  @override
  Widget build(BuildContext context) {
    final tokens = context.tokens;
    return Container(
      padding: AppSpacing.screenPadding,
      decoration: BoxDecoration(
        borderRadius: AppRadii.borderM,
        border: Border.all(color: tokens.divider),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Adresse actuelle', style: context.textStyles.labelSmall),
                AppSpacing.gap4,
                Text(email ?? 'Aucune adresse', style: context.textStyles.bodyLarge),
              ],
            ),
          ),
          AppSpacing.gap8,
          Container(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s8, vertical: AppSpacing.s4),
            decoration: BoxDecoration(
              color: verified ? tokens.brandSoft : tokens.warningSoft,
              borderRadius: AppRadii.borderPlein,
            ),
            child: Text(
              verified ? 'Vérifiée' : 'Non vérifiée',
              style: context.textStyles.labelSmall?.copyWith(
                color: verified ? context.colors.onPrimaryContainer : tokens.warning,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
