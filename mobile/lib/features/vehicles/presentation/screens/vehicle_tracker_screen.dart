import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/async_body.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../data/api_vehicle_tools_repository.dart';
import '../vehicle_tools_providers.dart';
import '../widgets/tracker_access_list.dart';

/// Tracker of a vehicle (WF-38): asked for here, fitted by Wayicar, and
/// every reading of the position in plain sight.
class VehicleTrackerScreen extends ConsumerStatefulWidget {
  const VehicleTrackerScreen({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  ConsumerState<VehicleTrackerScreen> createState() => _VehicleTrackerScreenState();
}

class _VehicleTrackerScreenState extends ConsumerState<VehicleTrackerScreen> {
  bool _accepted = false;

  Future<String?> _request() async {
    if (!_accepted) return 'Confirmez d’abord que vous informerez vos locataires.';
    final result = await ref.read(vehicleToolsRepositoryProvider).requestTracker(widget.vehicleId);
    if (mounted) ref.invalidate(vehicleTrackerProvider(widget.vehicleId));
    return failureOf(result) ?? 'Demande envoyée.';
  }

  @override
  Widget build(BuildContext context) {
    final provider = vehicleTrackerProvider(widget.vehicleId);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: const AppHeader(title: 'Traceur'),
      body: AsyncBody(
        value: ref.watch(provider),
        onRefresh: () async => ref.refresh(provider.future).then((_) {}, onError: (_) {}),
        builder: (tracker) => [
          SectionCard(
            title: tracker.statusLabel,
            child: Text(
              'Pendant une location, la position n’est consultable qu’en cas de retour en retard, ou par l’équipe '
              'Wayicar après un incident. Vos locataires donnent leur accord avant de réserver.',
              style: context.textStyles.bodyMedium,
            ),
          ),
          if (tracker.canRequest) ...[
            AppSpacing.gap16,
            CheckboxListTile(
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              value: _accepted,
              onChanged: (value) => setState(() => _accepted = value ?? false),
              title: Text(
                'J’informerai mes locataires de la présence du traceur.',
                style: context.textStyles.bodyMedium,
              ),
            ),
            AppSpacing.gap8,
            ActionButton(label: 'Demander un traceur', primary: true, onRun: _request),
          ],
          if (tracker.accesses.isNotEmpty) ...[
            AppSpacing.gap16,
            SectionCard(title: 'Consultations de la position', child: TrackerAccessList(tracker.accesses)),
          ],
        ],
      ),
    );
  }
}
