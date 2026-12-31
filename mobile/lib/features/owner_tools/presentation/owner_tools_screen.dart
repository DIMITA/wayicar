import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/config/public_config.dart';
import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_icons.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/state/acting_for.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/menu_card.dart';

/// Tools of the owner (MFC-12), not drawn in Figma.
class OwnerToolsScreen extends ConsumerWidget {
  const OwnerToolsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final config = ref.watch(publicConfigProvider);
    final managing = ref.watch(actingForProvider) != null;
    MenuRow row(Widget leading, String label, String route) =>
        MenuRow(leading: leading, label: label, onTap: () => context.push(route));
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Outils du propriétaire'),
      body: ListView(
        padding: AppSpacing.screenPadding,
        children: [
          MenuCard(rows: [
            row(const MenuIcon(AppIcons.tendance), 'Statistiques et prévisions', AppRoutes.ownerStatistics),
            row(const MenuIcon(AppIcons.info), 'Conseils et simulation de prix', AppRoutes.ownerAdvice),
            row(const MenuIcon(AppIcons.calendar), 'Calendrier du parc', AppRoutes.fleetCalendar),
            if (config.isOpen('promoCodes'))
              row(const Icon(Icons.sell_outlined), 'Codes promo', AppRoutes.promoCodes),
            row(const Icon(Icons.description_outlined), 'Rapports', AppRoutes.ownerReports),
            // Only the owner opens or closes an access.
            if (!managing && config.isOpen('fleet'))
              row(const Icon(Icons.group_outlined), 'Gestionnaires du parc', AppRoutes.fleetManagers),
          ]),
        ],
      ),
    );
  }
}
