import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/connectivity.dart';
import '../../core/theme/app_icons.dart';
import '../../core/theme/app_radii.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/clock.dart';
import '../../core/utils/date_formats.dart';
import 'app_icon.dart';
import 'async_states.dart';

/// Shown above data read from the offline copy (Figma 12 « Hors connexion »).
class OfflineCopyNote extends ConsumerWidget {
  const OfflineCopyNote({super.key, required this.savedAt, this.reassurance = 'Mise à jour au retour du réseau.'});

  final DateTime savedAt;

  /// What still works.
  final String reassurance;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final saved = savedAt.toLocal();
    // The copy also shows for a moment while the network answers.
    if (!ref.watch(isOfflineProvider)) return InfoNote('Données enregistrées le ${formatDateTime(saved)}.');
    final isToday = DateUtils.isSameDay(saved, ref.read(clockProvider)().toLocal());
    final date = isToday ? 'du jour à ${formatClock(saved)}' : 'du ${formatDateTime(saved)}';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s10),
      decoration: BoxDecoration(color: context.tokens.warningSoft, borderRadius: AppRadii.borderM),
      child: Row(
        children: [
          AppIcon(AppIcons.horsLigne, color: context.tokens.warning),
          const SizedBox(width: AppSpacing.s10),
          Expanded(
            child: Text(
              'Hors connexion - données $date. $reassurance',
              style: context.textStyles.bodySmall?.copyWith(color: context.tokens.warning),
            ),
          ),
        ],
      ),
    );
  }
}
