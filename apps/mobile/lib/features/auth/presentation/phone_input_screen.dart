import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/auth_controller.dart';
import '../data/auth_repository.dart';
import '../../../core/theme/colors.dart';
import '../../../core/theme/spacing.dart';
import '../../../core/theme/typography.dart';
import '../../../shared/widgets/cp_button.dart';
import '../../../shared/widgets/cp_card.dart';

class PhoneInputScreen extends ConsumerStatefulWidget {
  const PhoneInputScreen({super.key});
  @override
  ConsumerState<PhoneInputScreen> createState() => _State();
}

class _State extends ConsumerState<PhoneInputScreen> {
  final _ctl = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final phone = '+229${_ctl.text.trim().replaceAll(' ', '')}';
    try {
      final expires = await ref.read(authRepositoryProvider).requestOtp(phone);
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setOtpSent(phone, expires);
    } catch (e) {
      setState(() {
        _error = e.toString();
        _busy = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: CpColors.surface,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(CpSpacing.containerMargin),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // ── Brand identity ──────────────────────────────
                  Center(
                    child: Column(
                      children: [
                        Container(
                          width: 64,
                          height: 64,
                          decoration: BoxDecoration(
                            color: CpColors.primary,
                            borderRadius: BorderRadius.circular(CpRadius.xl),
                          ),
                          child: const Icon(Icons.directions_car,
                              color: CpColors.onPrimary, size: 32,),
                        ),
                        const SizedBox(height: CpSpacing.stackGap),
                        Text('Bienvenue sur carPool',
                            textAlign: TextAlign.center,
                            style: CpTypography.headlineLgMobile()
                                .copyWith(color: CpColors.primary),),
                        const SizedBox(height: CpSpacing.base),
                        Text(
                          "L'infrastructure de confiance pour vos déplacements en Afrique de l'Ouest.",
                          textAlign: TextAlign.center,
                          style: CpTypography.bodyMd()
                              .copyWith(color: CpColors.onSurfaceVariant),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: CpSpacing.sectionPadding),
                  // ── Login card ──────────────────────────────────
                  CpCard(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text('NUMÉRO DE TÉLÉPHONE',
                            style: CpTypography.labelMd()
                                .copyWith(color: CpColors.outline),),
                        const SizedBox(height: CpSpacing.base),
                        Container(
                          height: 56,
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          decoration: BoxDecoration(
                            color: CpColors.surfaceContainerLowest,
                            borderRadius: BorderRadius.circular(CpRadius.lg),
                            border: Border.all(color: CpColors.outlineVariant),
                          ),
                          child: Row(
                            children: [
                              Text('+229',
                                  style: CpTypography.labelMd().copyWith(
                                      color: CpColors.onSurface,
                                      fontWeight: FontWeight.w700,),),
                              const SizedBox(width: 8),
                              Container(
                                  width: 1,
                                  height: 20,
                                  color: CpColors.outlineVariant,),
                              const SizedBox(width: 8),
                              Expanded(
                                child: TextField(
                                  controller: _ctl,
                                  keyboardType: TextInputType.phone,
                                  style: CpTypography.bodyMd(),
                                  decoration: const InputDecoration(
                                    border: InputBorder.none,
                                    enabledBorder: InputBorder.none,
                                    focusedBorder: InputBorder.none,
                                    filled: false,
                                    isCollapsed: true,
                                    hintText: '97 00 00 00',
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        if (_error != null) ...[
                          const SizedBox(height: CpSpacing.base),
                          Text(_error!,
                              style: CpTypography.bodySm()
                                  .copyWith(color: CpColors.error),),
                        ],
                        const SizedBox(height: CpSpacing.stackGap),
                        CpButton(
                          label: _busy ? 'Envoi…' : 'Continuer',
                          icon: _busy ? null : Icons.arrow_forward,
                          height: 56,
                          onPressed: _busy ? null : _submit,
                        ),
                        const SizedBox(height: CpSpacing.inlineGap),
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Icon(Icons.info_outline,
                                size: 16, color: CpColors.outlineVariant,),
                            const SizedBox(width: CpSpacing.base),
                            Expanded(
                              child: Text(
                                'Nous vous enverrons un code par SMS ou WhatsApp.',
                                style: CpTypography.bodySm().copyWith(
                                    color: CpColors.onSurfaceVariant,
                                    fontStyle: FontStyle.italic,),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: CpSpacing.sectionPadding),
                  // ── Trust badges ────────────────────────────────
                  Wrap(
                    alignment: WrapAlignment.center,
                    spacing: CpSpacing.inlineGap,
                    runSpacing: CpSpacing.base,
                    children: const [
                      _TrustBadge(
                          icon: Icons.verified,
                          label: 'CONDUCTEURS VÉRIFIÉS',
                          fg: CpColors.primaryContainer,),
                      _TrustBadge(
                          icon: Icons.security,
                          label: 'PAIEMENT SÉCURISÉ',
                          fg: CpColors.secondary,),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _TrustBadge extends StatelessWidget {
  const _TrustBadge(
      {required this.icon, required this.label, required this.fg,});
  final IconData icon;
  final String label;
  final Color fg;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: CpColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(CpRadius.full),
        border: Border.all(color: CpColors.outlineVariant),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: fg),
          const SizedBox(width: 6),
          Text(label, style: CpTypography.labelSm().copyWith(color: fg)),
        ],
      ),
    );
  }
}
