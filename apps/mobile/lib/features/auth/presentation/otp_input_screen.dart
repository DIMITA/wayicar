import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/auth_controller.dart';
import '../data/auth_repository.dart';
import '../domain/auth_state.dart';
import '../../profile/application/current_user_provider.dart';
import '../../../core/theme/colors.dart';
import '../../../core/theme/spacing.dart';
import '../../../core/theme/typography.dart';
import '../../../shared/widgets/cp_button.dart';
import '../../../shared/widgets/cp_card.dart';

class OtpInputScreen extends ConsumerStatefulWidget {
  const OtpInputScreen({super.key});
  @override
  ConsumerState<OtpInputScreen> createState() => _State();
}

class _State extends ConsumerState<OtpInputScreen> {
  final _ctl = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    final auth = ref.read(authControllerProvider);
    if (auth is! AuthOtpSent) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final r = await ref
          .read(authRepositoryProvider)
          .verifyOtp(auth.phone, _ctl.text.trim());
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setAuthenticated(
            userId: r.userId,
            firstName: r.firstName,
            kycStatus: r.kycStatus,
            profileComplete: r.profileComplete,
          );
      // Drop any stale /users/me state cached from a previous auth session.
      ref.invalidate(currentUserProvider);
    } catch (e) {
      setState(() {
        _error = 'Code invalide ou expiré';
        _busy = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    final phone = auth is AuthOtpSent ? auth.phone : '';
    return Scaffold(
      backgroundColor: CpColors.surface,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(CpSpacing.containerMargin),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: IconButton(
                    icon: const Icon(Icons.arrow_back, color: CpColors.primary),
                    onPressed: () =>
                        ref.read(authControllerProvider.notifier).cancelOtp(),
                  ),
                ),
                const SizedBox(height: CpSpacing.base),
                Center(
                  child: Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      color: CpColors.primaryFixed,
                      borderRadius: BorderRadius.circular(CpRadius.xl),
                    ),
                    child: const Icon(Icons.sms_outlined,
                        color: CpColors.primary, size: 32,),
                  ),
                ),
                const SizedBox(height: CpSpacing.stackGap),
                Text('Vérification',
                    textAlign: TextAlign.center,
                    style: CpTypography.headlineLgMobile()
                        .copyWith(color: CpColors.primary),),
                const SizedBox(height: CpSpacing.base),
                Text('Saisis le code à 6 chiffres envoyé au $phone.',
                    textAlign: TextAlign.center,
                    style: CpTypography.bodyMd()
                        .copyWith(color: CpColors.onSurfaceVariant),),
                const SizedBox(height: CpSpacing.sectionPadding),
                CpCard(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text('CODE DE VÉRIFICATION',
                          style: CpTypography.labelMd()
                              .copyWith(color: CpColors.outline),),
                      const SizedBox(height: CpSpacing.base),
                      TextField(
                        controller: _ctl,
                        keyboardType: TextInputType.number,
                        maxLength: 6,
                        textAlign: TextAlign.center,
                        style: CpTypography.headlineMd()
                            .copyWith(letterSpacing: 8),
                        decoration: const InputDecoration(
                            counterText: '', hintText: '••••••',),
                      ),
                      if (_error != null) ...[
                        const SizedBox(height: CpSpacing.base),
                        Text(_error!,
                            style: CpTypography.bodySm()
                                .copyWith(color: CpColors.error),),
                      ],
                      const SizedBox(height: CpSpacing.stackGap),
                      CpButton(
                        label: _busy ? 'Vérification…' : 'Valider',
                        height: 56,
                        onPressed: _busy ? null : _submit,
                      ),
                      const SizedBox(height: CpSpacing.base),
                      CpButton(
                        label: 'Renvoyer le code',
                        variant: CpButtonVariant.text,
                        height: 48,
                        onPressed: _busy
                            ? null
                            : () => ref
                                .read(authControllerProvider.notifier)
                                .cancelOtp(),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
