import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/config/public_config.dart';
import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/menu_card.dart';
import '../../owner_tools/presentation/owner_tools_providers.dart';
import 'companies_providers.dart';

/// Where the notification of an invitation leads: a fleet to manage or a
/// company to book for.
class InvitationsScreen extends ConsumerWidget {
  const InvitationsScreen({super.key});

  static String? _pending(int? count) => switch (count) {
        null || 0 => null,
        1 => '1 en attente',
        _ => '$count en attente',
      };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final config = ref.watch(publicConfigProvider);
    final fleets = ref.watch(fleetMembershipsProvider).value?.where((item) => !item.active).length;
    final companies = ref.watch(myCompaniesProvider).value?.where((item) => !item.isActive).length;
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Invitations'),
      body: ListView(
        padding: AppSpacing.screenPadding,
        children: [
          MenuCard(rows: [
            if (config.isOpen('fleet'))
              MenuRow(
                leading: const Icon(Icons.group_outlined),
                label: 'Parcs à gérer',
                value: _pending(fleets),
                onTap: () => context.push(AppRoutes.fleetMemberships),
              ),
            if (config.isOpen('companies'))
              MenuRow(
                leading: const Icon(Icons.business_outlined),
                label: 'Comptes entreprise',
                value: _pending(companies),
                onTap: () => context.push(AppRoutes.companies),
              ),
          ]),
        ],
      ),
    );
  }
}
