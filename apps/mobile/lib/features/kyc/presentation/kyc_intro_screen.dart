import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive/hive.dart';
import '../domain/kyc_draft.dart';
import '../../../core/router/routes.dart';
import '../../../core/theme/colors.dart';
import '../../../core/theme/spacing.dart';
import '../../../core/theme/typography.dart';
import '../../../shared/widgets/cp_banner.dart';
import '../../../shared/widgets/cp_card.dart';
import '../../../shared/widgets/cp_stepper.dart';

class KycIntroScreen extends ConsumerWidget {
  const KycIntroScreen({super.key});

  Future<void> _selectDocType(BuildContext context, String docType) async {
    final box = Hive.box<KycDraft>('kyc_draft');
    await box.clear();
    final draft = KycDraft(docType: docType);
    await box.add(draft);
    if (context.mounted) {
      context.go(Routes.onboardingKycDocFront);
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      backgroundColor: CpColors.surface,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(CpSpacing.containerMargin),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // ── Progress stepper ────────────────────────────
              const CpStepper(currentStep: 1, totalSteps: 2),
              const SizedBox(height: CpSpacing.base),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Identité',
                      style: CpTypography.labelMd()
                          .copyWith(color: CpColors.tertiaryContainer),),
                  Text('Vérification',
                      style: CpTypography.labelMd()
                          .copyWith(color: CpColors.outline),),
                ],
              ),
              const SizedBox(height: CpSpacing.sectionPadding),
              // ── Header ──────────────────────────────────────
              Text("Vérification d'identité",
                  style: CpTypography.headlineLgMobile()
                      .copyWith(color: CpColors.onBackground),),
              const SizedBox(height: CpSpacing.base),
              Text(
                'Choisis le type de document que tu vas utiliser pour te vérifier.',
                style: CpTypography.bodyMd()
                    .copyWith(color: CpColors.onSurfaceVariant),
              ),
              const SizedBox(height: CpSpacing.stackGap),
              // ── SLA / trust banner ──────────────────────────
              const CpBanner(
                icon: Icons.verified,
                title: 'Validation sous 24h',
                subtitle:
                    'Vos documents sont examinés sous 24h. Données chiffrées et stockées en sécurité.',
              ),
              const SizedBox(height: CpSpacing.sectionPadding),
              // ── Document type choices ───────────────────────
              _DocTypeButton(
                icon: Icons.credit_card,
                label: 'Permis de conduire',
                subtitle: 'Permis CEDEAO valide',
                onTap: () => _selectDocType(context, 'permis'),
              ),
              const SizedBox(height: CpSpacing.inlineGap),
              _DocTypeButton(
                icon: Icons.badge,
                label: "Carte Nationale d'Identité",
                subtitle: 'CNI sénégalaise, ivoirienne, béninoise…',
                onTap: () => _selectDocType(context, 'cni'),
              ),
              const SizedBox(height: CpSpacing.inlineGap),
              _DocTypeButton(
                icon: Icons.book,
                label: 'Passeport',
                subtitle: 'Passeport CEDEAO valide',
                onTap: () => _selectDocType(context, 'passport'),
              ),
              const SizedBox(height: CpSpacing.sectionPadding),
              // ── Privacy assurance ───────────────────────────
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.lock,
                      size: 16, color: CpColors.onSurfaceVariant,),
                  const SizedBox(width: CpSpacing.base),
                  Text('Chiffrement SSL 256-bit sécurisé',
                      style: CpTypography.labelMd()
                          .copyWith(color: CpColors.onSurfaceVariant),),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DocTypeButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final String subtitle;
  final VoidCallback onTap;

  const _DocTypeButton({
    required this.icon,
    required this.label,
    required this.subtitle,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return CpCard(
      onTap: onTap,
      padding: const EdgeInsets.all(CpSpacing.containerMargin),
      child: Row(
        children: [
          Icon(icon, size: 32, color: CpColors.primary),
          const SizedBox(width: CpSpacing.stackGap),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label,
                    style: CpTypography.headlineMd()
                        .copyWith(color: CpColors.onSurface, fontSize: 17),),
                const SizedBox(height: 2),
                Text(subtitle,
                    style: CpTypography.bodySm()
                        .copyWith(color: CpColors.onSurfaceVariant),),
              ],
            ),
          ),
          const Icon(Icons.chevron_right, color: CpColors.outline),
        ],
      ),
    );
  }
}
