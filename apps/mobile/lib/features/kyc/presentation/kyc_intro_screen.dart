import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive/hive.dart';
import '../domain/kyc_draft.dart';
import '../../../core/router/routes.dart';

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
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 40),
              Text(
                'Vérification d\'identité',
                style: Theme.of(context).textTheme.displayMedium,
              ),
              const SizedBox(height: 8),
              Text(
                'Choisis le type de document que tu vas utiliser pour te vérifier.',
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 40),
              _DocTypeButton(
                icon: Icons.credit_card,
                label: 'Permis de conduire',
                subtitle: 'Permis CEDEAO valide',
                onTap: () => _selectDocType(context, 'permis'),
              ),
              const SizedBox(height: 16),
              _DocTypeButton(
                icon: Icons.badge,
                label: 'Carte Nationale d\'Identité',
                subtitle: 'CNI sénégalaise, ivoirienne, béninoise…',
                onTap: () => _selectDocType(context, 'cni'),
              ),
              const SizedBox(height: 16),
              _DocTypeButton(
                icon: Icons.book,
                label: 'Passeport',
                subtitle: 'Passeport CEDEAO valide',
                onTap: () => _selectDocType(context, 'passport'),
              ),
              const Spacer(),
              Text(
                'Tes documents sont chiffrés et stockés de façon sécurisée.',
                style: Theme.of(context).textTheme.bodySmall,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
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
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: Colors.grey.shade200),
        ),
        child: Row(
          children: [
            Icon(icon, size: 32, color: Theme.of(context).colorScheme.primary),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(label, style: Theme.of(context).textTheme.headlineSmall),
                  const SizedBox(height: 2),
                  Text(subtitle, style: Theme.of(context).textTheme.bodySmall),
                ],
              ),
            ),
            Icon(Icons.chevron_right, color: Colors.grey.shade400),
          ],
        ),
      ),
    );
  }
}
