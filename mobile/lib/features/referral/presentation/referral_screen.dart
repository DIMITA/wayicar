import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/connectivity.dart';
import '../../../core/network/result.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../../shared/widgets/app_buttons.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../../../shared/widgets/async_states.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/outlined_tile.dart';
import '../../../shared/widgets/section_card.dart';
import '../domain/referral.dart';
import 'referral_controller.dart';

/// WF-37 · « Parrainage et coupons ». Not drawn in Figma.
class ReferralScreen extends ConsumerWidget {
  const ReferralScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
        appBar: const AppHeader(title: 'Parrainage et coupons'),
        body: switch (ref.watch(referralProvider)) {
          AsyncData(:final value) => RefreshIndicator(
              onRefresh: () => ref.refresh(referralProvider.future),
              child: _Content(value),
            ),
          AsyncError(:final error) => ErrorView(
              message: error is AppFailure ? error.message : AppFailure.unknownMessage,
              onRetry: () => ref.invalidate(referralProvider),
            ),
          _ => const LoadingView(),
        },
      );
}

class _Content extends ConsumerWidget {
  const _Content(this.overview);

  final ReferralOverview overview;

  Future<String?> _claim(BuildContext context, WidgetRef ref, String code) async {
    final failure = await ref.read(referralProvider.notifier).claim(code);
    if (failure == null && context.mounted) showMessage(context, 'Code de parrainage enregistré.');
    return failure?.message;
  }

  Future<String?> _redeem(BuildContext context, WidgetRef ref, String code) async {
    switch (await ref.read(referralProvider.notifier).redeemCoupon(code)) {
      case Success(:final value):
        if (context.mounted) showMessage(context, '${formatFcfa(value)} ajoutés à votre wallet.');
        return null;
      case Failure(:final failure):
        return failure.message;
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final attribution = overview.attribution;
    final offline = ref.watch(isOfflineProvider);
    return ListView(
      padding: AppSpacing.screenPadding,
      children: [
        _ShareCard(overview),
        if (overview.friends.isNotEmpty) ...[
          AppSpacing.gap24,
          const SectionLabel('Vos filleuls'),
          if (overview.earned > 0) ...[
            Text('Vous avez gagné ${formatFcfa(overview.earned)}.', style: context.textStyles.bodyMedium),
            AppSpacing.gap8,
          ],
          for (final friend in overview.friends) ...[_FriendTile(friend), AppSpacing.gap8],
        ],
        if (attribution != null) ...[
          AppSpacing.gap24,
          SectionCard(
            title: 'Votre avantage de bienvenue',
            child: Text(_attributionMessage(attribution), style: context.textStyles.bodyMedium),
          ),
        ] else if (overview.canClaim) ...[
          AppSpacing.gap24,
          _CodeForm(
            title: 'Vous avez été invité ?',
            label: 'Code de parrainage',
            button: 'Enregistrer le code',
            enabled: !offline,
            onSubmit: (code) => _claim(context, ref, code),
          ),
        ],
        if (offline) ...[
          AppSpacing.gap24,
          const InfoNote('Connexion requise pour enregistrer un code.'),
        ],
        AppSpacing.gap24,
        _CodeForm(
          title: 'Vous avez un coupon ?',
          label: 'Code du coupon',
          button: 'Utiliser le coupon',
          enabled: !offline,
          onSubmit: (code) => _redeem(context, ref, code),
        ),
      ],
    );
  }

  static String _attributionMessage(ReferralAttribution attribution) => switch (attribution.status) {
        ReferralStatus.pending => '${formatFcfa(attribution.amount)} vous attendent. Vérifiez votre identité et terminez '
            'une location avant le ${formatDay(attribution.expiresAt.toLocal())}.',
        ReferralStatus.rewarded => '${formatFcfa(attribution.amount)} ont été ajoutés à votre wallet.',
        ReferralStatus.rejected => 'Ce parrainage n’a pas été accepté. Contactez le support pour en savoir plus.',
        ReferralStatus.expired => 'Le délai pour terminer une première location est passé.',
      };
}

class _ShareCard extends StatelessWidget {
  const _ShareCard(this.overview);

  final ReferralOverview overview;

  Future<void> _copy(BuildContext context, String text, String done) async {
    await Clipboard.setData(ClipboardData(text: text));
    if (context.mounted) showMessage(context, done);
  }

  @override
  Widget build(BuildContext context) {
    final code = overview.code;
    final welcome = overview.refereeReward > 0
        ? ' Vous recevez ${formatFcfa(overview.refereeReward)} après votre première location.'
        : '';
    return SectionCard(
      title: 'Invitez vos proches',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Après leur première location terminée, vous recevez ${formatFcfa(overview.referrerReward)} et votre '
            'proche ${formatFcfa(overview.refereeReward)}, à dépenser dans Wayicar pendant ${overview.validityDays} jours.',
            style: context.textStyles.bodyMedium,
          ),
          AppSpacing.gap16,
          Text('Votre code', textAlign: TextAlign.center, style: context.textStyles.bodySmall),
          SelectableText(code, textAlign: TextAlign.center, style: context.textStyles.displayLarge),
          AppSpacing.gap16,
          PrimaryButton(
            label: 'Copier l’invitation',
            onPressed: () => _copy(
              context,
              'Louez une voiture avec Wayicar. Mon code de parrainage : $code.$welcome',
              'Invitation copiée. Collez-la dans WhatsApp ou par SMS.',
            ),
          ),
          AppSpacing.gap8,
          SecondaryButton(label: 'Copier le code seul', onPressed: () => _copy(context, code, 'Code copié.')),
        ],
      ),
    );
  }
}

class _FriendTile extends StatelessWidget {
  const _FriendTile(this.friend);

  final SponsoredFriend friend;

  @override
  Widget build(BuildContext context) => OutlinedTile(
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(friend.firstName, style: context.textStyles.titleSmall),
                  Text(
                    friend.status == ReferralStatus.pending
                        ? 'Première location à terminer avant le ${formatDay(friend.expiresAt.toLocal())}'
                        : friend.status.label,
                    style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                  ),
                ],
              ),
            ),
            if (friend.status == ReferralStatus.rewarded) ...[
              AppSpacing.gap12,
              Text(formatFcfa(friend.amount), style: context.textStyles.labelLarge),
            ],
          ],
        ),
      );
}

/// One code to type. [onSubmit] gives the message of the refusal, or null.
class _CodeForm extends StatefulWidget {
  const _CodeForm({required this.title, required this.label, required this.button, required this.onSubmit, required this.enabled});

  final String title;
  final String label;
  final String button;
  final Future<String?> Function(String code) onSubmit;
  final bool enabled;

  @override
  State<_CodeForm> createState() => _CodeFormState();
}

class _CodeFormState extends State<_CodeForm> {
  static const _minLength = 4;
  static const _maxLength = 30;

  final _code = TextEditingController();
  String? _error;
  bool _sending = false;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_code.text.trim().length < _minLength) {
      setState(() => _error = 'Saisissez le code reçu.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    final error = await widget.onSubmit(_code.text);
    if (!mounted) return;
    if (error == null) _code.clear();
    setState(() {
      _sending = false;
      _error = error;
    });
  }

  @override
  Widget build(BuildContext context) => SectionCard(
        title: widget.title,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AppTextField(
              label: widget.label,
              controller: _code,
              errorText: _error,
              maxLength: _maxLength,
              textCapitalization: TextCapitalization.characters,
              onSubmitted: widget.enabled ? (_) => _submit() : null,
            ),
            AppSpacing.gap12,
            SecondaryButton(label: widget.button, isLoading: _sending, onPressed: widget.enabled ? _submit : null),
          ],
        ),
      );
}
