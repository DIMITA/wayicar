import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/result.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/async_body.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../data/api_vehicle_tools_repository.dart';
import '../vehicle_tools_providers.dart';

/// Address to add to another calendar app, kept up to date (MFC-12F).
class CalendarLinkScreen extends ConsumerWidget {
  const CalendarLinkScreen({super.key, required this.vehicleId});

  final String vehicleId;

  Future<String?> _change(WidgetRef ref, Future<Result<Object?>> call, String done) async {
    final result = await call;
    ref.invalidate(calendarLinkProvider(vehicleId));
    return failureOf(result) ?? done;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final provider = calendarLinkProvider(vehicleId);
    final repository = ref.watch(vehicleToolsRepositoryProvider);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Lien du calendrier'),
      // A null link is an answer too: wrapped, so it is not read as « no value ».
      body: AsyncBody(
        value: ref.watch(provider).whenData((link) => (link: link)),
        onRefresh: () async => ref.refresh(provider.future).then((_) {}, onError: (_) {}),
        builder: (data) => [
          Text(
            'Ajoutez ce lien à Google Agenda, Apple Calendrier ou Outlook pour y voir les périodes occupées de ce '
            'véhicule. Aucun nom de locataire n’y figure.',
            style: context.textStyles.bodyMedium,
          ),
          AppSpacing.gap16,
          if (data.link case final link?) ...[
            SelectableText(link, style: context.textStyles.bodySmall),
            AppSpacing.gap16,
            ActionButton(
              label: 'Copier le lien',
              primary: true,
              onRun: () async {
                await Clipboard.setData(ClipboardData(text: link));
                return 'Lien copié.';
              },
            ),
            AppSpacing.gap8,
            ActionButton(
              label: 'Remplacer le lien',
              onRun: () => _change(ref, repository.createCalendarLink(vehicleId), 'L’ancien lien ne marche plus.'),
            ),
            AppSpacing.gap8,
            ActionButton(
              label: 'Supprimer le lien',
              onRun: () => _change(ref, repository.deleteCalendarLink(vehicleId), 'Lien supprimé.'),
            ),
          ] else
            ActionButton(
              label: 'Créer le lien',
              primary: true,
              onRun: () => _change(ref, repository.createCalendarLink(vehicleId), 'Lien créé.'),
            ),
        ],
      ),
    );
  }
}
